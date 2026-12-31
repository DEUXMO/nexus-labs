package web

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/google"
)

// conGoogle es un navegador que guarda todas las cookies.
type conGoogle struct {
	t       *testing.T
	s       *Server
	h       http.Handler
	cookies map[string]*http.Cookie
}

func nuevoConGoogle(t *testing.T, o Options) *conGoogle {
	t.Helper()
	if o.Flags == nil {
		o.Flags = flags.Parse("oauth-google")
	}
	if o.Google == nil {
		o.Google = &google.Prueba{}
	}
	o.SitioURL = "https://sitio.ejemplo"
	s, err := New(o)
	if err != nil {
		t.Fatal(err)
	}
	return &conGoogle{t: t, s: s, h: s.Handler(), cookies: map[string]*http.Cookie{}}
}

func (n *conGoogle) pedir(metodo, ruta string, campos url.Values) (*http.Response, string) {
	n.t.Helper()
	req := httptest.NewRequest(metodo, ruta, strings.NewReader(campos.Encode()))
	if metodo == http.MethodPost {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		req.Header.Set("Sec-Fetch-Site", "same-origin")
	}
	for _, c := range n.cookies {
		req.AddCookie(c)
	}
	rec := httptest.NewRecorder()
	n.h.ServeHTTP(rec, req)
	res := rec.Result()
	for _, c := range res.Cookies() {
		if c.MaxAge < 0 {
			delete(n.cookies, c.Name)
		} else {
			n.cookies[c.Name] = c
		}
	}
	return res, rec.Body.String()
}

func (n *conGoogle) va(metodo, ruta string, campos url.Values, destino string) {
	n.t.Helper()
	if res, _ := n.pedir(metodo, ruta, campos); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != destino {
		n.t.Errorf("%s %s: %d %q, se esperaba %q", metodo, ruta, res.StatusCode, res.Header.Get("Location"), destino)
	}
}

// google hace el recorrido entero y devuelve a dónde lleva al volver.
func (n *conGoogle) google(correo string) string {
	n.t.Helper()
	res, _ := n.pedir(http.MethodGet, "/auth/google", nil)
	res, _ = n.pedir(http.MethodGet, res.Header.Get("Location")+"&nombre=Ana+Ruiz&correo="+url.QueryEscape(correo), nil)
	res, _ = n.pedir(http.MethodGet, res.Header.Get("Location"), nil)
	return res.Header.Get("Location")
}

func TestGoogleCrearYDesvincular(t *testing.T) {
	n := nuevoConGoogle(t, Options{})
	_, body := n.pedir(http.MethodGet, "/entrar", nil)
	contiene(t, "entrar", body, true, `href="/auth/google"`, "Continuar con Google", `action="/entrar"`)
	_, body = n.pedir(http.MethodGet, "/crear-cuenta", nil)
	contiene(t, "crear", body, true, "Crear cuenta con Google", `action="/crear-cuenta"`)

	if d := n.google("ana@ejemplo.com"); d != "/inicio?bienvenida=1" {
		t.Fatalf("crear con Google: %q", d)
	}
	if n.cookies["sesion"] == nil || n.cookies["google"] != nil {
		t.Errorf("cookies: %v", n.cookies)
	}
	_, body = n.pedir(http.MethodGet, "/cuenta", nil)
	contiene(t, "cuenta solo con Google", body, true, "Métodos de acceso", "Conectada el", "Crear tu contraseña", "Sin configurar")
	contiene(t, "cuenta solo con Google", body, false, "Contraseña actual", "/cuenta/google/desvincular")
	n.va(http.MethodPost, "/cuenta/google/desvincular", nil, "/cuenta?google=sin-clave")
	_, body = n.pedir(http.MethodGet, "/cuenta?google=sin-clave", nil)
	contiene(t, "aviso", body, true, "Crea primero una contraseña")

	n.va(http.MethodPost, "/cuenta/clave", url.Values{"clave": {"una frase larga"}}, "/cuenta?clave=guardada")
	_, body = n.pedir(http.MethodGet, "/cuenta?google=conectada", nil)
	contiene(t, "con las dos", body, true, "/cuenta/google/desvincular", "Contraseña actual", "ya puedes entrar con Google", "<dialog")
	// Conectar la que ya está conectada no hace nada.
	if d := n.google("ana@ejemplo.com"); d != "/cuenta?google=conectada" {
		t.Errorf("misma cuenta: %q", d)
	}
	n.va(http.MethodPost, "/cuenta/google/desvincular", nil, "/cuenta?google=desvinculada")
	_, body = n.pedir(http.MethodGet, "/cuenta?google=desvinculada", nil)
	contiene(t, "desvinculada", body, true, "Desconectamos tu cuenta", "Conectar Google")

	// Conectar desde la cuenta: solo la del mismo correo, y con la contraseña.
	if d := n.google("otra@ejemplo.com"); d != "/cuenta?google=otro" {
		t.Errorf("otro correo: %q", d)
	}
	if d := n.google("ana@ejemplo.com"); d != rutaVincular {
		t.Fatalf("conectar: %q", d)
	}
	n.va(http.MethodPost, rutaVincular, url.Values{"clave": {"una frase larga"}}, "/cuenta?google=conectada")
	res, _ := n.pedir(http.MethodGet, "/auth/google", nil)
	res, _ = n.pedir(http.MethodGet, res.Header.Get("Location")+"&sujeto=otro&correo=ana@ejemplo.com", nil)
	n.va(http.MethodGet, res.Header.Get("Location"), nil, "/cuenta?google=usada")
}

