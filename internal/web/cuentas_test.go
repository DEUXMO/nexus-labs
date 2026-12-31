package web

import (
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

// navegador guarda la cookie de sesión entre peticiones, como haría un alumno.
type navegador struct {
	t      *testing.T
	h      http.Handler
	cookie *http.Cookie
	prueba string            // cookie del modo prueba, sin cuenta
	otras  map[string]string // las demás (por ejemplo, el motor que prefiere)
}

func (n *navegador) hacer(req *http.Request) (*http.Response, string) {
	n.t.Helper()
	if n.cookie != nil {
		req.AddCookie(n.cookie)
	}
	if n.prueba != "" {
		req.AddCookie(&http.Cookie{Name: "prueba", Value: n.prueba})
	}
	for nombre, valor := range n.otras {
		req.AddCookie(&http.Cookie{Name: nombre, Value: valor})
	}
	rec := httptest.NewRecorder()
	n.h.ServeHTTP(rec, req)
	res := rec.Result()
	for _, c := range res.Cookies() {
		if c.Name != "prueba" && c.Name != "sesion" {
			if n.otras == nil {
				n.otras = map[string]string{}
			}
			if n.otras[c.Name] = c.Value; c.MaxAge < 0 {
				delete(n.otras, c.Name)
			}
		}
		if c.Name == "prueba" {
			n.prueba = c.Value
		}
		if c.Name == "sesion" {
			if c.MaxAge < 0 {
				n.cookie = nil
			} else {
				c2 := *c
				n.cookie = &c2
			}
		}
	}
	b, _ := io.ReadAll(res.Body)
	return res, string(b)
}

func (n *navegador) get(path string) (*http.Response, string) {
	return n.hacer(httptest.NewRequest(http.MethodGet, path, nil))
}

func (n *navegador) post(path string, campos url.Values) (*http.Response, string) {
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(campos.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Sec-Fetch-Site", "same-origin")
	return n.hacer(req)
}

func nuevoNavegador(t *testing.T) *navegador {
	return &navegador{t: t, h: newTestServer(t, nil)}
}

func TestRecorridoCuenta(t *testing.T) {
	n := nuevoNavegador(t)

	// Sin sesión, /inicio manda a Entrar.
	res, _ := n.get("/inicio")
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/entrar" {
		t.Fatalf("/inicio sin sesión: %d %s", res.StatusCode, res.Header.Get("Location"))
	}

	res, body := n.get("/crear-cuenta")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, "Crea tu cuenta") {
		t.Fatalf("crear cuenta: %d", res.StatusCode)
	}
	if strings.Count(body, "boton-principal") != 1 {
		t.Error("Crear cuenta debe tener un solo botón principal")
	}
	if strings.Contains(body, "aria-invalid") || strings.Contains(body, `role="alert"`) {
		t.Error("el formulario vacío no debe mostrar errores antes de enviarlo")
	}
	if _, body := n.get("/entrar"); strings.Contains(body, "aria-invalid") {
		t.Error("Entrar vacío no debe mostrar errores")
	}

	// Formulario con errores: se conservan nombre y correo, nunca la contraseña.
	res, body = n.post("/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"ana@correo"}, "clave": {"corta-123"}})
	if res.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("formulario malo: %d", res.StatusCode)
	}
	for _, want := range []string{`value="Ana"`, `value="ana@correo"`, "Escribe un correo válido", "al menos 10 caracteres", `role="alert"`, `aria-invalid="true"`} {
		if !strings.Contains(body, want) {
			t.Errorf("al fallar falta %q", want)
		}
	}
	if strings.Contains(body, "corta-123") {
		t.Error("la contraseña nunca se devuelve en la página")
	}

	// Alta correcta: cookie segura y paso a /inicio con bienvenida.
	res, _ = n.post("/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"Ana@Correo.com"}, "clave": {"una frase larga"}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/inicio?bienvenida=1" {
		t.Fatalf("alta: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	if n.cookie == nil || !n.cookie.HttpOnly || n.cookie.SameSite != http.SameSiteLaxMode {
		t.Fatalf("la cookie de sesión debe ser HttpOnly y SameSite=Lax: %+v", n.cookie)
	}

	res, body = n.get("/inicio?bienvenida=1")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("inicio: %d", res.StatusCode)
	}
	for _, want := range []string{"Hola, Ana. Tu cuenta está lista.", "Empieza con tu primer programa", "0 días", "Salida y variables", "Empieza aquí", "19 niveles", `href="/cuenta"`} {
		if !strings.Contains(body, want) {
			t.Errorf("al inicio le falta %q", want)
		}
	}
	if !strings.Contains(res.Header.Get("Cache-Control"), "no-store") {
		t.Error("una página personal no debe guardarse en caché")
	}
	if strings.Count(body, "boton-principal") != 1 {
		t.Error("el inicio debe tener un solo botón principal")
	}

	// Con sesión, Entrar y Crear cuenta llevan al inicio.
	if res, _ := n.get("/entrar"); res.Header.Get("Location") != "/inicio" {
		t.Error("con sesión, /entrar debe llevar a /inicio")
	}

	// Mismo correo otra vez: aviso claro.
	n2 := &navegador{t: t, h: n.h}
	res, body = n2.post("/crear-cuenta", url.Values{"nombre": {"Otra"}, "correo": {"ana@correo.com"}, "clave": {"una frase larga"}})
	if res.StatusCode != http.StatusConflict || !strings.Contains(body, "Ya hay una cuenta con este correo") {
		t.Errorf("correo repetido: %d", res.StatusCode)
	}

	// Salir cierra la sesión.
	res, _ = n.post("/salir", nil)
	if res.StatusCode != http.StatusSeeOther || n.cookie != nil {
		t.Fatalf("salir: %d cookie=%v", res.StatusCode, n.cookie)
	}
	if res, _ := n.get("/inicio"); res.StatusCode != http.StatusSeeOther {
		t.Error("después de salir, /inicio no debe abrirse")
	}

	// Entrar mal 4 veces da 401; la 5.ª bloquea con 429 y botón desactivado.
	for i := 1; i <= 4; i++ {
		res, body = n.post("/entrar", url.Values{"correo": {"ana@correo.com"}, "clave": {"mala mala mala"}})
		if res.StatusCode != http.StatusUnauthorized || !strings.Contains(body, "no coinciden") {
			t.Fatalf("intento %d: %d", i, res.StatusCode)
		}
	}
	res, body = n.post("/entrar", url.Values{"correo": {"ana@correo.com"}, "clave": {"mala mala mala"}})
	if res.StatusCode != http.StatusTooManyRequests || !strings.Contains(body, "espera 15 minutos") || !strings.Contains(body, `type="submit" disabled`) {
		t.Fatalf("bloqueo: %d", res.StatusCode)
	}
	if res.Header.Get("Retry-After") == "" {
		t.Error("el bloqueo debe indicar Retry-After")
	}

	// Otro correo no queda bloqueado por los fallos de Ana.
	n3 := &navegador{t: t, h: n.h}
	n3.post("/crear-cuenta", url.Values{"nombre": {"Luis"}, "correo": {"luis@correo.com"}, "clave": {"otra frase larga"}})
	n3.post("/salir", nil)
	res, _ = n3.post("/entrar", url.Values{"correo": {"luis@correo.com"}, "clave": {"otra frase larga"}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/inicio" {
		t.Errorf("entrar con datos buenos: %d", res.StatusCode)
	}
}

func TestFormularioDesdeOtraWebSeRechaza(t *testing.T) {
	h := newTestServer(t, nil)
	req := httptest.NewRequest(http.MethodPost, "/crear-cuenta", strings.NewReader("nombre=X&correo=x%40x.co&clave=una+frase+larga"))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Sec-Fetch-Site", "cross-site")
	req.Header.Set("Origin", "https://atacante.example")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("un formulario enviado desde otra web debe dar 403, dio %d", rec.Code)
	}
}

func TestFormularioGigante(t *testing.T) {
	n := nuevoNavegador(t)
	res, _ := n.post("/entrar", url.Values{"correo": {"a@b.co"}, "clave": {strings.Repeat("x", 20<<10)}})
	if res.StatusCode != http.StatusRequestEntityTooLarge {
		t.Errorf("un formulario de más de 16 KB debe rechazarse, dio %d", res.StatusCode)
	}
}

func TestCookieSeguraEnProduccion(t *testing.T) {
	s, err := New(Options{Production: true})
	if err != nil {
		t.Fatal(err)
	}
	rec := httptest.NewRecorder()
	s.ponerSesion(rec, "x")
	c := rec.Result().Cookies()[0]
	if c.Name != "__Host-sesion" || !c.Secure || !c.HttpOnly || c.Path != "/" || c.Domain != "" {
		t.Errorf("en producción la cookie debe ser __Host-, Secure y HttpOnly: %+v", c)
	}
}
