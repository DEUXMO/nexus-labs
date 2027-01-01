package web

import (
	"compress/gzip"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

func navegadorConFlags(t *testing.T, f string) *navegador {
	t.Helper()
	s, err := New(Options{Flags: flags.Parse(f)})
	if err != nil {
		t.Fatal(err)
	}
	activarTodo(t, s) // los lenguajes nuevos llegan desactivados (visibles_test.go)
	return &navegador{t: t, h: s.Handler()}
}

func (n *navegador) entrarComoAna() {
	n.t.Helper()
	res, _ := n.post("/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"ana@correo.com"}, "clave": {"una frase larga"}})
	if res.StatusCode != http.StatusSeeOther || n.cookie == nil {
		n.t.Fatalf("no se pudo crear la cuenta: %d", res.StatusCode)
	}
}

// escoger elige el lenguaje del curso de Programación, como desde la página del curso.
func (n *navegador) escoger(lenguaje string) {
	n.t.Helper()
	res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {lenguaje}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/aula/programacion" {
		n.t.Fatalf("escoger %s: %d %s", lenguaje, res.StatusCode, res.Header.Get("Location"))
	}
}

func TestAulaApagadaNoExiste(t *testing.T) {
	n := navegadorConFlags(t, "")
	n.entrarComoAna()
	for _, p := range []string{"/aula/programacion", "/aula/programacion/LOG-1.1.1", "/aula/programacion/LOG-1.1.1/datos"} {
		if res, _ := n.get(p); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s con el interruptor apagado: %d, esperaba 404", p, res.StatusCode)
		}
	}
	if _, body := n.get("/inicio"); strings.Contains(body, `href="/aula/`) {
		t.Error("con el aula apagada, el inicio no debe enlazarla")
	}
}

func TestRecorridoAula(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")

	if res, _ := n.get("/aula/programacion/LOG-1.1.1"); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/entrar" {
		t.Fatalf("sin sesión el aula manda a Entrar: %d", res.StatusCode)
	}
	n.entrarComoAna()

	// Sin lenguaje escogido, el aula manda a escogerlo en la página del curso.
	for _, p := range []string{"/aula/programacion", "/aula/programacion/LOG-1.1.1"} {
		if res, _ := n.get(p); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/rutas/programacion#lenguaje" {
			t.Fatalf("%s sin lenguaje: %d %s", p, res.StatusCode, res.Header.Get("Location"))
		}
	}
	n.escoger("py")

	res, _ := n.get("/aula/programacion")
	if res.Header.Get("Location") != "/aula/programacion/LOG-1.1.1" {
		t.Fatalf("un alumno nuevo empieza en LOG-1.1.1, no en %q", res.Header.Get("Location"))
	}
	res, body := n.get("/aula/programacion/LOG-1.1.1")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("pantalla del reto: %d", res.StatusCode)
	}
	for _, want := range []string{
		"Tu primer programa", "Nivel 1 · Salida y variables",
		`sandbox="allow-scripts"`, "Tu tarea", "Ver una pista", "Lo que muestra tu programa", "Aprende",
		`<code>print</code>`, `data-lenguaje-activo="py"`, `Reto 1 de 12<span class="ide-codigo-reto"> · LOG-1.1.1</span>`, "Nivel 1 · Reto 1 de 12",
		`<span class="ide-pestana" data-tipo="py">main.py</span>`, "Python 3 · se ejecuta en tu navegador", `id="ver-explicacion"`,
		`<ol class="retos-nodos" aria-label="Mostrar mensajes y guardar datos">`,
		`<details class="tarea-plegable">`, `<span class="tarea-inicio">Haz que el programa muestre`, `class="ide-boton tarea-reiniciar" data-reiniciar`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("a la pantalla del reto le falta %q", want)
		}
	}
	// Base y Caso del nivel 1 se escriben desde cero; Trampa sigue trayendo su código con el error.
	desdeCero := []string{`data-editor-vacio="si"`, "Vaciar editor", `id="ver-ejemplo"`, `id="recuperar-codigo"`}
	for _, want := range desdeCero {
		if !strings.Contains(body, want) {
			t.Errorf("al reto desde cero le falta %q", want)
		}
	}
	if strings.Contains(body, "El editor está vacío") {
		t.Error("un reto desde cero no avisa de que el editor está vacío")
	}
	if _, trampa := n.get("/aula/programacion/LOG-1.1.2"); !strings.Contains(trampa, "Código inicial") ||
		!strings.Contains(trampa, "El editor está vacío") || strings.Contains(trampa, `data-editor-vacio`) {
		t.Error("un reto Trampa conserva su código inicial y la forma de recuperarlo")
	}
	// Solo se ve el lenguaje escogido: ni textos ni botón del otro.
	if strings.Contains(body, "console.log") || strings.Contains(body, `data-lenguaje="js"`) || strings.Contains(body, ">JavaScript<") {
		t.Error("con Python escogido, el aula no muestra JavaScript")
	}
	if strings.Contains(body, "allow-same-origin") {
		t.Error("el entorno no puede tener allow-same-origin: podría leer la sesión del alumno")
	}
	if strings.Count(body, "reto-nodo") != 12 {
		t.Errorf("la barra del nivel debe tener 12 retos")
	}
	if res.Header.Get("Cache-Control") != "private, no-store" {
		t.Error("la pantalla del reto es personal: no se guarda en cachés")
	}

	res, body = n.get("/aula/programacion/LOG-1.1.1/datos")
	var d datosReto
	if err := json.Unmarshal([]byte(body), &d); err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("datos del reto: %d %v", res.StatusCode, err)
	}
	if d.Entorno != "programacion" || d.Inicial["js"] == "" || len(d.Comprobar) == 0 {
		t.Errorf("faltan entorno, código inicial o comprobación: %+v", d)
	}
	if py, existe := d.Inicial["py"]; !existe || py != "" {
		t.Errorf("LOG-1.1.1 en Python se escribe desde cero, no con %q", py)
	}
	if strings.Contains(body, "Hola, soy Ana") {
		t.Error("los datos del reto no deben incluir la solución")
	}

	// Completar suma XP una sola vez.
	var r respuestaCompletado
	_, body = n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	if err := json.Unmarshal([]byte(body), &r); err != nil || !r.Nuevo || r.XP != 10 || r.Racha != 1 || r.Suma != 10 {
		t.Fatalf("primera vez: %s %v", body, err)
	}
	_, body = n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	if err := json.Unmarshal([]byte(body), &r); err != nil || r.Nuevo || r.XP != 10 || r.Suma != 0 {
		t.Fatalf("repetir no suma: %s %v", body, err)
	}
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/aula/programacion/LOG-1.1.2" {
		t.Errorf("tras completar el primero, continúa en LOG-1.1.2, no en %q", res.Header.Get("Location"))
	}
	if _, body := n.get("/inicio"); !strings.Contains(body, ">10<") {
		t.Error("el inicio debe mostrar los 10 XP")
	}
	if res, _ := n.get("/aula/programacion/LOG-99.1.1"); res.StatusCode != http.StatusNotFound {
		t.Error("un reto que no existe da 404")
	}
}

func TestCompletadoRechazaOtrasWebs(t *testing.T) {
	n := navegadorConFlags(t, "aula")
	n.entrarComoAna()
	req, _ := http.NewRequest(http.MethodPost, "/aula/programacion/LOG-1.1.1/completado", nil)
	req.Header.Set("Sec-Fetch-Site", "cross-site")
	if res, _ := n.hacer(req); res.StatusCode != http.StatusForbidden {
		t.Errorf("otra web no puede marcar retos como completados: %d", res.StatusCode)
	}
}

func TestEntornoApagadoMuestraMantenimiento(t *testing.T) {
	n := navegadorConFlags(t, "aula")
	n.entrarComoAna()
	n.escoger("py")
	_, body := n.get("/aula/programacion/LOG-1.1.1")
	if !strings.Contains(body, "Entorno en mantenimiento") || strings.Contains(body, "<iframe") {
		t.Error("con entorno-programacion apagado no se carga el editor")
	}
}