func TestGoogleVincular(t *testing.T) {
	servicio := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	ahora := time.Now()
	servicio.Ahora = func() time.Time { return ahora }
	if _, _, err := servicio.Registrar(context.Background(), cuentas.Registro{Nombre: "Ana", Correo: "ana@ejemplo.com", Clave: "una frase larga"}); err != nil {
		t.Fatal(err)
	}
	n := nuevoConGoogle(t, Options{Cuentas: servicio})
	if d := n.google("Ana@Ejemplo.com"); d != rutaVincular || n.cookies["sesion"] != nil {
		t.Fatalf("con cuenta anterior no entra sin contraseña: %q", d)
	}
	res, body := n.pedir(http.MethodGet, rutaVincular, nil)
	contiene(t, "vincular", body, true, "Confirma tu contraseña", "Ana@Ejemplo.com")
	if !strings.Contains(res.Header.Get("Cache-Control"), "no-store") {
		t.Error("no se guarda en caché")
	}
	if res, body := n.pedir(http.MethodPost, rutaVincular, url.Values{"clave": {"no es"}}); res.StatusCode != http.StatusUnauthorized || !strings.Contains(body, "Esa no es la contraseña") {
		t.Errorf("contraseña mala: %d", res.StatusCode)
	}
	// La cookie va firmada: si se cambia, no sirve.
	buena := n.cookies["google-vincular"]
	for _, valor := range []string{"", "x", "x.y", "a" + buena.Value, buena.Value[:len(buena.Value)-4] + "AAAA"} {
		mala := *buena
		mala.Value = valor
		n.cookies["google-vincular"] = &mala
		n.va(http.MethodPost, rutaVincular, url.Values{"clave": {"una frase larga"}}, "/entrar?google=error")
	}
	n.cookies["google-vincular"] = buena
	n.va(http.MethodPost, rutaVincular, url.Values{"clave": {"una frase larga"}}, "/inicio")
	if n.cookies["sesion"] == nil || n.cookies["google-vincular"] != nil {
		t.Errorf("cookies: %v", n.cookies)
	}
	n.va(http.MethodPost, "/salir", nil, "/")
	if d := n.google("Ana@Ejemplo.com"); d != "/inicio" {
		t.Errorf("ya vinculada, entra directo: %q", d)
	}

	// Otro intento con la cookie vieja, desde otro navegador: ya está vinculada; y a los 10 minutos caduca.
	m := &conGoogle{t: t, s: n.s, h: n.h, cookies: map[string]*http.Cookie{"google-vincular": buena}}
	m.va(http.MethodPost, rutaVincular, url.Values{"clave": {"una frase larga"}}, "/entrar")
	m.cookies["google-vincular"] = buena
	for i := 1; i <= cuentas.MaxFallos; i++ {
		res, _ = m.pedir(http.MethodPost, rutaVincular, url.Values{"clave": {"no es"}})
	}
	if res.StatusCode != http.StatusTooManyRequests || res.Header.Get("Retry-After") == "" {
		t.Errorf("demasiados intentos: %d", res.StatusCode)
	}
	ahora = ahora.Add(esperaGoogle)
	m.va(http.MethodGet, rutaVincular, nil, "/entrar?google=error")
}

