package web

import (
	"bytes"
	"compress/gzip"
	"io/fs"
	"net/http"
	"net/url"
	"path"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Los entornos de práctica (docs/ENTORNOS.md) se cargan en un <iframe sandbox="allow-scripts">
// sin allow-same-origin: dentro no hay cookie ni acceso al aula. Por eso sus archivos llevan
// cabeceras propias definidas según el perfil CSP declarado en su ficha (ver entornos_registro.go):
//   - Perfil worker-wasm: permite eval/WebAssembly y trabajador desde blob dentro de la caja.
//   - Perfil preview-web: permite vista previa en doble caja aislada sin eval.
//   - Perfil estricto (por defecto): solo recursos propios del entorno.
//   - Se pueden incrustar en el propio sitio (frame-ancestors 'self'), no en webs ajenas.
//   - Access-Control-Allow-Origin: la caja tiene origen «null» y necesita CORS para descargar
//     recursos públicos y fuentes. No hay nada privado que proteger.
//
// En worker-wasm, Safari (WebKit) no reconoce 'self' dentro del trabajador creado desde un blob:
// allí 'self' es el origen «null». Por eso ese perfil nombra además el origen real del sitio
// (de SITIO_URL en producción o del Host validado; ver origenPropio).

// hostValido acepta solo nombres de máquina sencillos (letras, números, puntos, guiones) con un
// puerto opcional: un Host raro no puede colar nada en la cabecera CSP.
var hostValido = regexp.MustCompile(`^[a-zA-Z0-9]([a-zA-Z0-9.-]{0,251}[a-zA-Z0-9])?(:[0-9]{1,5})?$`)

// origenPropio devuelve el origen del sitio para la CSP del entorno («https://sitio») y si
// dependió de la cabecera Host de la petición. En producción prioriza SITIO_URL para no confiar
// en Host; fuera de producción o sin SITIO_URL usa Host validado.
func (s *Server) origenPropio(r *http.Request) (string, bool) {
	if s.production && s.sitioURL != "" {
		u, err := url.Parse(s.sitioURL)
		if err == nil && (u.Scheme == "http" || u.Scheme == "https") && hostValido.MatchString(u.Host) {
			return strings.ToLower(u.Scheme + "://" + u.Host), false
		}
	}
	if !hostValido.MatchString(r.Host) {
		return "", true
	}
	esquema := "http"
	if s.production || r.TLS != nil {
		esquema = "https"
	}
	return esquema + "://" + strings.ToLower(r.Host), true
}

const prefijoEntornos = "entornos/"

// Archivos que se comprimen una vez y se guardan en memoria (app.css: 84 KB → 15 KB; Pyodide: 13 MB → 6 MB; PGlite: 16 MB → 5,3 MB).
var comprimibles = map[string]bool{".wasm": true, ".mjs": true, ".js": true, ".json": true, ".zip": true, ".css": true, ".html": true, ".data": true}

// Por debajo de 2 KB no compensa: se ahorraría menos de un paquete de red.
const minimoComprimir = 2 << 10

// El nombre puede llevar varias palabras (imagen-git-1.0.0).
var carpetaConVersion = regexp.MustCompile(`/[a-z]+(?:-[a-z]+)*-\d+\.\d+\.\d+/`)

type comprimido struct {
	once sync.Once
	gz   []byte
	err  error
}

type cacheGzip struct {
	mu       sync.Mutex
	archivos map[string]*comprimido
}

func (c *cacheGzip) obtener(fsys fs.FS, nombre string) ([]byte, error) {
	c.mu.Lock()
	if c.archivos == nil {
		c.archivos = map[string]*comprimido{}
	}
	e := c.archivos[nombre]
	if e == nil {
		e = &comprimido{}
		c.archivos[nombre] = e
	}
	c.mu.Unlock()
	e.once.Do(func() {
		var crudo []byte
		crudo, e.err = fs.ReadFile(fsys, nombre)
		if e.err != nil {
			return
		}
		var buf bytes.Buffer
		w, _ := gzip.NewWriterLevel(&buf, gzip.BestCompression)
		_, _ = w.Write(crudo)
		_ = w.Close()
		e.gz = buf.Bytes()
	})
	return e.gz, e.err
}

// servirEntorno pone las cabeceras de la caja aislada y sirve el archivo.
func (s *Server) servirEntorno(w http.ResponseWriter, r *http.Request, nombre string, siguiente http.Handler) {
	h := w.Header()
	envName := strings.SplitN(strings.TrimPrefix(nombre, prefijoEntornos), "/", 2)[0]
	perfil := PerfilCSPEstricto
	if f, ok := s.entornos[envName]; ok && f.PerfilCSP != "" {
		perfil = f.PerfilCSP
	}
	origen, desdeHost := s.origenPropio(r)
	csp, usoOrigen := cspParaPerfil(perfil, origen)
	h.Set("Content-Security-Policy", csp)
	if usoOrigen && desdeHost {
		h.Add("Vary", "Host")
	}
	h.Set("X-Frame-Options", "SAMEORIGIN")
	if carpetaConVersion.MatchString(nombre) {
		// La carpeta lleva la versión en el nombre (pyodide-…, wasmoon-…, typescript-…): si cambia, cambia la URL.
		h.Set("Cache-Control", "public, max-age=31536000, immutable")
	}
	s.servirComprimido(w, r, nombre, siguiente)
}

// servirComprimido manda la versión comprimida si el navegador la acepta y el archivo lo merece;
// si no, el archivo tal cual. Vale para todo lo estático, también el CSS y el JS de las páginas.
func (s *Server) servirComprimido(w http.ResponseWriter, r *http.Request, nombre string, siguiente http.Handler) {
	h := w.Header()
	if !aceptaGzip(r) || !comprimibles[path.Ext(nombre)] {
		siguiente.ServeHTTP(w, r)
		return
	}
	info, err := fs.Stat(s.static, nombre)
	if err != nil || info.IsDir() || info.Size() < minimoComprimir {
		siguiente.ServeHTTP(w, r)
		return
	}
	gz, err := s.gzip.obtener(s.static, nombre)
	if err != nil {
		siguiente.ServeHTTP(w, r)
		return
	}
	h.Set("Content-Encoding", "gzip")
	h.Add("Vary", "Accept-Encoding")
	if ct := tipoPorExtension(nombre); ct != "" {
		h.Set("Content-Type", ct)
	}
	http.ServeContent(w, r, nombre, time.Time{}, bytes.NewReader(gz))
}

func aceptaGzip(r *http.Request) bool {
	for _, parte := range strings.Split(r.Header.Get("Accept-Encoding"), ",") {
		if strings.TrimSpace(strings.SplitN(parte, ";", 2)[0]) == "gzip" {
			return true
		}
	}
	return false
}

func tipoPorExtension(nombre string) string {
	switch path.Ext(nombre) {
	case ".wasm":
		return "application/wasm"
	case ".mjs", ".js":
		return "text/javascript; charset=utf-8"
	case ".json":
		return "application/json"
	case ".zip":
		return "application/zip"
	case ".css":
		return "text/css; charset=utf-8"
	case ".html":
		return "text/html; charset=utf-8"
	case ".data":
		return "application/octet-stream"
	}
	return ""
}