func TestCabecerasDelEntorno(t *testing.T) {
	h := newTestServer(t, nil)
	res, _ := get(t, h, "/static/entornos/programacion/entorno.html")
	csp := res.Header.Get("Content-Security-Policy")
	if !strings.Contains(csp, "'wasm-unsafe-eval'") || !strings.Contains(csp, "frame-ancestors 'self'") {
		t.Errorf("CSP del entorno: %s", csp)
	}
	if res.Header.Get("X-Frame-Options") != "SAMEORIGIN" {
		t.Error("el entorno solo se incrusta en el propio sitio")
	}
	// El resto del sitio conserva la CSP estricta.
	res, _ = get(t, h, "/")
	if strings.Contains(res.Header.Get("Content-Security-Policy"), "unsafe-eval") || res.Header.Get("X-Frame-Options") != "DENY" {
		t.Error("la portada no debe heredar los permisos del entorno")
	}
	// Python se sirve comprimido y con caché larga.
	req, _ := http.NewRequest(http.MethodGet, "/static/entornos/programacion/pyodide-314.0.8/pyodide.asm.wasm", nil)
	req.Header.Set("Accept-Encoding", "gzip, br")
	n := &navegador{t: t, h: h}
	res, body := n.hacer(req)
	if res.Header.Get("Content-Encoding") != "gzip" || res.Header.Get("Content-Type") != "application/wasm" ||
		!strings.Contains(res.Header.Get("Cache-Control"), "immutable") || len(body) > 4<<20 {
		t.Errorf("wasm: %v, %d bytes", res.Header, len(body))
	}
}

func TestAulaSinSesionNiReto(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/entrar" {
		t.Error("sin sesión, /aula/programacion manda a Entrar")
	}
	if res, _ := n.get("/aula/programacion/LOG-1.1.1/datos"); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("sin sesión no hay datos del reto: %d, esperaba 401", res.StatusCode)
	}
	if res, _ := n.post("/aula/programacion/LOG-1.1.1/completado", nil); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("sin sesión no se guarda progreso: %d", res.StatusCode)
	}
	if res, _ := n.get("/aula/otro-curso"); res.StatusCode != http.StatusNotFound {
		t.Error("un curso que no existe da 404")
	}
	n.entrarComoAna()
	if res, _ := n.post("/aula/programacion/LOG-9.9.9/completado", nil); res.StatusCode != http.StatusNotFound {
		t.Error("no se completa un reto que no existe")
	}
	if res, _ := n.get("/aula/programacion/LOG-9.9.9/datos"); res.StatusCode != http.StatusNotFound {
		t.Error("no hay datos de un reto que no existe")
	}
}

func TestEntornoSinGzipYArchivosPequenos(t *testing.T) {
	h := newTestServer(t, nil)
	n := &navegador{t: t, h: h}
	// Sin gzip se sirve el archivo tal cual.
	req, _ := http.NewRequest(http.MethodGet, "/static/entornos/programacion/pyodide-314.0.8/pyodide-lock.json", nil)
	res, body := n.hacer(req)
	if res.Header.Get("Content-Encoding") != "" || len(body) < 32<<10 {
		t.Errorf("sin Accept-Encoding: %v %d", res.Header.Get("Content-Encoding"), len(body))
	}
	// Con gzip, dos veces: la segunda sale de la memoria.
	for i := 0; i < 2; i++ {
		req, _ = http.NewRequest(http.MethodGet, "/static/entornos/programacion/pyodide-314.0.8/pyodide-lock.json", nil)
		req.Header.Set("Accept-Encoding", "deflate, gzip;q=0.9")
		if res, _ = n.hacer(req); res.Header.Get("Content-Encoding") != "gzip" || res.Header.Get("Content-Type") != "application/json" {
			t.Errorf("con gzip: %v", res.Header)
		}
	}
	// Un archivo pequeño no se comprime (no compensa).
	req, _ = http.NewRequest(http.MethodGet, "/static/entornos/programacion/ficha.json", nil)
	req.Header.Set("Accept-Encoding", "gzip")
	if res, _ = n.hacer(req); res.Header.Get("Content-Encoding") != "" {
		t.Error("ficha.json es pequeño: no se comprime")
	}
	if tipoPorExtension("a.zip") != "application/zip" || tipoPorExtension("a.txt") != "" {
		t.Error("tipos de archivo")
	}
}

// El CSS y el JS de las páginas también viajan comprimidos, y sin gzip llegan enteros.
func TestEstilosYProgramasComprimidos(t *testing.T) {
	n := &navegador{t: t, h: newTestServer(t, nil)}
	for ruta, tipo := range map[string]string{"/static/css/app.css": "text/css; charset=utf-8", "/static/js/aula.js": "text/javascript; charset=utf-8"} {
		req, _ := http.NewRequest(http.MethodGet, ruta, nil)
		res, entero := n.hacer(req)
		if res.Header.Get("Content-Encoding") != "" || res.Header.Get("Content-Type") != tipo {
			t.Errorf("%s sin Accept-Encoding: %v", ruta, res.Header)
		}
		req, _ = http.NewRequest(http.MethodGet, ruta, nil)
		req.Header.Set("Accept-Encoding", "gzip, deflate, br")
		res, corto := n.hacer(req)
		if res.Header.Get("Content-Encoding") != "gzip" || res.Header.Get("Content-Type") != tipo ||
			!strings.Contains(strings.Join(res.Header.Values("Vary"), ","), "Accept-Encoding") || len(corto)*2 > len(entero) {
			t.Errorf("%s con gzip: %v, %d de %d bytes", ruta, res.Header, len(corto), len(entero))
		}
		lector, err := gzip.NewReader(strings.NewReader(corto))
		if err != nil {
			t.Fatal(err)
		}
		if b, err := io.ReadAll(lector); err != nil || string(b) != entero {
			t.Errorf("%s: al descomprimir no sale el mismo archivo (%v)", ruta, err)
		}
	}
}

// Las máquinas Linux llevan la versión en el nombre de su carpeta: se guardan para siempre en el navegador.
func TestCarpetaConVersion(t *testing.T) {
	for nombre, quiere := range map[string]bool{
		"entornos/linux-vm/imagen-1.0.0/estado.zst":   true,
		"entornos/git-vm/imagen-git-1.0.0/estado.zst": true,
		"entornos/git-vm/entorno.js":                  false,
		"entornos/git-vm/imagen-git/estado.zst":       false,
	} {
		if carpetaConVersion.MatchString(nombre) != quiere {
			t.Errorf("%s: esperaba %v", nombre, quiere)
		}
	}
}

// Safari no reconoce 'self' dentro del trabajador del editor (nace de un blob): la CSP del entorno
// nombra también el origen real, y un Host extraño no puede colarse en la cabecera.
func TestCSPEntornoNombraElOrigen(t *testing.T) {
	casos := []struct {
		host, produccion, sitioURL, quiere string
		varyHost                           bool
		evitar                             string
	}{
		{"localhost:3000", "", "", "script-src 'self' http://localhost:3000 'unsafe-eval'", true, ""},
		{"127.0.0.1:4123", "", "http://localhost:3000", "script-src 'self' http://127.0.0.1:4123 'unsafe-eval'", true, "localhost:3000"},
		{"Nexus-Labs.onrender.com", "si", "", "script-src 'self' https://nexus-labs.onrender.com 'unsafe-eval'", true, ""},
		{"otro.ejemplo", "si", "https://nexus-labs.onrender.com", "script-src 'self' https://nexus-labs.onrender.com 'unsafe-eval'", false, "otro.ejemplo"},
		{"malo.com; script-src *", "", "", "script-src 'self' 'unsafe-eval'", true, "malo.com"},
		{"malo.com:99999999", "", "", "script-src 'self' 'unsafe-eval'", true, "malo.com"},
	}
	for _, c := range casos {
		s, err := New(Options{Production: c.produccion != "", SitioURL: c.sitioURL})
		if err != nil {
			t.Fatal(err)
		}
		req := httptest.NewRequest(http.MethodGet, "/static/entornos/programacion/entorno.html", nil)
		req.Host = c.host
		rec := httptest.NewRecorder()
		s.Handler().ServeHTTP(rec, req)
		csp := rec.Header().Get("Content-Security-Policy")
		if !strings.Contains(csp, c.quiere) {
			t.Errorf("Host %q: falta %q en %s", c.host, c.quiere, csp)
		}
		if !strings.Contains(csp, "connect-src 'self'") {
			t.Errorf("Host %q: falta connect-src 'self' en %s", c.host, csp)
		}
		if c.evitar != "" && strings.Contains(csp, c.evitar) {
			t.Errorf("Host %q: no debe incluir %q en %s", c.host, c.evitar, csp)
		}
		var tieneVaryHost bool
		for _, v := range rec.Header().Values("Vary") {
			for _, parte := range strings.Split(v, ",") {
				if strings.EqualFold(strings.TrimSpace(parte), "Host") {
					tieneVaryHost = true
				}
			}
		}
		if tieneVaryHost != c.varyHost {
			t.Errorf("Host %q (sitioURL=%q): Vary Host=%v, se esperaba %v (Vary=%v)", c.host, c.sitioURL, tieneVaryHost, c.varyHost, rec.Header().Values("Vary"))
		}
	}
}

