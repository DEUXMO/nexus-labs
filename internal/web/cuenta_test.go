package web

import (
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

// «Mi cuenta»: se llega con sesión, muestra los datos y el lenguaje, y deja cambiar la contraseña.
func TestMiCuenta(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	if res, _ := n.get("/cuenta"); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/entrar" {
		t.Fatalf("sin sesión, Mi cuenta manda a Entrar: %d", res.StatusCode)
	}
	if res, _ := n.post("/cuenta/clave", url.Values{}); res.Header.Get("Location") != "/entrar" {
		t.Fatalf("sin sesión, cambiar la contraseña manda a Entrar: %d", res.StatusCode)
	}
	n.entrarComoAna()

	res, body := n.get("/cuenta")
	if res.StatusCode != http.StatusOK || res.Header.Get("Cache-Control") != "private, no-store" {
		t.Fatalf("Mi cuenta: %d %q", res.StatusCode, res.Header.Get("Cache-Control"))
	}
	for _, want := range []string{"<h1>Mi cuenta</h1>", "ana@correo.com", "Aún no has escogido", `action="/cuenta/clave"`,
		"Contraseña actual", "Contraseña nueva", `action="/salir"`, `href="/cuenta" aria-current="page"`} {
		if !strings.Contains(body, want) {
			t.Errorf("a Mi cuenta le falta %q", want)
		}
	}

	n.escoger("py")
	_, body = n.get("/cuenta")
	if !strings.Contains(body, "Aprendes con <strong>Python</strong>") || !strings.Contains(body, `value="js">Cambiar a JavaScript</button>`) {
		t.Error("Mi cuenta muestra el lenguaje escogido y que aún se puede cambiar")
	}
	n.post("/aula/programacion/LOG-1.1.1/completado", url.Values{"codigo": {"print(1)"}})
	_, body = n.get("/cuenta")
	if !strings.Contains(body, "ya elegiste al hacer tu primer reto") || strings.Contains(body, `value="js"`) || !strings.Contains(body, `value="cob"`) {
		t.Error("con retos hechos, Mi cuenta ya no ofrece JavaScript, pero sí los lenguajes con niveles propios")
	}

	// Otro dispositivo con la misma cuenta.
	otro := &navegador{t: t, h: n.h}
	if res, _ := otro.post("/entrar", url.Values{"correo": {"ana@correo.com"}, "clave": {"una frase larga"}}); otro.cookie == nil {
		t.Fatalf("el otro dispositivo no pudo entrar: %d", res.StatusCode)
	}

	res, body = n.post("/cuenta/clave", url.Values{"clave-actual": {"una frase larga"}, "clave": {"corta"}})
	if res.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(body, "Revisa la contraseña nueva.") {
		t.Errorf("contraseña nueva corta: %d", res.StatusCode)
	}
	res, body = n.post("/cuenta/clave", url.Values{"clave-actual": {"no es esta"}, "clave": {"otra frase muy larga"}})
	if res.StatusCode != http.StatusUnauthorized || !strings.Contains(body, "No coincide con tu contraseña actual.") {
		t.Errorf("contraseña actual equivocada: %d", res.StatusCode)
	}

	res, _ = n.post("/cuenta/clave", url.Values{"clave-actual": {"una frase larga"}, "clave": {"otra frase muy larga"}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/cuenta?clave=guardada" {
		t.Fatalf("cambio correcto: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	if _, body = n.get("/cuenta?clave=guardada"); !strings.Contains(body, "Guardamos tu contraseña nueva.") {
		t.Error("tras guardar, Mi cuenta lo confirma")
	}
	if res, _ := otro.get("/inicio"); res.StatusCode != http.StatusSeeOther {
		t.Error("al cambiar la contraseña, la sesión del otro dispositivo se cierra")
	}
	if res, _ := n.get("/inicio"); res.StatusCode != http.StatusOK {
		t.Error("la sesión de este dispositivo sigue abierta")
	}
	tercero := &navegador{t: t, h: n.h}
	tercero.post("/entrar", url.Values{"correo": {"ana@correo.com"}, "clave": {"otra frase muy larga"}})
	if tercero.cookie == nil {
		t.Error("se entra con la contraseña nueva")
	}

	// Muchos intentos con la contraseña actual equivocada: freno.
	var ultimo int
	for i := 0; i < cuentas.MaxFallos; i++ {
		res, _ = n.post("/cuenta/clave", url.Values{"clave-actual": {"mal"}, "clave": {"otra frase muy larga"}})
		ultimo = res.StatusCode
	}
	if ultimo != http.StatusTooManyRequests || res.Header.Get("Retry-After") == "" {
		t.Errorf("tras %d fallos se frena: %d", cuentas.MaxFallos, ultimo)
	}
}

// El nombre se cambia desde Mi cuenta: se limpia, se valida y lo ven todas las pantallas.
func TestCambiarNombre(t *testing.T) {
	n := navegadorConFlags(t, "")
	if res, _ := n.post("/cuenta/nombre", url.Values{"nombre": {"Eva"}}); res.Header.Get("Location") != "/entrar" {
		t.Error("sin sesión, cambiar el nombre manda a Entrar")
	}
	n.entrarComoAna()
	for _, malo := range []string{"   ", strings.Repeat("a", 61)} {
		res, body := n.post("/cuenta/nombre", url.Values{"nombre": {malo}})
		if res.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(body, `id="nombre-error"`) || !strings.Contains(body, `class="cuenta-nombre" open`) {
			t.Errorf("nombre %q: %d", malo, res.StatusCode)
		}
	}
	res, _ := n.post("/cuenta/nombre", url.Values{"nombre": {"  Ana   <b>Prueba</b> "}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/cuenta?nombre=guardado" {
		t.Fatalf("cambiar el nombre: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	if _, body := n.get("/cuenta?nombre=guardado"); !strings.Contains(body, "Guardamos tu nombre.") || !strings.Contains(body, "<dd>Ana &lt;b&gt;Prueba&lt;/b&gt;</dd>") {
		t.Error("Mi cuenta confirma el nombre nuevo y lo muestra como texto")
	}
	if _, body := n.get("/inicio"); !strings.Contains(body, "Hola, Ana &lt;b&gt;Prueba") {
		t.Error("el inicio saluda con el nombre nuevo")
	}
}

// Con el aula apagada, Mi cuenta no habla de lenguajes.
func TestMiCuentaSinAula(t *testing.T) {
	n := navegadorConFlags(t, "")
	n.entrarComoAna()
	res, body := n.get("/cuenta")
	if res.StatusCode != http.StatusOK || strings.Contains(body, "Tu lenguaje") {
		t.Errorf("sin aula, Mi cuenta no muestra el bloque de lenguaje: %d", res.StatusCode)
	}
}

// Si los únicos cursos abiertos no requieren lenguaje, Mi cuenta tampoco muestra el bloque.
func TestMiCuentaSinCursoConLenguaje(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	delete(s.cursos, "programacion")
	s.cursos["docker"] = cursoDockerSintetico(t)

	if c := s.cursoConLenguaje(); c != nil {
		t.Errorf("no debía encontrar curso con lenguaje, encontró %v", c.Slug)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	res, body := n.get("/cuenta")
	if res.StatusCode != http.StatusOK || strings.Contains(body, "Tu lenguaje") {
		t.Errorf("sin curso multi-lenguaje, Mi cuenta no debe mostrar Tu lenguaje: %d", res.StatusCode)
	}
}