func TestGoogleRespuestasRaras(t *testing.T) {
	n := nuevoConGoogle(t, Options{})
	n.va(http.MethodGet, rutaVuelta+"?state=x&code=y", nil, "/entrar?google=error") // sin haber empezado aquí
	res, _ := n.pedir(http.MethodGet, "/auth/google", nil)
	aGoogle := res.Header.Get("Location")
	n.va(http.MethodGet, rutaVuelta+"?state=otro&code=y", nil, "/entrar?google=error") // de otro intento
	estado, _ := url.Parse(aGoogle)
	n.va(http.MethodGet, rutaVuelta+"?code=y&state="+estado.Query().Get("state"), nil, "/entrar?google=error") // la cookie ya se gastó
	if d := n.google(""); d != "/entrar?google=cancelado" {
		t.Errorf("cancelar: %q", d)
	}
	_, body := n.pedir(http.MethodGet, "/entrar?google=cancelado", nil)
	contiene(t, "cancelado", body, true, "Cancelaste el acceso", "Reintentar con Google", `role="alert"`)
	_, body = n.pedir(http.MethodGet, "/entrar?google=%3Cb%3E", nil)
	contiene(t, "un motivo inventado", body, false, `role="alert"`, "<b>")
	// Un código inventado, con el estado correcto.
	res, _ = n.pedir(http.MethodGet, "/auth/google", nil)
	estado, _ = url.Parse(res.Header.Get("Location"))
	n.va(http.MethodGet, rutaVuelta+"?code=inventado&state="+estado.Query().Get("state"), nil, "/entrar?google=error")
	n.va(http.MethodGet, rutaVincular, nil, "/entrar?google=error")
	n.va(http.MethodPost, "/cuenta/google/desvincular", nil, "/entrar")
	// Desde la cuenta, el aviso sale en la cuenta.
	n.google("ana@ejemplo.com")
	if d := n.google(""); d != "/cuenta?google=cancelado" {
		t.Errorf("cancelar con sesión: %q", d)
	}
	_, body = n.pedir(http.MethodGet, "/cuenta?google=cancelado", nil)
	contiene(t, "cuenta", body, true, "Cancelaste el acceso")
}

type googleSinVerificar struct{ google.Prueba }

func (*googleSinVerificar) Canjear(context.Context, string, google.Peticion, string) (google.Identidad, error) {
	return google.Identidad{}, google.ErrSinVerificar
}

func TestGoogleApagadoYEnProduccion(t *testing.T) {
	apagado := nuevoConGoogle(t, Options{Flags: flags.Parse("aula")})
	produccion := nuevoConGoogle(t, Options{Production: true}) // con el Google de prueba, que ahí no vale
	for nombre, n := range map[string]*conGoogle{"apagado": apagado, "producción sin credenciales": produccion} {
		for _, r := range []string{"/auth/google", rutaVuelta, rutaVincular, google.RutaPrueba} {
			if res, _ := n.pedir(http.MethodGet, r, nil); res.StatusCode != http.StatusNotFound {
				t.Errorf("%s: %s responde %d", nombre, r, res.StatusCode)
			}
		}
		_, body := n.pedir(http.MethodGet, "/entrar", nil)
		contiene(t, nombre, body, false, "Google")
	}
	real := nuevoConGoogle(t, Options{Production: true, Google: google.Cliente{ID: "id-1", Secreto: "s"}})
	res, _ := real.pedir(http.MethodGet, "/auth/google", nil)
	if d := res.Header.Get("Location"); !strings.HasPrefix(d, "https://accounts.google.com/") || !strings.Contains(d, url.QueryEscape("https://sitio.ejemplo/auth/google/callback")) {
		t.Errorf("dirección real: %q", d)
	}
	if c := real.cookies["__Host-google"]; c == nil || !c.Secure || !c.HttpOnly || c.SameSite != http.SameSiteLaxMode {
		t.Errorf("cookie en producción: %+v", c)
	}
	if res, _ := real.pedir(http.MethodGet, google.RutaPrueba, nil); res.StatusCode != http.StatusNotFound {
		t.Error("el Google de prueba no existe en producción")
	}
	sin := nuevoConGoogle(t, Options{Google: &googleSinVerificar{}})
	res, _ = sin.pedir(http.MethodGet, "/auth/google", nil)
	u, _ := url.Parse(res.Header.Get("Location"))
	sin.va(http.MethodGet, rutaVuelta+"?code=c&state="+u.Query().Get("state"), nil, "/entrar?google=correo")
}