func TestPerfilesCSPEntornoYRegistro(t *testing.T) {
	// 1. Perfil estricto: sin eval, sin blob, sin depender del origen.
	cspEstricto, uso := cspParaPerfil(PerfilCSPEstricto, "http://localhost:3000")
	if uso {
		t.Error("estricto no debe depender del origen")
	}
	for _, prohibido := range []string{"unsafe-eval", "wasm-unsafe-eval", "unsafe-inline", "blob:", "localhost:3000"} {
		if strings.Contains(cspEstricto, prohibido) {
			t.Errorf("perfil estricto no debe incluir %q: %s", prohibido, cspEstricto)
		}
	}
	if !strings.Contains(cspEstricto, "script-src 'self'") || !strings.Contains(cspEstricto, "connect-src 'none'") || !strings.Contains(cspEstricto, "frame-ancestors 'self'") {
		t.Errorf("perfil estricto incompleto: %s", cspEstricto)
	}

	// 2. Perfil preview-web: permite doble caja con blob: sin eval ni unsafe-inline.
	cspPreview, uso := cspParaPerfil(PerfilCSPPreviewWeb, "http://localhost:3000")
	if uso {
		t.Error("preview-web no debe depender del origen")
	}
	for _, quiere := range []string{"script-src 'self' data:;", "style-src 'self' data:;", "connect-src 'none';", "frame-src blob:;", "child-src blob:;", "worker-src 'none'", "frame-ancestors 'self'"} {
		if !strings.Contains(cspPreview, quiere) {
			t.Errorf("perfil preview-web debe incluir %q: %s", quiere, cspPreview)
		}
	}
	for _, prohibido := range []string{"unsafe-inline", "unsafe-eval", "wasm-unsafe-eval", "frame-src blob: data:"} {
		if strings.Contains(cspPreview, prohibido) {
			t.Errorf("perfil preview-web no debe incluir %q: %s", prohibido, cspPreview)
		}
	}

	// 3. Perfil desconocido: fail-closed a estricto.
	cspDesconocido, uso := cspParaPerfil("desconocido", "http://localhost:3000")
	if uso || cspDesconocido != cspEstricto {
		t.Errorf("perfil desconocido debe aplicar fail-closed a estricto: uso=%v csp=%s", uso, cspDesconocido)
	}

	// 4. cargarEntornos con estricto + preview-web, archivo suelto ignorado y validación de fichas inválidas.
	fsys := fstest.MapFS{
		"entornos/nota.txt":            {Data: []byte("archivo suelto")},
		"entornos/docker/ficha.json":   {Data: []byte(`{"nombre":"docker","titulo":"Docker","version":"1.0","interruptor":"entorno-docker","pagina":"entorno.html","perfil_csp":"estricto","protocolo":2}`)},
		"entornos/docker/entorno.html": {Data: []byte("<html></html>")},
		"entornos/web/ficha.json":      {Data: []byte(`{"nombre":"web","titulo":"Web","version":"1.0","interruptor":"entorno-web","pagina":"entorno.html","perfil_csp":"preview-web","protocolo":2}`)},
		"entornos/web/entorno.html":    {Data: []byte("<html></html>")},
	}
	entornos, err := cargarEntornos(fsys)
	if err != nil {
		t.Fatalf("cargarEntornos válido falló: %v", err)
	}
	if len(entornos) != 2 || entornos["docker"].PerfilCSP != PerfilCSPEstricto || entornos["web"].PerfilCSP != PerfilCSPPreviewWeb {
		t.Errorf("perfiles cargados inesperados: %+v", entornos)
	}
	if _, err := cargarEntornos(fstest.MapFS{}); err == nil {
		t.Error("sin carpeta entornos/ debe fallar")
	}
	if _, err := cargarEntornos(fstest.MapFS{"entornos/sinficha/entorno.html": {Data: []byte("<html></html>")}}); err == nil {
		t.Error("carpeta sin ficha.json debe fallar")
	}
	if _, err := cargarEntornos(fstest.MapFS{"entornos/roto/ficha.json": {Data: []byte("{")}}); err == nil {
		t.Error("ficha.json con JSON roto debe fallar")
	}
	if _, err := cargarEntornos(fstest.MapFS{"entornos/x/ficha.json": {Data: []byte(`{"nombre":"x","interruptor":"entorno-x","pagina":"entorno.html","perfil_csp":"estricto"}`)}}); err == nil {
		t.Error("ficha válida sin entorno.html debe fallar")
	}

	for nombre, ficha := range map[string]string{
		"perfil inválido":      `{"nombre":"x","interruptor":"entorno-x","pagina":"entorno.html","perfil_csp":"abierto"}`,
		"sin perfil":           `{"nombre":"x","interruptor":"entorno-x","pagina":"entorno.html"}`,
		"nombre distinto":      `{"nombre":"otro","interruptor":"entorno-x","pagina":"entorno.html","perfil_csp":"estricto"}`,
		"sin interruptor":      `{"nombre":"x","interruptor":"","pagina":"entorno.html","perfil_csp":"estricto"}`,
		"interruptor distinto": `{"nombre":"x","interruptor":"entorno-otro","pagina":"entorno.html","perfil_csp":"estricto"}`,
		"página distinta":      `{"nombre":"x","interruptor":"entorno-x","pagina":"falta.html","perfil_csp":"estricto"}`,
		"página traversal":     `{"nombre":"x","interruptor":"entorno-x","pagina":"../entorno.html","perfil_csp":"estricto"}`,
		"protocolo negativo":   `{"nombre":"x","interruptor":"entorno-x","pagina":"entorno.html","perfil_csp":"estricto","protocolo":-1}`,
	} {
		invalido := fstest.MapFS{
			"entornos/x/ficha.json":   {Data: []byte(ficha)},
			"entornos/x/entorno.html": {Data: []byte("<html></html>")},
		}
		if _, err := cargarEntornos(invalido); err == nil {
			t.Errorf("%s: cargarEntornos debería fallar", nombre)
		}
	}

	tipos := map[string]string{
		"a.wasm": "application/wasm",
		"a.mjs":  "text/javascript; charset=utf-8",
		"a.js":   "text/javascript; charset=utf-8",
		"a.json": "application/json",
		"a.zip":  "application/zip",
		"a.css":  "text/css; charset=utf-8",
		"a.html": "text/html; charset=utf-8",
		"a.txt":  "",
	}
	for archivo, want := range tipos {
		if got := tipoPorExtension(archivo); got != want {
			t.Errorf("tipoPorExtension(%q) = %q, esperaba %q", archivo, got, want)
		}
	}

	// 5. servirEntorno con estricto, preview-web y carpeta desconocida (fail-closed) sin Vary: Host.
	s, err := New(Options{})
	if err != nil {
		t.Fatal(err)
	}
	s.static = fsys
	s.entornos = entornos
	for _, caso := range []struct {
		ruta, quiere, evita string
	}{
		{"/static/entornos/docker/entorno.html", "script-src 'self';", "unsafe-eval"},
		{"/static/entornos/web/entorno.html", "frame-src blob:", "unsafe-eval"},
		{"/static/entornos/desconocido/entorno.html", "script-src 'self';", "blob:"},
	} {
		req := httptest.NewRequest(http.MethodGet, caso.ruta, nil)
		req.Host = "localhost:3000"
		rec := httptest.NewRecorder()
		s.Handler().ServeHTTP(rec, req)
		csp := rec.Header().Get("Content-Security-Policy")
		if !strings.Contains(csp, caso.quiere) || strings.Contains(csp, caso.evita) {
			t.Errorf("%s: CSP inesperada %q", caso.ruta, csp)
		}
		for _, v := range rec.Header().Values("Vary") {
			if strings.Contains(strings.ToLower(v), "host") {
				t.Errorf("%s: no debe añadir Vary: Host cuando usoOrigen=false (%v)", caso.ruta, rec.Header().Values("Vary"))
			}
		}
	}
}

