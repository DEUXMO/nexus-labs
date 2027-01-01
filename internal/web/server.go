// Package web contiene el servidor HTTP: rutas, plantillas, archivos estáticos y cabeceras de seguridad.
package web

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"errors"
	"fmt"
	"html/template"
	"io/fs"
	"log/slog"
	"net/http"
	"path"
	"sort"
	"strings"
	"time"
	"unicode"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/constancias"
	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/correo"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/fuentes"
	"github.com/DEUXMO/nexus-labs/internal/google"
	"github.com/DEUXMO/nexus-labs/internal/portafolio"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

//go:embed templates/*.html
var templateFiles embed.FS

//go:embed static
var staticFiles embed.FS

// Pinger es lo mínimo que /readyz necesita de la base de datos.
type Pinger interface {
	Ping(ctx context.Context) error
}

// Server agrupa las dependencias del sitio.
type Server struct {
	log         *slog.Logger
	db          Pinger // puede ser nil si se arranca sin base de datos
	cuentas     *cuentas.Servicio
	flags       flags.Set
	production  bool
	pages       map[string]*template.Template
	assetVer    string
	static      fs.FS
	gzip        cacheGzip
	progreso    *progreso.Servicio
	ajustes     *ajustes.Servicio
	fuentes     *fuentes.Servicio
	constancias *constancias.Servicio
	portafolios *portafolio.Servicio
	cursos      map[string]*contenido.Curso    // todos; lo que se ofrece al alumno sale de s.curso (visibles.go)
	motores     map[string]contenido.MotorReal // entorno del simulador → el programa de verdad que lo sustituye
	guias       map[string]contenido.Guia      // la guía rápida de cada lenguaje o entorno
	lista       []Route                        // las rutas en orden, según sus fichas; con su estado, Server.rutas
	entornos    map[string]fichaEntorno
	version     string

	correo   correo.Enviador
	buzon    *correo.Buzon
	sitioURL string

	google      google.Proveedor // nil: sin credenciales
	googleLlave [32]byte         // firma la cookie de vincular; cambia al reiniciar, y entonces se empieza otra vez
}

// Options configura New.
type Options struct {
	Logger      *slog.Logger
	DB          Pinger
	Cuentas     *cuentas.Servicio     // nil: cuentas en memoria (pruebas y local sin base)
	Progreso    *progreso.Servicio    // nil: progreso en memoria
	Ajustes     *ajustes.Servicio     // nil: lo que se activa en /admin vive en memoria
	Fuentes     *fuentes.Servicio     // nil: las versiones de las fuentes oficiales viven en memoria
	Constancias *constancias.Servicio // nil: las constancias viven en memoria
	Portafolios *portafolio.Servicio  // nil: los portafolios viven en memoria
	Flags       flags.Set
	Production  bool
	Version     string // commit publicado; /healthz lo muestra en la cabecera X-Version

	// Correo envía los correos (Brevo en producción). nil: «¿Olvidaste tu contraseña?» no aparece.
	Correo correo.Enviador
	// Buzon, solo fuera de producción: los correos se guardan en memoria y la prueba de pantalla
	// los lee en /pruebas/ultimo-correo. En producción se ignora.
	Buzon *correo.Buzon
	// SitioURL arma los enlaces de los correos (ver config.SitioURL).
	SitioURL string
	// Google es quien comprueba la identidad en «Continuar con Google». nil: el botón no aparece.
	// El de prueba se ignora en producción.
	Google google.Proveedor
}