type cuentasSinGoogle struct {
	*cuentas.Memoria
}

var errGoogleCaido = errors.New("la base no responde")

func (cuentasSinGoogle) UsuarioPorGoogle(context.Context, string) (cuentas.Usuario, error) {
	return cuentas.Usuario{}, errGoogleCaido
}
func (cuentasSinGoogle) GoogleDe(context.Context, string) (*cuentas.CuentaGoogle, error) {
	return nil, errGoogleCaido
}
func (cuentasSinGoogle) VincularGoogle(context.Context, string, cuentas.CuentaGoogle) error {
	return errGoogleCaido
}
func (cuentasSinGoogle) DesvincularGoogle(context.Context, string) error { return errGoogleCaido }
func (cuentasSinGoogle) ResumenGoogle(context.Context, int) (cuentas.ResumenGoogle, error) {
	return cuentas.ResumenGoogle{}, errGoogleCaido
}

func TestGoogleConLaBaseCaida(t *testing.T) {
	servicio := cuentas.NuevoServicio(cuentasSinGoogle{cuentas.NuevaMemoria()})
	n := nuevoConGoogle(t, Options{Cuentas: servicio})
	vuelta := func() string { // hasta la vuelta, sin seguirla
		res, _ := n.pedir(http.MethodGet, "/auth/google", nil)
		res, _ = n.pedir(http.MethodGet, res.Header.Get("Location")+"&correo=ana@ejemplo.com", nil)
		return res.Header.Get("Location")
	}
	falla := func(metodo, ruta string, campos url.Values) {
		t.Helper()
		if res, _ := n.pedir(metodo, ruta, campos); res.StatusCode != http.StatusInternalServerError {
			t.Errorf("%s: %d", ruta, res.StatusCode)
		}
	}
	falla(http.MethodGet, vuelta(), nil)
	n.pedir(http.MethodPost, "/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"ana@ejemplo.com"}, "clave": {"una frase larga"}})
	falla(http.MethodGet, vuelta(), nil)
	falla(http.MethodGet, "/cuenta", nil)
	falla(http.MethodPost, "/cuenta/google/desvincular", nil)
	n.s.ponerCookie(httptest.NewRecorder(), cookieVincular, "x")
	n.cookies["google-vincular"] = &http.Cookie{Name: "google-vincular", Value: n.s.firmarIdentidad(google.Identidad{Sujeto: "g", Correo: "ana@ejemplo.com"}, time.Now().Add(time.Minute))}
	falla(http.MethodPost, rutaVincular, url.Values{"clave": {"una frase larga"}})
	if n.s.googleAdmin(httptest.NewRequest(http.MethodGet, "/admin", nil)) != nil {
		t.Error("el panel sigue sin ese bloque")
	}
}

func TestGoogleEnElPanel(t *testing.T) {
	n := nuevoConGoogle(t, Options{})
	n.google("ana@ejemplo.com")
	v := n.s.googleAdmin(httptest.NewRequest(http.MethodGet, "/admin", nil))
	if v == nil || v.Con != 1 || v.Sin != 0 || !v.Encendido || !v.Configurado || len(v.Recientes) != 1 || v.Retorno != "https://sitio.ejemplo"+rutaVuelta {
		t.Errorf("panel: %+v", v)
	}
	apagado := nuevoConGoogle(t, Options{Flags: flags.Parse("aula")})
	if apagado.s.googleAdmin(httptest.NewRequest(http.MethodGet, "/admin", nil)) != nil {
		t.Error("apagado y sin cuentas no sale")
	}
}