func TestEntornoURL(t *testing.T) {
	apagado, err := New(Options{Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	if u, ok := apagado.entornoURL("programacion"); ok || u != "" {
		t.Errorf("con entorno-programacion apagado esperaba (\"\", false), obtuve (%q, %v)", u, ok)
	}
	if u, ok := apagado.entornoURL("inexistente"); ok || u != "" {
		t.Errorf("entorno inexistente esperaba (\"\", false), obtuve (%q, %v)", u, ok)
	}

	encendido, err := New(Options{Flags: flags.Parse("aula,entorno-programacion")})
	if err != nil {
		t.Fatal(err)
	}
	u, ok := encendido.entornoURL("programacion")
	if !ok || !strings.HasPrefix(u, "/static/entornos/programacion/entorno.html?v=") {
		t.Errorf("entornoURL(programacion) = (%q, %v)", u, ok)
	}
}

func TestAulaCursoSinLenguajeYDatos(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse("aula,entorno-programacion,entorno-docker")})
	if err != nil {
		t.Fatal(err)
	}
	s.cursos["docker"] = cursoDockerSintetico(t)

	n := &navegador{t: t, h: s.Handler()}
	// Sin sesión, /datos responde 401.
	if res, _ := n.get("/aula/docker/DOCK-1.1.1/datos"); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("sin sesión en /datos esperaba 401, obtuve %d", res.StatusCode)
	}
	n.entrarComoAna()

	// Sin lenguaje escogido, NO redirige a #lenguaje: va directo al primer reto.
	if res, _ := n.get("/aula/docker"); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/aula/docker/DOCK-1.1.1" {
		t.Fatalf("curso sin lenguajes debe ir al reto, no a %d %q", res.StatusCode, res.Header.Get("Location"))
	}

	// La pantalla del aula del curso sin lenguaje responde 200 y expone data-entorno y data-lenguaje-activo="".
	res, body := n.get("/aula/docker/DOCK-1.1.1")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /aula/docker/DOCK-1.1.1 = %d", res.StatusCode)
	}
	for _, want := range []string{`data-lenguaje-activo=""`, `data-entorno="programacion"`, "Listar contenedores", "Lista los contenedores.", "Docker · se ejecuta en tu navegador"} {
		if !strings.Contains(body, want) {
			t.Errorf("pantalla de aula sin lenguaje debe incluir %q", want)
		}
	}
	if strings.Contains(body, `<span class="ide-pestana"></span>`) || strings.Contains(body, `<span class="ide-version"> · `) {
		t.Error("pantalla de aula sin lenguaje no debe renderizar pestaña o versión en blanco")
	}

	// /datos incluye entorno y escenario del reto.
	res, body = n.get("/aula/docker/DOCK-1.1.1/datos")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("/aula/docker/DOCK-1.1.1/datos = %d", res.StatusCode)
	}
	var d datosReto
	if err := json.Unmarshal([]byte(body), &d); err != nil {
		t.Fatal(err)
	}
	if d.Entorno != "programacion" || string(d.Escenario) != `{"contenedores":["web"]}` {
		t.Errorf("datosReto inesperado: %+v", d)
	}

	// construirVistaAula resuelve textos planos y deja LenguajeID == "" pero rellena Archivo y Version.
	cDocker := s.cursos["docker"]
	rDocker := cDocker.Reto("DOCK-1.1.1")
	req := httptest.NewRequest(http.MethodGet, "/aula/docker/DOCK-1.1.1", nil)
	rec := httptest.NewRecorder()
	lang, ok := s.lenguajeDelCurso(rec, req, cDocker, "u1")
	if !ok || lang != nil {
		t.Fatalf("lenguajeDelCurso sin lenguajes: (%+v, %v)", lang, ok)
	}
	v := s.construirVistaAula(cDocker, rDocker, lang, map[string]bool{}, false, false)
	if v.LenguajeID != "" || v.EntornoID != "programacion" || v.Entorno == "" ||
		v.Archivo == "" || v.Version != "Docker" ||
		v.Explicacion != "Usa `docker ps`." || v.Ejemplo != "docker ps -a" || v.Despues != "Muestra todos." ||
		v.Tarea != "Lista los contenedores." || v.Pista != "Prueba `docker ps`." {
		t.Errorf("vistaAula sin lenguaje inesperada: %+v", v)
	}
}

func TestEntornoDockerAulaYPanelPropio(t *testing.T) {
	// 1. Con entorno-docker apagado, el aula responde 404 y no expone URL de entorno.
	apagado, err := New(Options{Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	if u, ok := apagado.entornoURL("docker"); ok || u != "" {
		t.Errorf("con entorno-docker apagado esperaba (\"\", false), obtuve (%q, %v)", u, ok)
	}
	nOff := &navegador{t: t, h: apagado.Handler()}
	nOff.entrarComoAna()
	for _, p := range []string{"/aula/docker", "/aula/docker/DOCK-1.1.1", "/aula/docker/DOCK-1.1.1/datos"} {
		if res, _ := nOff.get(p); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s con entorno-docker apagado: %d, esperaba 404", p, res.StatusCode)
		}
	}

	// 2. Con entorno-docker encendido, sirve Taller Docker con CSP estricta y panel_propio="si".
	s, err := New(Options{Flags: flags.Parse("aula,entorno-docker")})
	if err != nil {
		t.Fatal(err)
	}
	u, ok := s.entornoURL("docker")
	if !ok || !strings.HasPrefix(u, "/static/entornos/docker/entorno.html?v=") {
		t.Fatalf("entornoURL(docker) = (%q, %v)", u, ok)
	}

	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()

	res, _ := n.get("/aula/docker")
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/aula/docker/DOCK-1.1.1" {
		t.Fatalf("/aula/docker debe ir directo a DOCK-1.1.1, obtuve %d %q", res.StatusCode, res.Header.Get("Location"))
	}

	res, body := n.get("/aula/docker/DOCK-1.1.1")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /aula/docker/DOCK-1.1.1 = %d", res.StatusCode)
	}
	for _, want := range []string{
		`data-panel-propio="si"`,
		`data-entorno="docker"`,
		"Práctica de Docker",
		"Simulador · se ejecuta en tu navegador",
		`id="aviso-comprobar"`,
		`sandbox="allow-scripts"`,
		`src="/static/entornos/docker/entorno.html?v=`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("el aula de Docker debe incluir %q", want)
		}
	}
	for _, avoid := range []string{`class="consola`, `id="aviso-vacio"`, "allow-same-origin"} {
		if strings.Contains(body, avoid) {
			t.Errorf("con panel_propio=si el aula no debe incluir %q", avoid)
		}
	}

	// CSP estricto en entorno.html de Docker sin unsafe-eval ni Vary: Host.
	res, _ = n.get("/static/entornos/docker/entorno.html")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET entorno.html = %d", res.StatusCode)
	}
	csp := res.Header.Get("Content-Security-Policy")
	if !strings.Contains(csp, "script-src 'self';") || strings.Contains(csp, "unsafe-eval") {
		t.Errorf("CSP inesperada en entorno Docker: %q", csp)
	}
	for _, v := range res.Header.Values("Vary") {
		if strings.Contains(strings.ToLower(v), "host") {
			t.Errorf("no esperaba Vary: Host en estricto (%v)", res.Header.Values("Vary"))
		}
	}

	// /datos oculta comandos_reales antes de completar (Cache-Control: private, no-store); /completado los desbloquea y suma +10 XP.
	res, body = n.get("/aula/docker/DOCK-1.1.1/datos")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /datos = %d", res.StatusCode)
	}
	if cc := res.Header.Get("Cache-Control"); cc != "private, no-store" {
		t.Errorf("GET /datos debe devolver Cache-Control %q, obtuve %q", "private, no-store", cc)
	}
	if strings.Contains(body, "comandos_reales") || strings.Contains(body, "docker run hello-world") {
		t.Errorf("GET /datos antes de completar no debe exponer comandos_reales: %s", body)
	}
	var d datosReto
	if err := json.Unmarshal([]byte(body), &d); err != nil {
		t.Fatal(err)
	}
	if d.Entorno != "docker" || len(d.Escenario) != 0 || !strings.Contains(string(d.Comprobar), "DOCK-1.1.1") {
		t.Errorf("datosReto Docker inesperado antes de completar: %+v", d)
	}

	// Un reto con más campos en escenario conserva sus datos salvo comandos_reales.
	res, body = n.get("/aula/docker/DOCK-1.2.3/datos")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /datos DOCK-1.2.3 = %d", res.StatusCode)
	}
	if !strings.Contains(body, "hostBusyPorts") || strings.Contains(body, "comandos_reales") {
		t.Errorf("GET /datos DOCK-1.2.3 inesperado: %s", body)
	}

	res, body = n.post("/aula/docker/DOCK-1.1.1/completado", nil)
	if res.StatusCode != http.StatusOK {
		t.Fatalf("POST completado = %d", res.StatusCode)
	}
	var rc respuestaCompletado
	if err := json.Unmarshal([]byte(body), &rc); err != nil || !rc.Nuevo || rc.XP != 10 || rc.Suma != 10 {
		t.Errorf("completado Docker inesperado: %s (%v)", body, err)
	}
	if len(rc.ComandosReales) == 0 || !strings.Contains(strings.Join(rc.ComandosReales, "\n"), "docker run hello-world") {
		t.Errorf("POST completado debe incluir comandos_reales con hello-world, obtuve %+v", rc.ComandosReales)
	}

	res, body = n.get("/aula/docker/DOCK-1.1.1/datos")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /datos tras completar = %d", res.StatusCode)
	}
	if !strings.Contains(body, "comandos_reales") || !strings.Contains(body, "docker run hello-world") {
		t.Errorf("GET /datos tras completar debe incluir comandos_reales: %s", body)
	}
}