// New prepara plantillas y estáticos. Si una plantilla tiene un error, falla al arrancar,
// no cuando un alumno abre la página.
func New(o Options) (*Server, error) {
	static, err := fs.Sub(staticFiles, "static")
	if err != nil {
		return nil, err
	}
	ver, err := hashFS(static)
	if err != nil {
		return nil, err
	}
	cursos, err := contenido.Cargar()
	if err != nil {
		return nil, err
	}
	entornos, err := cargarEntornos(static)
	if err != nil {
		return nil, err
	}
	s := &Server{log: o.Logger, db: o.DB, cuentas: o.Cuentas, progreso: o.Progreso, ajustes: o.Ajustes, fuentes: o.Fuentes, constancias: o.Constancias, portafolios: o.Portafolios, cursos: cursos, entornos: entornos, flags: o.Flags, production: o.Production, assetVer: ver, static: static, version: o.Version, correo: o.Correo, sitioURL: o.SitioURL}
	if !o.Production {
		s.buzon = o.Buzon
	}
	if _, esPrueba := o.Google.(*google.Prueba); !esPrueba || !o.Production {
		s.google = o.Google
	}
	_, _ = rand.Read(s.googleLlave[:])
	if s.cuentas == nil {
		s.cuentas = cuentas.NuevoServicio(cuentas.NuevaMemoria())
	}
	if s.progreso == nil {
		s.progreso = progreso.NuevoServicio(progreso.NuevaMemoria())
	}
	if s.fuentes == nil {
		s.fuentes = fuentes.NuevoServicio(fuentes.NuevaMemoria())
	}
	if s.portafolios == nil {
		s.portafolios = portafolio.NuevoServicio(portafolio.NuevaMemoria())
	}
	if s.constancias == nil {
		s.constancias = constancias.NuevoServicio(constancias.NuevaMemoria())
	}
	if s.ajustes == nil {
		s.ajustes = ajustes.NuevoServicio(ajustes.NuevaMemoria())
	}
	if s.log == nil {
		s.log = slog.Default()
	}
	if s.flags == nil {
		s.flags = flags.Set{}
	}
	for slug, c := range s.cursos {
		c = c.SinPartesApagadas(s.flags.On)
		if s.flags.On("catalogo-datos") {
			c = c.PorMotores()
		}
		s.cursos[slug] = c
	}
	s.motores = map[string]contenido.MotorReal{}
	for _, c := range s.cursos {
		if m := c.Ficha.MotorReal; m != nil {
			s.motores[m.Sustituye] = *m
		}
	}
	s.guias = contenido.GuiasPorID(s.cursos)
	s.lista = rutasDe(s.cursos)
	funcs := template.FuncMap{
		// asset añade la huella del contenido: al cambiar un CSS/JS cambia la URL y el
		// navegador descarga la versión nueva sin tener que subir números a mano.
		"asset": func(p string) string { return "/static/" + p + "?v=" + s.assetVer },
		// dict pasa varios valores a una plantilla parcial: dict "Clave" valor ...
		"dict": func(kv ...any) (map[string]any, error) {
			if len(kv)%2 != 0 {
				return nil, errors.New("dict necesita pares clave valor")
			}
			m := make(map[string]any, len(kv)/2)
			for i := 0; i < len(kv); i += 2 {
				k, ok := kv[i].(string)
				if !ok {
					return nil, errors.New("dict: las claves deben ser texto")
				}
				m[k] = kv[i+1]
			}
			return m, nil
		},
		"minuscula":    strings.ToLower,
		"texto":        contenido.HTML,
		"enLinea":      contenido.HTMLEnLinea,
		"numeroModulo": numeroModulo,
		"numeroRuta":   func(i int) int { return i + 1 },
		"iniciales":    iniciales,
	}
	s.pages = map[string]*template.Template{}
	for _, page := range []string{"home", "notfound", "fallo", "crear-cuenta", "entrar", "inicio", "aula", "ruta", "recuperar", "nueva-clave", "cuenta", "admin", "admin-cuentas", "admin-fuentes", "prohibido", "bloqueado", "guia", "constancia", "traslado", "vincular-google", "portafolio", "admin-portafolios"} {
		t, err := template.New("layout.html").Funcs(funcs).ParseFS(templateFiles, "templates/layout.html", "templates/brand.html", "templates/partes.html", "templates/admin-partes.html", "templates/"+page+".html")
		if err != nil {
			return nil, err
		}
		s.pages[page] = t
	}
	return s, nil
}

