package web

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/flags"
)

func navegadorConFlags(t *testing.T, f string) *navegador {
	t.Helper()
	s, err := New(Options{Flags: flags.Parse(f)})
	if err != nil {
		t.Fatal(err)
	}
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
		"Tu primer programa", "Paso 1 de 4 · Reto 1 de 3", "Nivel 1 · Salida y variables",
		`sandbox="allow-scripts"`, "Tu tarea", "Ver una pista", "Terminal", "Aprende",
		`<code>print</code>`, `data-lenguaje-activo="py"`, "NEXUS Code", "Nivel 1 · Reto 1 de 12",
		`<span class="ide-pestana">main.py</span>`, "Python 3 · UTF-8", `id="ver-explicacion"`,
		"Mostrar mensajes y guardar datos",
		`<details class="tarea-plegable">`, `<span class="tarea-inicio">Haz que el programa muestre`, `class="ide-boton tarea-reiniciar" data-reiniciar`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("a la pantalla del reto le falta %q", want)
		}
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
	if d.Inicial["py"] == "" || d.Inicial["js"] == "" || len(d.Comprobar) == 0 {
		t.Errorf("faltan código inicial o comprobación: %+v", d)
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
	if !strings.Contains(body, "Este entorno está en mantenimiento") || strings.Contains(body, "<iframe") {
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
	if res, _ := n.get("/aula/programacion/LOG-1.1.1/datos"); res.StatusCode != http.StatusNotFound {
		t.Error("sin sesión no hay datos del reto")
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