func TestEntornosWebYAPI(t *testing.T) {
	sOff, err := New(Options{Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	nOff := &navegador{t: t, h: sOff.Handler()}
	nOff.entrarComoAna()
	if res, _ := nOff.get("/aula/web/WEB-1.1.1"); res.StatusCode != http.StatusNotFound {
		t.Errorf("con entorno-web apagado esperaba 404, obtuve %d", res.StatusCode)
	}

	s, err := New(Options{Flags: flags.Parse("aula,entorno-web,entorno-api")})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()

	// Taller Web: CSP preview-web, panel_propio y /datos.
	res, body := n.get("/aula/web/WEB-1.1.1")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `data-panel-propio="si"`) || strings.Contains(body, `id="aviso-vacio"`) {
		t.Fatalf("GET /aula/web/WEB-1.1.1 inesperado: %d", res.StatusCode)
	}
	res, _ = n.get("/static/entornos/web/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); !strings.Contains(csp, "frame-src blob:;") || strings.Contains(csp, "unsafe-eval") {
		t.Errorf("CSP inesperada en Taller Web: %q", csp)
	}

	// Cliente de API: CSP estricto, panel_propio y /datos + /completado.
	res, body = n.get("/aula/web/WEB-4.1.1")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `data-entorno="api"`) || !strings.Contains(body, `data-panel-propio="si"`) {
		t.Fatalf("GET /aula/web/WEB-4.1.1 inesperado: %d", res.StatusCode)
	}
	res, _ = n.get("/static/entornos/api/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'self';") || !strings.Contains(csp, "frame-src 'none';") {
		t.Errorf("CSP inesperada en Cliente de API: %q", csp)
	}
	res, body = n.get("/aula/web/WEB-4.1.1/datos")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `"entorno":"api"`) {
		t.Errorf("GET /datos WEB-4.1.1 inesperado: %d %s", res.StatusCode, body)
	}
	res, body = n.post("/aula/web/WEB-4.1.1/completado", nil)
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `"xp":10`) {
		t.Errorf("POST completado WEB-4.1.1 inesperado: %d %s", res.StatusCode, body)
	}
}

func TestEntornosSQLYNoSQLYProteccionM1(t *testing.T) {
	// M1: entorno-web encendido pero entorno-api apagado => 503 en /datos y /completado de WEB-4.1.1.
	sSoloWeb, err := New(Options{Flags: flags.Parse("aula,entorno-web")})
	if err != nil {
		t.Fatal(err)
	}
	nSoloWeb := &navegador{t: t, h: sSoloWeb.Handler()}
	nSoloWeb.entrarComoAna()
	if res, _ := nSoloWeb.get("/aula/web/WEB-4.1.1/datos"); res.StatusCode != http.StatusServiceUnavailable {
		t.Errorf("M1: esperaba 503 en /datos WEB-4.1.1 sin entorno-api, obtuve %d", res.StatusCode)
	}
	if res, _ := nSoloWeb.post("/aula/web/WEB-4.1.1/completado", nil); res.StatusCode != http.StatusServiceUnavailable {
		t.Errorf("M1: esperaba 503 en /completado WEB-4.1.1 sin entorno-api, obtuve %d", res.StatusCode)
	}

	// M1: entorno-sql encendido pero entorno-nosql apagado => 503 en /datos y /completado de NOSQL-1.1.1.
	sSoloSQL, err := New(Options{Flags: flags.Parse("aula,entorno-sql")})
	if err != nil {
		t.Fatal(err)
	}
	nSoloSQL := &navegador{t: t, h: sSoloSQL.Handler()}
	nSoloSQL.entrarComoAna()
	if res, _ := nSoloSQL.get("/aula/datos/NOSQL-1.1.1/datos"); res.StatusCode != http.StatusServiceUnavailable {
		t.Errorf("M1: esperaba 503 en /datos NOSQL-1.1.1 sin entorno-nosql, obtuve %d", res.StatusCode)
	}
	if res, _ := nSoloSQL.post("/aula/datos/NOSQL-1.1.1/completado", nil); res.StatusCode != http.StatusServiceUnavailable {
		t.Errorf("M1: esperaba 503 en /completado NOSQL-1.1.1 sin entorno-nosql, obtuve %d", res.StatusCode)
	}

	// Ambos encendidos: CSP estricto, panel_propio, /datos y /completado OK.
	s, err := New(Options{Flags: flags.Parse("aula,entorno-sql,entorno-nosql")})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()

	res, body := n.get("/aula/datos/SQL-1.1.1")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `data-entorno="sql"`) || !strings.Contains(body, `data-panel-propio="si"`) {
		t.Fatalf("GET /aula/datos/SQL-1.1.1 inesperado: %d", res.StatusCode)
	}
	res, _ = n.get("/static/entornos/sql/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'self';") || !strings.Contains(csp, "frame-src 'none';") {
		t.Errorf("CSP inesperada en Consola SQL: %q", csp)
	}
	res, body = n.get("/aula/datos/SQL-1.1.1/datos")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `"entorno":"sql"`) {
		t.Errorf("GET /datos SQL-1.1.1 inesperado: %d %s", res.StatusCode, body)
	}
	res, body = n.post("/aula/datos/SQL-1.1.1/completado", nil)
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `"xp":10`) {
		t.Errorf("POST completado SQL-1.1.1 inesperado: %d %s", res.StatusCode, body)
	}

	res, body = n.get("/aula/datos/NOSQL-1.1.1")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `data-entorno="nosql"`) || !strings.Contains(body, `data-panel-propio="si"`) {
		t.Fatalf("GET /aula/datos/NOSQL-1.1.1 inesperado: %d", res.StatusCode)
	}
	res, _ = n.get("/static/entornos/nosql/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'self';") || !strings.Contains(csp, "frame-src 'none';") {
		t.Errorf("CSP inesperada en Explorador NoSQL: %q", csp)
	}
	res, body = n.get("/aula/datos/NOSQL-1.1.1/datos")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `"entorno":"nosql"`) {
		t.Errorf("GET /datos NOSQL-1.1.1 inesperado: %d %s", res.StatusCode, body)
	}
	res, body = n.post("/aula/datos/NOSQL-1.1.1/completado", nil)
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `"xp":20`) {
		t.Errorf("POST completado NOSQL-1.1.1 inesperado: %d %s", res.StatusCode, body)
	}
}