// Handler devuelve el enrutador con todo el middleware aplicado.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", s.handleHome)
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /readyz", s.handleReady)
	mux.HandleFunc("GET /empezar", s.handleEmpezar)
	mux.HandleFunc("GET /prueba", s.handlePrueba)
	mux.HandleFunc("GET /crear-cuenta", s.handleCrearCuentaForm)
	mux.HandleFunc("POST /crear-cuenta", s.handleCrearCuenta)
	mux.HandleFunc("GET /entrar", s.handleEntrarForm)
	mux.HandleFunc("POST /entrar", s.handleEntrar)
	mux.HandleFunc("POST /salir", s.handleSalir)
	mux.HandleFunc("GET /cuenta", s.handleCuenta)
	mux.HandleFunc("POST /cuenta/clave", s.handleCambiarClave)
	mux.HandleFunc("POST /cuenta/nombre", s.handleCambiarNombre)
	mux.HandleFunc("POST /cuenta/constancias", s.handlePrivacidadConstancias)
	mux.HandleFunc("POST /cuenta/portafolio", s.handleGuardarPortafolio)
	mux.HandleFunc("POST /cuenta/portafolio/privado", s.handlePortafolioPrivado)
	mux.HandleFunc("GET /u/{alias}", s.handlePortafolio)
	mux.HandleFunc("GET /admin/portafolios", s.handleAdminPortafolios)
	mux.HandleFunc("POST /admin/portafolios/{alias}", s.handleAdminOcultarPortafolio)
	mux.HandleFunc("GET /cuenta/traer-progreso", s.handleTraslado)
	mux.HandleFunc("POST /cuenta/traer-progreso", s.handleTrasladar)
	mux.HandleFunc("POST /inicio/ocultar-aviso", s.handleOcultarAviso)
	mux.HandleFunc("GET /auth/google", s.handleGoogle)
	mux.HandleFunc("GET /auth/google/callback", s.handleGoogleVuelta)
	mux.HandleFunc("GET /auth/google/vincular", s.handleGoogleVincularForm)
	mux.HandleFunc("POST /auth/google/vincular", s.handleGoogleVincular)
	mux.HandleFunc("POST /cuenta/google/desvincular", s.handleGoogleDesvincular)
	mux.HandleFunc("GET "+google.RutaPrueba, s.handleGooglePrueba)
	mux.HandleFunc("GET /constancias/{ruta}", s.handleConstancia)
	mux.HandleFunc("GET /verificar/{folio}", s.handleVerificar)
	mux.HandleFunc("GET /admin", s.handleAdmin)
	mux.HandleFunc("GET /admin/cuentas", s.handleAdminCuentas)
	mux.HandleFunc("GET /admin/fuentes", s.handleAdminFuentes)
	mux.HandleFunc("POST /admin/fuentes/revisar", s.handleAdminRevisarFuentes)
	mux.HandleFunc("POST /admin/fuentes/{id}/vista", s.handleAdminFuenteVista)
	mux.HandleFunc("POST /admin/usuarios/{id}/rol", s.handleAdminCambiarRol)
	mux.HandleFunc("POST /admin/visibilidad", s.handleAdminVisibilidad)
	mux.HandleFunc("GET /recuperar", s.handleRecuperarForm)
	mux.HandleFunc("POST /recuperar", s.handleRecuperar)
	mux.HandleFunc("GET /nueva-clave", s.handleNuevaClaveForm)
	mux.HandleFunc("POST /nueva-clave", s.handleNuevaClave)
	mux.HandleFunc("GET /pruebas/ultimo-correo", s.handleUltimoCorreo)
	mux.HandleFunc("GET /inicio", s.handleInicio)
	mux.HandleFunc("POST /inicio/ritmo", s.handleRitmo)
	mux.HandleFunc("GET /rutas/{ruta}", s.handleRuta)
	mux.HandleFunc("POST /rutas/{ruta}/lenguaje", s.handleElegirLenguaje)
	mux.HandleFunc("GET /guia", s.handleGuia)
	mux.HandleFunc("GET /aula/{curso}", s.handleAulaCurso)
	mux.HandleFunc("GET /aula/{curso}/{reto}", s.handleAulaReto)
	mux.HandleFunc("GET /aula/{curso}/{reto}/datos", s.handleAulaDatos)
	mux.HandleFunc("POST /aula/{curso}/{reto}/completado", s.handleAulaCompletado)
	mux.Handle("GET /static/", s.staticHandler())
	mux.HandleFunc("GET /favicon.ico", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/static/img/isotipo.svg", http.StatusMovedPermanently)
	})
	mux.HandleFunc("/", s.handleNotFound)
	// CrossOriginProtection (Go 1.25) rechaza los envíos de formulario que llegan desde
	// otra web (CSRF) mirando las cabeceras Sec-Fetch-Site y Origin del navegador.
	csrf := http.NewCrossOriginProtection()
	return s.logRequests(s.securityHeaders(csrf.Handler(mux)))
}

