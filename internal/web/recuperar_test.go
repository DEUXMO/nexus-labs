package web

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/correo"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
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
	_, sinCuenta := n.post("/recuperar", url.Values{"correo": {"alguien@correo.com"}})
	if !strings.Contains(conCuenta, "Revisa tu correo") || !strings.Contains(conCuenta, "a•••@correo.com") ||
		strings.ReplaceAll(conCuenta, "ana@correo.com", "X") != strings.ReplaceAll(sinCuenta, "alguien@correo.com", "X") {
		t.Error("la respuesta no debe delatar si el correo tiene cuenta")
	}
	m := esperarCorreo(t, buzon, "ana@correo.com", 1)
	if buzon.Cuantos("alguien@correo.com") != 0 {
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
	res, body = n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"corta"}, "clave-repetida": {"corta"}})
	if res.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(body, "al menos 10 caracteres") || !strings.Contains(body, codigo) {
		t.Errorf("contraseña corta: %d", res.StatusCode)
	}

	// Si no se repite igual (o no se repite), se avisa, no se cambia nada y el enlace sigue sirviendo.
	for _, repetida := range []string{"mi frase nueva y larga.", ""} {
		res, body = n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"mi frase nueva y larga"}, "clave-repetida": {repetida}})
		if res.StatusCode != http.StatusUnprocessableEntity || !strings.Contains(body, "Las dos contraseñas no coinciden") ||
			!strings.Contains(body, codigo) || strings.Contains(body, "mi frase nueva") {
			t.Errorf("contraseñas distintas (%q): %d", repetida, res.StatusCode)
		}
	}

	res, _ = n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"mi frase nueva y larga"}, "clave-repetida": {"mi frase nueva y larga"}})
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
	if res, _ = n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"otra frase más larga"}, "clave-repetida": {"otra frase más larga"}}); res.StatusCode != http.StatusGone {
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

// Con sesión abierta no hace falta recuperar nada; apagado, tampoco se puede enviar el formulario.
func TestRecuperarConSesionYApagado(t *testing.T) {
	n, _ := navegadorConCorreo(t, "recuperar-clave", false)
	n.entrarComoAna()
	if res, _ := n.get("/recuperar"); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/inicio" {
		t.Errorf("con sesión, /recuperar lleva al inicio: %d", res.StatusCode)
	}
	if res, _ := n.get("/pruebas/ultimo-correo?para=alguien@correo.com"); res.StatusCode != http.StatusNotFound {
		t.Errorf("sin correos en el buzón: %d", res.StatusCode)
	}
	apagado, _ := navegadorConCorreo(t, "", false)
	for _, ruta := range []string{"/recuperar", "/nueva-clave"} {
		if res, _ := apagado.post(ruta, url.Values{"correo": {"ana@correo.com"}}); res.StatusCode != http.StatusNotFound {
			t.Errorf("POST %s apagado: %d", ruta, res.StatusCode)
		}
	}
}

// registroSeguro: el correo se envía en otro hilo, así que el registro se lee con candado.
type registroSeguro struct {
	mu sync.Mutex
	b  bytes.Buffer
}

func (r *registroSeguro) Write(p []byte) (int, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.b.Write(p)
}

func (r *registroSeguro) String() string {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.b.String()
}

type enviadorRoto struct{ intentos chan correo.Mensaje }

func (e enviadorRoto) Enviar(_ context.Context, m correo.Mensaje) error {
	e.intentos <- m
	return errors.New("Brevo respondió 401")
}

// Si el correo no se puede enviar, el alumno ve lo mismo y el registro del servidor anota el
// fallo sin el enlace ni la dirección de correo.
func TestRecuperarEnvioFallido(t *testing.T) {
	var registro registroSeguro
	e := enviadorRoto{intentos: make(chan correo.Mensaje, 1)}
	s, err := New(Options{Flags: flags.Parse("recuperar-clave"), Correo: e, SitioURL: "https://nexus.ejemplo",
		Logger: slog.New(slog.NewJSONHandler(&registro, nil))})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	n.post("/salir", nil)
	if res, body := n.post("/recuperar", url.Values{"correo": {"ana@correo.com"}}); res.StatusCode != 200 || !strings.Contains(body, "Revisa tu correo") {
		t.Fatalf("respuesta: %d", res.StatusCode)
	}
	m := <-e.intentos
	codigo := reEnlace.FindString(m.Texto)
	var log string
	for i := 0; i < 200 && !strings.Contains(log, "enviar correo de recuperación"); i++ {
		time.Sleep(10 * time.Millisecond)
		log = registro.String()
	}
	if !strings.Contains(log, "enviar correo de recuperación") || !strings.Contains(log, "401") {
		t.Fatalf("el fallo queda anotado: %s", log)
	}
	if codigo == "" || strings.Contains(log, strings.TrimPrefix(codigo, "https://nexus.ejemplo/nueva-clave?codigo=")) || strings.Contains(log, "ana@correo.com") {
		t.Errorf("el registro no lleva ni el enlace ni el correo: %s", log)
	}
}

// almacenRoto: la base de datos falla en las operaciones de recuperar.
type almacenRoto struct{ *cuentas.Memoria }

var errBase = errors.New("la base no responde")

func (almacenRoto) ContarRecuperaciones(context.Context, string, time.Time) (int, error) {
	return 0, errBase
}
func (almacenRoto) RecuperacionValida(context.Context, []byte, time.Time) (bool, error) {
	return false, errBase
}

// Si la base falla, se responde 500 sin detalles y no se finge que todo fue bien.
func TestRecuperarBaseCaida(t *testing.T) {
	b := &correo.Buzon{}
	s, err := New(Options{Flags: flags.Parse("recuperar-clave"), Correo: b, SitioURL: "https://nexus.ejemplo",
		Cuentas: cuentas.NuevoServicio(almacenRoto{cuentas.NuevaMemoria()})})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	n.post("/salir", nil)
	codigo := "QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVphYmNkZWY"
	casos := []struct {
		nombre string
		hacer  func() *http.Response
	}{
		{"pedir enlace", func() *http.Response {
			r, _ := n.post("/recuperar", url.Values{"correo": {"ana@correo.com"}})
			return r
		}},
		{"abrir enlace", func() *http.Response { r, _ := n.get("/nueva-clave?codigo=" + codigo); return r }},
		{"guardar", func() *http.Response {
			r, _ := n.post("/nueva-clave", url.Values{"codigo": {codigo}, "clave": {"mi frase nueva y larga"}, "clave-repetida": {"mi frase nueva y larga"}})
			return r
		}},
	}
	for _, c := range casos {
		if res := c.hacer(); res.StatusCode != http.StatusInternalServerError {
			t.Errorf("%s con la base caída: %d", c.nombre, res.StatusCode)
		}
	}
	if b.Cuantos("ana@correo.com") != 0 {
		t.Error("sin base no se envía nada")
	}
}