func cursoDockerSintetico(t *testing.T) *contenido.Curso {
	t.Helper()
	fsys := fstest.MapFS{
		"docker/indice.json": {Data: []byte(`{
			"nombre": "Docker",
			"lenguajes": [],
			"niveles": [{"id":"DOCK-1","nombre":"Contenedores","resumen":"Arrancar y detener contenedores."}]
		}`)},
		"docker/DOCK-1.json": {Data: []byte(`{
			"id": "DOCK-1",
			"nombre": "Contenedores",
			"pasos": ["Primer paso"],
			"retos": [{
				"id": "DOCK-1.1.1",
				"paso": 1,
				"tipo": "base",
				"titulo": "Listar contenedores",
				"entorno": "programacion",
				"explicacion": "Usa ` + "`docker ps`" + `.",
				"ejemplo": "docker ps -a",
				"despues": "Muestra todos.",
				"tarea": "Lista los contenedores.",
				"pista": "Prueba ` + "`docker ps`" + `.",
				"escenario": {"contenedores":["web"]},
				"comprobar": {"ok":true},
				"exito": "¡Listo!"
			}]
		}`)},
	}
	cursos, err := contenido.CargarFS(fsys)
	if err != nil {
		t.Fatal(err)
	}
	return cursos["docker"]
}

func TestConstruirVistaAulaArchivosYFallbacks(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse("aula,entorno-programacion")})
	if err != nil {
		t.Fatal(err)
	}

	// 1. langID == "js" selecciona main.js y JavaScript.
	cProg := s.cursos["programacion"]
	rProg := cProg.Primero()
	js := cProg.BuscarLenguaje("js")
	vJS := s.construirVistaAula(cProg, rProg, js, map[string]bool{}, false, false)
	if vJS.Archivo != "main.js" || vJS.Version != "JavaScript" {
		t.Errorf("con js esperaba main.js / JavaScript, obtuve (%q, %q)", vJS.Archivo, vJS.Version)
	}

	// 2. Cursos sin lenguaje: prioridad index.html > Dockerfile > orden alfabético > c.Nombre > entornoID.
	construirCaso := func(nombreCurso, entornoID string, inicial contenido.PorLenguaje, pasoReto int) *vistaAula {
		n := &contenido.Nivel{ID: "X-1", Numero: 1, Nombre: "Uno", Pasos: []string{"Paso 1"}}
		r := &contenido.Reto{ID: "X-1.1.1", Paso: pasoReto, Tipo: "base", Titulo: "R", Inicial: inicial, Nivel: n}
		n.Retos = []*contenido.Reto{r}
		c := &contenido.Curso{Slug: "x", Nombre: nombreCurso, Entorno: entornoID, Niveles: []*contenido.Nivel{n}}
		return s.construirVistaAula(c, r, nil, map[string]bool{}, false, false)
	}

	if v := construirCaso("Web", "programacion", contenido.PorLenguaje{"styles.css": "body{}", "index.html": "<h1></h1>"}, 1); v.Archivo != "index.html" || v.Version != "Web" {
		t.Errorf("prioridad index.html falló: (%q, %q)", v.Archivo, v.Version)
	}
	if v := construirCaso("Contenedores", "programacion", contenido.PorLenguaje{"app.py": "x=1", "Dockerfile": "FROM alpine"}, 1); v.Archivo != "Dockerfile" {
		t.Errorf("prioridad Dockerfile falló: %q", v.Archivo)
	}
	if v := construirCaso("SQL", "programacion", contenido.PorLenguaje{"z.sql": "SELECT 2", "a.sql": "SELECT 1"}, 1); v.Archivo != "a.sql" {
		t.Errorf("orden alfabético de inicial falló: %q", v.Archivo)
	}
	// Nombre de curso vacío y sin inicial: cae en entornoID para Archivo y f.Titulo para Version,
	// y un reto con Paso fuera de rango (0) se omite sin romper los nodos.
	vVacio := construirCaso("", "programacion", nil, 0)
	if vVacio.Archivo != "programacion" || vVacio.Version != s.entornos["programacion"].Titulo || len(vVacio.Pasos[0].Retos) != 0 {
		t.Errorf("respaldo con curso sin nombre ni paso válido inesperado: Archivo=%q Version=%q Pasos=%+v", vVacio.Archivo, vVacio.Version, vVacio.Pasos)
	}
}

func TestEntornosGitYLinux(t *testing.T) {
	casos := []struct {
		slug    string
		flag    string
		reto    string
		entorno string
	}{
		{"git", "entorno-git", "GIT-1.1.1", "git"},
		{"linux", "entorno-linux", "LIN-1.1.1", "linux"},
	}
	for _, tc := range casos {
		apagado := navegadorConFlags(t, "aula")
		apagado.entrarComoAna()
		if res, _ := apagado.get("/aula/" + tc.slug + "/" + tc.reto); res.StatusCode != http.StatusNotFound {
			t.Errorf("con %s apagado esperaba 404 en /aula/%s/%s, obtuve %d", tc.flag, tc.slug, tc.reto, res.StatusCode)
		}

		encendido := navegadorConFlags(t, "aula,"+tc.flag)
		encendido.entrarComoAna()
		res, body := encendido.get("/aula/" + tc.slug + "/" + tc.reto)
		if res.StatusCode != http.StatusOK {
			t.Fatalf("GET /aula/%s/%s = %d", tc.slug, tc.reto, res.StatusCode)
		}
		for _, want := range []string{`data-panel-propio="si"`, `data-entorno="` + tc.entorno + `"`, `/static/entornos/` + tc.entorno + `/entorno.html`} {
			if !strings.Contains(body, want) {
				t.Errorf("/aula/%s/%s falta %q", tc.slug, tc.reto, want)
			}
		}

		res, _ = encendido.get("/static/entornos/" + tc.entorno + "/entorno.html")
		csp := res.Header.Get("Content-Security-Policy")
		if res.StatusCode != http.StatusOK || !strings.Contains(csp, "script-src 'self';") || strings.Contains(csp, "unsafe-eval") || strings.Contains(csp, "blob:") {
			t.Errorf("CSP inesperada para %s: status=%d csp=%q", tc.entorno, res.StatusCode, csp)
		}

		res, body = encendido.get("/aula/" + tc.slug + "/" + tc.reto + "/datos")
		if res.StatusCode != http.StatusOK {
			t.Fatalf("/datos %s/%s = %d", tc.slug, tc.reto, res.StatusCode)
		}
		var d datosReto
		if err := json.Unmarshal([]byte(body), &d); err != nil {
			t.Fatal(err)
		}
		if d.Entorno != tc.entorno {
			t.Errorf("/datos %s/%s entorno=%q, esperaba %q", tc.slug, tc.reto, d.Entorno, tc.entorno)
		}
	}
}

func TestEntornoSeguridad(t *testing.T) {
	apagado := navegadorConFlags(t, "aula")
	apagado.entrarComoAna()
	if res, _ := apagado.get("/aula/seguridad/SEG-5.1.1"); res.StatusCode != http.StatusNotFound {
		t.Errorf("con entorno-seguridad apagado esperaba 404, obtuve %d", res.StatusCode)
	}

	encendido := navegadorConFlags(t, "aula,entorno-seguridad")
	encendido.entrarComoAna()
	res, body := encendido.get("/aula/seguridad/SEG-5.1.1")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /aula/seguridad/SEG-5.1.1 = %d", res.StatusCode)
	}
	for _, want := range []string{`data-panel-propio="si"`, `data-entorno="seguridad"`, `/static/entornos/seguridad/entorno.html`} {
		if !strings.Contains(body, want) {
			t.Errorf("/aula/seguridad/SEG-5.1.1 falta %q", want)
		}
	}

	res, _ = encendido.get("/static/entornos/seguridad/entorno.html")
	csp := res.Header.Get("Content-Security-Policy")
	if res.StatusCode != http.StatusOK || !strings.Contains(csp, "script-src 'self';") || strings.Contains(csp, "unsafe-eval") || strings.Contains(csp, "blob:") {
		t.Errorf("CSP inesperada para seguridad: status=%d csp=%q", res.StatusCode, csp)
	}

	res, body = encendido.get("/aula/seguridad/SEG-5.1.1/datos")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("/datos seguridad/SEG-5.1.1 = %d", res.StatusCode)
	}
	var d datosReto
	if err := json.Unmarshal([]byte(body), &d); err != nil {
		t.Fatal(err)
	}
	if d.Entorno != "seguridad" || len(d.Escenario) == 0 {
		t.Errorf("/datos seguridad inesperado: entorno=%q escenarioLen=%d", d.Entorno, len(d.Escenario))
	}
}