func (s *Server) staticHandler() http.Handler {
	files := http.StripPrefix("/static/", http.FileServerFS(s.static))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("v") == s.assetVer {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "public, max-age=300")
		}
		// Los estáticos son públicos; la caja aislada de los entornos (origen «null») los pide con CORS.
		w.Header().Set("Access-Control-Allow-Origin", "*")
		nombre := strings.TrimPrefix(r.URL.Path, "/static/")
		if strings.HasPrefix(nombre, prefijoEntornos) {
			s.servirEntorno(w, r, nombre, files)
			return
		}
		s.servirComprimido(w, r, nombre, files)
	})
}

// render pinta una página completa. Se escribe primero en memoria para que un error
// de plantilla dé un 500 limpio y no media página.
func (s *Server) render(w http.ResponseWriter, status int, page string, data any) {
	if d, ok := data.(pageData); ok {
		d.GuiaAbierta = s.flags.On("guia")
		data = d
	}
	var buf bytes.Buffer
	if err := s.pages[page].Execute(&buf, data); err != nil {
		s.log.Error("plantilla", "page", page, "err", err)
		http.Error(w, "Error interno al preparar la página.", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if w.Header().Get("Cache-Control") == "" { // las páginas personales ya ponen no-store
		w.Header().Set("Cache-Control", "no-cache")
		if d, ok := data.(pageData); ok && d.Prueba != nil { // cambia con la cookie de la prueba
			w.Header().Set("Cache-Control", "private, no-store")
		}
	}
	w.WriteHeader(status)
	_, _ = w.Write(buf.Bytes())
}

// hashFS calcula una huella corta de todos los estáticos.
func hashFS(fsys fs.FS) (string, error) {
	var names []string
	err := fs.WalkDir(fsys, ".", func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			names = append(names, p)
		}
		return err
	})
	if err != nil {
		return "", err
	}
	sort.Strings(names)
	h := sha256.New()
	for _, n := range names {
		b, err := fs.ReadFile(fsys, n)
		if err != nil {
			return "", err
		}
		h.Write([]byte(path.Clean(n)))
		h.Write(b)
	}
	return hex.EncodeToString(h.Sum(nil))[:10], nil
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(code int) {
	r.status = code
	r.ResponseWriter.WriteHeader(code)
}

func (s *Server) logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)
		if r.URL.Path == "/healthz" {
			return
		}
		s.log.Info("http", "method", r.Method, "path", r.URL.Path, "status", rec.status, "ms", time.Since(start).Milliseconds())
	})
}

func numeroModulo(i int) string {
	return fmt.Sprintf("%02d", i+1)
}

func iniciales(nombre string) string {
	partes := strings.Fields(nombre)
	if len(partes) == 0 {
		return "U"
	}
	var b strings.Builder
	for i := 0; i < len(partes) && i < 2; i++ {
		r := []rune(partes[i])
		if len(r) > 0 {
			b.WriteRune(unicode.ToUpper(r[0]))
		}
	}
	if b.Len() == 0 {
		return "U"
	}
	return b.String()
}
