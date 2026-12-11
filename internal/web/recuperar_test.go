package web

import (
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/correo"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

func navegadorConCorreo(t *testing.T, f string, produccion bool) (*navegador, *correo.Buzon) {
	t.Helper()
	b := &correo.Buzon{}
	s, err := New(Options{Flags: flags.Parse(f), Correo: b, Buzon: b, SitioURL: "https://nexus.ejemplo", Production: produccion})
	if err != nil {
		t.Fatal(err)
	}
	return &navegador{t: t, h: s.Handler()}, b
}

// El correo se envía en segundo plano: se espera a que llegue al buzón.
func esperarCorreo(t *testing.T, b *correo.Buzon, para string, cuantos int) correo.Mensaje {
	t.Helper()
	for i := 0; i < 200; i++ {
		if b.Cuantos(para) >= cuantos {
			m, _ := b.Ultimo(para)
			return m
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("no llegó el correo %d a %s", cuantos, para)
	return correo.Mensaje{}
}

var reEnlace = regexp.MustCompile(`https://nexus\.ejemplo/nueva-clave\?codigo=[A-Za-z0-9_-]+`)

func TestRecuperarClaveRecorrido(t *testing.T) {
	n, buzon := navegadorConCorreo(t, "recuperar-clave", false)
	n.entrarComoAna()
	n.post("/salir", nil)

	_, body := n.get("/entrar")
	if !strings.Contains(body, `<a href="/recuperar">¿Olvidaste tu contraseña?</a>`) {
		t.Fatal("Entrar muestra «¿Olvidaste tu contraseña?»")
	}

	// Correo mal escrito: se avisa en el campo.
	res, body := n.post("/recuperar", url.Values{"correo": {"ana@correo"}})
	if res.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(body, `aria-invalid="true"`) {
		t.Errorf("correo mal escrito: %d", res.StatusCode)
	}

	// Con cuenta y sin cuenta, la respuesta es idéntica (salvo el correo escrito).
	_, conCuenta := n.post("/recuperar", url.Values{"correo": {" ANA@correo.com "}})
	_, sinCuenta := n.post("/recuperar", url.Values{"correo": {"nadie@correo.com"}})
	if !strings.Contains(conCuenta, "Revisa tu correo") ||
		strings.ReplaceAll(conCuenta, "ana@correo.com", "X") != strings.ReplaceAll(sinCuenta, "nadie@correo.com", "X") {
		t.Error("la respuesta no debe delatar si el correo tiene cuenta")
	}
	m := esperarCorreo(t, buzon, "ana@correo.com", 1)
	if buzon.Cuantos("nadie@correo.com") != 0 {
		t.Error("a un correo sin cuenta no se envía nada")
	}
	enlace := reEnlace.FindString(m.Texto)
	if enlace == "" || !strings.Contains(m.Texto, "Hola, Ana:") || !strings.Contains(m.HTML, enlace) {
		t.Fatalf("el correo lleva el enlace con SITIO_URL (no con el Host de la petición):\n%s", m.Texto)
	}
	ruta := strings.TrimPrefix(enlace, "https://nexus.ejemplo")

	// Abrir el enlace muestra el formulario, sin caché ni envío de la dirección a otras webs.
	res, body = n.get(ruta)
	if res.StatusCode != 200 || !strings.Contains(body, "Crea tu contraseña nueva") ||
		res.Header.Get("Referrer-Policy") != "no-referrer" || res.Header.Get("Cache-Control") != "no-store" {
		t.Fatalf("formulario de contraseña nueva: %d %v", res.StatusCode, res.Header)
	}
	codigo := strings.TrimPrefix(ruta, "/nueva-clave?codigo=")

	// Contraseña corta: se avisa y el enlace sigue sirviendo.
	res, body = n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"corta"}})
	if res.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(body, "al menos 10 caracteres") || !strings.Contains(body, codigo) {
		t.Errorf("contraseña corta: %d", res.StatusCode)
	}

	res, _ = n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"mi frase nueva y larga"}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/inicio?clave=nueva" {
		t.Fatalf("guardar: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	_, body = n.get("/inicio?clave=nueva")
	if !strings.Contains(body, "Guardamos tu contraseña nueva.") {
		t.Error("el inicio confirma la contraseña nueva")
	}

	// El enlace ya no sirve.
	res, body = n.get(ruta)
	if res.StatusCode != http.StatusGone || !strings.Contains(body, "Este enlace ya no sirve") {
		t.Errorf("enlace usado: %d", res.StatusCode)
	}
	if res, _ = n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"otra frase más larga"}}); res.StatusCode != http.StatusGone {
		t.Errorf("enlace usado, al guardar: %d", res.StatusCode)
	}
	if res, _ = n.get("/nueva-clave?codigo=inventado"); res.StatusCode != http.StatusGone {
		t.Errorf("código inventado: %d", res.StatusCode)
	}

	// Con la contraseña nueva se entra; con la vieja, no.
	n.post("/salir", nil)
	if res, _ = n.post("/entrar", url.Values{"correo": {"ana@correo.com"}, "clave": {"una frase larga"}}); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("la contraseña vieja no entra: %d", res.StatusCode)
	}
	if res, _ = n.post("/entrar", url.Values{"correo": {"ana@correo.com"}, "clave": {"mi frase nueva y larga"}}); res.StatusCode != http.StatusSeeOther {
		t.Errorf("la nueva entra: %d", res.StatusCode)
	}
}

// Sin el interruptor, o sin forma de enviar correos, no existe nada de esto.
func TestRecuperarClaveApagado(t *testing.T) {
	apagado, _ := navegadorConCorreo(t, "", false)
	sinCorreo := navegadorConFlags(t, "recuperar-clave")
	for _, n := range []*navegador{apagado, sinCorreo} {
		_, body := n.get("/entrar")
		if strings.Contains(body, "¿Olvidaste tu contraseña?") {
			t.Error("Entrar no ofrece recuperar si no está disponible")
		}
		for _, ruta := range []string{"/recuperar", "/nueva-clave?codigo=x"} {
			if res, _ := n.get(ruta); res.StatusCode != http.StatusNotFound {
				t.Errorf("%s apagado: %d", ruta, res.StatusCode)
			}
		}
	}
}

// El buzón de prueba solo se puede leer fuera de producción.
func TestBuzonDePruebaSoloEnLocal(t *testing.T) {
	local, _ := navegadorConCorreo(t, "recuperar-clave", false)
	local.post("/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"ana@correo.com"}, "clave": {"una frase larga"}})
	local.post("/salir", nil)
	local.post("/recuperar", url.Values{"correo": {"ana@correo.com"}})
	var body string
	for i := 0; i < 200 && !strings.Contains(body, "nueva-clave"); i++ {
		time.Sleep(10 * time.Millisecond)
		_, body = local.get("/pruebas/ultimo-correo?para=ana@correo.com")
	}
	if !strings.Contains(body, "/nueva-clave?codigo=") {
		t.Error("en local, la prueba de pantalla lee el último correo")
	}
	prod, _ := navegadorConCorreo(t, "recuperar-clave", true)
	if res, _ := prod.get("/pruebas/ultimo-correo?para=ana@correo.com"); res.StatusCode != http.StatusNotFound {
		t.Errorf("en producción el buzón de prueba no existe: %d", res.StatusCode)
	}
}