// La parte de varios archivos no existe con su interruptor apagado; encendida, el aula trae una pestaña por archivo.
func TestVariosArchivosSegunInterruptor(t *testing.T) {
	apagado := navegadorConFlags(t, "aula,entorno-programacion")
	apagado.entrarComoAna()
	apagado.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"py"}})
	if _, body := apagado.get("/rutas/programacion"); strings.Contains(body, "LOG-20") || strings.Contains(body, "varios archivos") {
		t.Error("apagado, la ruta no debe nombrar los varios archivos")
	}
	if res, _ := apagado.get("/aula/programacion/LOG-20.1.1"); res.StatusCode != http.StatusNotFound {
		t.Errorf("apagado, el reto debe dar 404, dio %d", res.StatusCode)
	}
	encendido := navegadorConFlags(t, "aula,entorno-programacion,programacion-archivos")
	encendido.entrarComoAna()
	encendido.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"py"}})
	_, body := encendido.get("/aula/programacion/LOG-20.2.3")
	for _, x := range []string{`data-archivo="caja.py"`, `data-archivo="precios.json" data-fijo`, "todos los archivos"} {
		if !strings.Contains(body, x) {
			t.Errorf("al aula le falta %q", x)
		}
	}
	if _, body = encendido.get("/aula/programacion/LOG-1.1.1"); strings.Contains(body, "data-archivo") {
		t.Error("un reto de un solo archivo no lleva pestañas")
	}
	if _, body = encendido.get("/aula/programacion/LOG-20.2.3/datos"); !strings.Contains(body, `"nombre":"caja.py"`) {
		t.Error("/datos debe traer los archivos")
	}
}

// Redis llega con su interruptor apagado: la parte no se ve, no cuenta para el avance y sus retos no se abren.
func TestParteRedisSegunInterruptor(t *testing.T) {
	apagado := navegadorConFlags(t, "aula,entorno-sql,entorno-nosql")
	apagado.entrarComoAna()
	_, body := apagado.get("/rutas/datos")
	if strings.Contains(body, "REDIS-") || strings.Contains(body, "NEO-") || strings.Contains(body, "Redis: datos") {
		t.Error("con entorno-redis apagado, /rutas/datos no debe nombrar la parte de Redis")
	}
	if res, _ := apagado.get("/aula/datos/REDIS-1.1.1"); res.StatusCode != http.StatusNotFound {
		t.Errorf("con entorno-redis apagado, el reto debe dar 404, dio %d", res.StatusCode)
	}
	encendido := navegadorConFlags(t, "aula,entorno-sql,entorno-nosql,entorno-redis")
	encendido.entrarComoAna()
	if _, body = encendido.get("/rutas/datos"); !strings.Contains(body, "Redis: datos rápidos en memoria") {
		t.Error("con entorno-redis encendido, /rutas/datos debe enseñar la parte de Redis")
	}
	if res, b := encendido.get("/aula/datos/REDIS-1.1.1"); res.StatusCode != http.StatusOK || !strings.Contains(b, `data-entorno="redis"`) {
		t.Errorf("con entorno-redis encendido, el reto debe abrirse, dio %d", res.StatusCode)
	}
	if res, _ := encendido.get("/static/entornos/redis/entorno.html"); !strings.Contains(res.Header.Get("Content-Security-Policy"), "connect-src 'none'") {
		t.Error("la consola Redis debe llevar la CSP estricta")
	}
}

// SEG-19 y SEG-20 son de Seguridad, pero se hacen en la terminal Linux y en el editor de Python que ya existen.
// SEO-10 empieza en el taller Web y termina en el editor de Python.
func TestRetosQueUsanElEntornoDeOtraRuta(t *testing.T) {
	b := navegadorConFlags(t, "aula,entorno-seguridad,entorno-linux,entorno-programacion,entorno-web")
	b.entrarComoAna()
	for reto, quiere := range map[string]string{"seguridad/SEG-19.1.1": "linux", "seguridad/SEG-20.1.1": "programacion", "seo/SEO-10.2.3": "web", "seo/SEO-10.3.1": "programacion"} {
		res, body := b.get("/aula/" + reto)
		if res.StatusCode != http.StatusOK {
			t.Fatalf("GET /aula/%s = %d", reto, res.StatusCode)
		}
		if !strings.Contains(body, `data-entorno="`+quiere+`"`) || !strings.Contains(body, "/static/entornos/"+quiere+"/entorno.html") {
			t.Errorf("/aula/%s debería abrir el entorno %s", reto, quiere)
		}
		if quiere == "programacion" && !strings.Contains(body, "Buscar en main.py") {
			t.Errorf("/aula/%s debería llamar main.py al archivo", reto)
		}
		res, body = b.get("/aula/" + reto + "/datos")
		var d datosReto
		if res.StatusCode != http.StatusOK || json.Unmarshal([]byte(body), &d) != nil || d.Entorno != quiere {
			t.Errorf("/datos de %s: status=%d entorno=%q, esperaba %s", reto, res.StatusCode, d.Entorno, quiere)
		}
	}
}

// El aula de QA corre pytest de verdad: no es un simulador, y su página deja usar el trabajador y WebAssembly. Apagada, la
// ruta no existe para los estudiantes, pero quien administra puede probar sus retos.
func TestEntornoQA(t *testing.T) {
	const reto = "/aula/qa/QA-2.1.1"
	apagado := navegadorConFlags(t, "aula")
	apagado.entrarComoAna()
	for _, ruta := range []string{"/aula/qa", reto, reto + "/datos"} {
		if res, _ := apagado.get(ruta); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s con entorno-qa apagado: esperaba 404, obtuve %d", ruta, res.StatusCode)
		}
	}
	if res, _ := apagado.post(reto+"/completado", nil); res.StatusCode != http.StatusNotFound {
		t.Errorf("completar con entorno-qa apagado: esperaba 404, obtuve %d", res.StatusCode)
	}

	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Cuentas: svc, Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	jefa := &navegador{t: t, h: s.Handler(), cookie: cookie}
	jefa.debe(reto, []string{`data-entorno="qa"`, "/static/entornos/qa/entorno.html", "Solo lo ves tú, como administrador.", "<code>entorno-qa</code>"}, []string{"simulador ligero", "Simulador"})
	jefa.debe(reto+"/datos", []string{`"id":"QA-2.1.1"`}, nil)
	if res, _ := jefa.post(reto+"/completado", nil); res.StatusCode != http.StatusOK {
		t.Errorf("la administradora no pudo completar el reto: %d", res.StatusCode)
	}
	jefa.debe("/admin", []string{`href="/aula/qa/QA-1.1.1">Probarlo en un reto`}, nil)

	encendido := navegadorConFlags(t, "aula,entorno-qa")
	encendido.entrarComoAna()
	encendido.debe("/aula/qa/QA-2.1.1", []string{`data-panel-propio="si"`, `data-entorno="qa"`, "/static/entornos/qa/entorno.html", "Python 3.14 · pytest 9.2", "En tu navegador"}, []string{"Simulador", "Solo lo ves tú"})
	res, _ := encendido.get("/static/entornos/qa/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); res.StatusCode != http.StatusOK || !strings.Contains(csp, "worker-src blob:") {
		t.Errorf("entorno de QA: %d, CSP %q", res.StatusCode, csp)
	}
	res, _ = encendido.get("/static/entornos/qa/paquetes-1.0.0/pytest-9.2.0-py3-none-any.whl")
	if c := res.Header.Get("Cache-Control"); res.StatusCode != http.StatusOK || !strings.Contains(c, "immutable") || res.Header.Get("Access-Control-Allow-Origin") != "*" {
		t.Errorf("paquete de pytest: %d, %v", res.StatusCode, res.Header)
	}
}

// El laboratorio de Redes no tiene simulador: enseña la descarga y el error del motor real, sin ofrecer otro. Apagado,
// la ruta no existe para los estudiantes, pero quien administra puede probar sus retos.
func TestEntornoRedes(t *testing.T) {
	const reto = "/aula/redes/RED-5.2.1"
	propio := []string{`data-panel-propio="si"`, `data-entorno="redes-vm"`, "/static/entornos/redes-vm/entorno.html", "En tu navegador", "Preparando Laboratorio de Redes…", `id="error-motor"`, "unos 8 MB la primera vez"}

	apagado := navegadorConFlags(t, "aula")
	apagado.entrarComoAna()
	for _, ruta := range []string{"/aula/redes", reto, reto + "/datos"} {
		if res, _ := apagado.get(ruta); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s con entorno-redes-vm apagado: esperaba 404, obtuve %d", ruta, res.StatusCode)
		}
	}
	if res, _ := apagado.post(reto+"/completado", nil); res.StatusCode != http.StatusNotFound {
		t.Errorf("completar con entorno-redes-vm apagado: esperaba 404, obtuve %d", res.StatusCode)
	}

	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Cuentas: svc, Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	jefa := &navegador{t: t, h: s.Handler(), cookie: cookie}
	jefa.debe(reto, append(propio, "Solo lo ves tú, como administrador.", "<code>entorno-redes-vm</code>"), []string{"simulador ligero", "Simulador"})
	jefa.debe(reto+"/datos", []string{`"id":"RED-5.2.1"`}, nil)
	if res, _ := jefa.post(reto+"/completado", nil); res.StatusCode != http.StatusOK {
		t.Errorf("la administradora no pudo completar el reto: %d", res.StatusCode)
	}
	jefa.debe("/admin", []string{`href="/aula/redes/RED-1.1.1">Probarlo en un reto`}, nil)

	encendido := navegadorConFlags(t, "aula,entorno-redes-vm")
	encendido.entrarComoAna()
	encendido.debe(reto, propio, []string{"Solo lo ves tú", "simulador ligero", "Simulador"})
	encendido.debe("/", []string{"<span>10</span>"}, []string{">010<"})
	res, _ := encendido.get("/static/entornos/redes-vm/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); res.StatusCode != http.StatusOK || !strings.Contains(csp, "wasm-unsafe-eval") {
		t.Errorf("laboratorio de Redes: %d, CSP %q", res.StatusCode, csp)
	}
	res, _ = encendido.get("/static/entornos/redes-vm/imagen-1.0.0/estado.zst")
	if c := res.Header.Get("Cache-Control"); res.StatusCode != http.StatusOK || !strings.Contains(c, "immutable") || res.ContentLength > 10<<20 {
		t.Errorf("imagen de Redes: %d, %d bytes, %v", res.StatusCode, res.ContentLength, res.Header)
	}
}

// El laboratorio de Nube no tiene simulador: enseña la descarga y el error del motor real, sin ofrecer otro. Apagado,
// la ruta no existe para los estudiantes, pero quien administra puede probar sus retos.
func TestEntornoNube(t *testing.T) {
	const reto = "/aula/nube/NUBE-2.3.1"
	propio := []string{`data-panel-propio="si"`, `data-entorno="nube-vm"`, "/static/entornos/nube-vm/entorno.html", "En tu navegador", "Preparando Laboratorio de Nube…", `id="error-motor"`, "unos 11 MB la primera vez"}

	apagado := navegadorConFlags(t, "aula")
	apagado.entrarComoAna()
	for _, ruta := range []string{"/aula/nube", reto, reto + "/datos"} {
		if res, _ := apagado.get(ruta); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s con entorno-nube-vm apagado: esperaba 404, obtuve %d", ruta, res.StatusCode)
		}
	}
	if res, _ := apagado.post(reto+"/completado", nil); res.StatusCode != http.StatusNotFound {
		t.Errorf("completar con entorno-nube-vm apagado: esperaba 404, obtuve %d", res.StatusCode)
	}

	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Cuentas: svc, Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	jefa := &navegador{t: t, h: s.Handler(), cookie: cookie}
	jefa.debe(reto, append(propio, "Solo lo ves tú, como administrador.", "<code>entorno-nube-vm</code>"), []string{"simulador ligero", "Simulador"})
	jefa.debe(reto+"/datos", []string{`"id":"NUBE-2.3.1"`}, nil)
	if res, _ := jefa.post(reto+"/completado", nil); res.StatusCode != http.StatusOK {
		t.Errorf("la administradora no pudo completar el reto: %d", res.StatusCode)
	}
	jefa.debe("/admin", []string{`href="/aula/nube/NUBE-1.1.1">Probarlo en un reto`}, nil)

	encendido := navegadorConFlags(t, "aula,entorno-nube-vm")
	encendido.entrarComoAna()
	encendido.debe(reto, propio, []string{"Solo lo ves tú", "simulador ligero", "Simulador"})
	encendido.debe("/", []string{"<span>11</span>", "<span>12</span>"}, []string{">011<", ">012<"})
	res, _ := encendido.get("/static/entornos/nube-vm/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); res.StatusCode != http.StatusOK || !strings.Contains(csp, "wasm-unsafe-eval") {
		t.Errorf("laboratorio de Nube: %d, CSP %q", res.StatusCode, csp)
	}
	res, _ = encendido.get("/static/entornos/nube-vm/imagen-1.0.0/estado.zst")
	if c := res.Header.Get("Cache-Control"); res.StatusCode != http.StatusOK || !strings.Contains(c, "immutable") || res.ContentLength > 10_000_000 {
		t.Errorf("imagen de Nube: %d, %d bytes, %v", res.StatusCode, res.ContentLength, res.Header)
	}
}

// El laboratorio de IA enseña él mismo la descarga, como QA. Apagado, la ruta no existe para los estudiantes, pero quien
// administra puede probar sus retos.
func TestEntornoIA(t *testing.T) {
	const reto = "/aula/ia/IA-3.2.1"
	propio := []string{`data-panel-propio="si"`, `data-entorno="ia"`, "/static/entornos/ia/entorno.html", "Python 3.14 · modelo simulado", "En tu navegador"}

	apagado := navegadorConFlags(t, "aula")
	apagado.entrarComoAna()
	for _, ruta := range []string{"/aula/ia", reto, reto + "/datos"} {
		if res, _ := apagado.get(ruta); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s con entorno-ia apagado: esperaba 404, obtuve %d", ruta, res.StatusCode)
		}
	}
	if res, _ := apagado.post(reto+"/completado", nil); res.StatusCode != http.StatusNotFound {
		t.Errorf("completar con entorno-ia apagado: esperaba 404, obtuve %d", res.StatusCode)
	}

	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Cuentas: svc, Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	jefa := &navegador{t: t, h: s.Handler(), cookie: cookie}
	jefa.debe(reto, append(propio, "Solo lo ves tú, como administrador.", "<code>entorno-ia</code>"), []string{"simulador ligero"})
	jefa.debe("/admin", []string{`href="/aula/ia/IA-1.1.1">Probarlo en un reto`, "No hay un modelo de lenguaje real"}, nil)

	encendido := navegadorConFlags(t, "aula,entorno-ia")
	encendido.entrarComoAna()
	encendido.debe(reto, propio, []string{"Solo lo ves tú"})
	res, _ := encendido.get("/static/entornos/ia/entorno.html")
	if csp := res.Header.Get("Content-Security-Policy"); res.StatusCode != http.StatusOK || !strings.Contains(csp, "worker-src blob:") || !strings.Contains(csp, "wasm-unsafe-eval") {
		t.Errorf("laboratorio de IA: %d, CSP %q", res.StatusCode, csp)
	}
	for _, f := range []string{"motor.py", "nexus_ia.py"} { // los pide el trabajador, que no tiene origen propio
		if res, _ := encendido.get("/static/entornos/ia/" + f); res.StatusCode != http.StatusOK || res.Header.Get("Access-Control-Allow-Origin") != "*" {
			t.Errorf("%s: %d, %v", f, res.StatusCode, res.Header)
		}
	}
}
