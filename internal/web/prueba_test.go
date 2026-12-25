package web

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

const flagsPrueba = "aula,entorno-programacion,prueba-sin-cuenta"

func (n *navegador) debeIr(res *http.Response, destino string) {
	n.t.Helper()
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != destino {
		n.t.Fatalf("esperaba ir a %s, fue %d a %q", destino, res.StatusCode, res.Header.Get("Location"))
	}
}

func (n *navegador) superar(reto string) {
	n.t.Helper()
	if res, body := n.post("/aula/programacion/"+reto+"/completado", nil); res.StatusCode != http.StatusOK {
		n.t.Fatalf("completar %s: %d %s", reto, res.StatusCode, body)
	}
}

// Con el interruptor apagado nada cambia: ni la portada ni el aula ni la cookie.
func TestPruebaApagada(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	n.prueba = "py.fff"
	for _, ruta := range []string{"/aula/programacion", "/aula/programacion/LOG-1.1.1"} {
		res, _ := n.get(ruta)
		n.debeIr(res, "/entrar")
	}
	if res, _ := n.get("/aula/programacion/LOG-1.1.1/datos"); res.StatusCode != http.StatusUnauthorized {
		t.Fatalf("datos sin cuenta: %d", res.StatusCode)
	}
	if res, _ := n.post("/aula/programacion/LOG-1.1.1/completado", nil); res.StatusCode != http.StatusUnauthorized {
		t.Fatalf("completado sin cuenta: %d", res.StatusCode)
	}
	res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"py"}})
	n.debeIr(res, "/entrar")
	for _, ruta := range []string{"/", "/entrar", "/crear-cuenta", "/rutas/programacion?probar=1"} {
		if _, body := n.get(ruta); strings.Contains(body, "Probar el primer reto") || strings.Contains(body, "prueba</a>") || strings.Contains(body, "modo prueba") {
			t.Errorf("%s ofrece la prueba con el interruptor apagado", ruta)
		}
	}
	n.entrarComoAna()
	if _, body := n.get("/inicio"); !strings.Contains(body, "Empieza con tu primer programa") {
		t.Error("con el interruptor apagado la cookie no debe dar retos")
	}
}

func TestPruebaSinCuentaRecorrido(t *testing.T) {
	n := navegadorConFlags(t, flagsPrueba)
	res, body := n.get("/")
	if !strings.Contains(body, `href="/aula/programacion">Probar el primer reto`) || !strings.Contains(body, "Haces los 12 retos del nivel 1 de Programación.") {
		t.Error("la portada no ofrece la prueba")
	}
	if cc := res.Header.Get("Cache-Control"); cc != "private, no-store" {
		t.Errorf("la portada depende de la cookie: Cache-Control %q", cc)
	}
	res, _ = n.get("/aula/programacion")
	n.debeIr(res, "/rutas/programacion?probar=1")
	res, _ = n.get("/aula/programacion/LOG-1.1.2")
	n.debeIr(res, "/rutas/programacion?probar=1")
	if _, body = n.get("/rutas/programacion?probar=1"); !strings.Contains(body, "¿Con qué lenguaje quieres aprender?") || !strings.Contains(body, "No necesitas cuenta para el nivel 1.") {
		t.Error("no pide el lenguaje")
	}
	if res, _ = n.post("/aula/programacion/LOG-1.1.1/completado", nil); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("sin lenguaje no hay prueba que guardar: %d", res.StatusCode)
	}

	res, _ = n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"py"}})
	n.debeIr(res, "/aula/programacion")
	res, _ = n.get("/aula/programacion")
	n.debeIr(res, "/aula/programacion/LOG-1.1.1")
	res, body = n.get("/aula/programacion/LOG-1.1.1")
	for _, want := range []string{"Modo prueba", "Estás probando sin cuenta.", "Guardar mi avance", `data-prueba="si"`, "main.py", "Guía rápida de Python", `data-panel="variables"`, `id="divisor"`} {
		if !strings.Contains(body, want) {
			t.Errorf("al aula en modo prueba le falta %q", want)
		}
	}
	if strings.Contains(body, "de racha") || res.Header.Get("Cache-Control") != "private, no-store" {
		t.Error("el modo prueba no muestra racha y no se guarda en cachés")
	}
	if res, body = n.get("/aula/programacion/LOG-1.1.1/datos"); res.StatusCode != http.StatusOK || !strings.Contains(body, `"comprobar"`) {
		t.Fatalf("datos: %d", res.StatusCode)
	}
	_, body = n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	if !strings.Contains(body, `"suma":10`) {
		t.Errorf("primer reto: %s", body)
	}
	if _, body = n.post("/aula/programacion/LOG-1.1.1/completado", nil); !strings.Contains(body, `"suma":0`) {
		t.Errorf("repetir suma otra vez: %s", body)
	}
	res, _ = n.get("/aula/programacion")
	n.debeIr(res, "/aula/programacion/LOG-1.1.2")

	// Con un reto hecho el lenguaje queda fijo.
	res, _ = n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"js"}})
	n.debeIr(res, "/aula/programacion")
	if _, body = n.get("/aula/programacion/LOG-1.1.2"); !strings.Contains(body, "main.py") {
		t.Error("cambió de lenguaje con un reto hecho")
	}

	// Solo el nivel 1 de Programación.
	res, _ = n.get("/aula/programacion/LOG-2.1.1")
	n.debeIr(res, "/crear-cuenta")
	if res, _ = n.get("/aula/programacion/LOG-2.1.1/datos"); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("datos del nivel 2: %d", res.StatusCode)
	}
	if res, _ = n.post("/aula/programacion/LOG-2.1.1/completado", nil); res.StatusCode != http.StatusUnauthorized {
		t.Errorf("completar el nivel 2: %d", res.StatusCode)
	}
	if res, _ = n.get("/inicio"); res.Header.Get("Location") != "/entrar" {
		t.Error("el inicio sigue pidiendo cuenta")
	}
	if _, body = n.get("/entrar"); !strings.Contains(body, "Este reto se suma a tu cuenta.") || !strings.Contains(body, "Al entrar también se guarda") {
		t.Error("Entrar no avisa de lo que se guarda")
	}

	// Un error en el formulario no pierde el avance de la pantalla.
	_, body = n.post("/crear-cuenta", url.Values{"nombre": {""}, "correo": {"x"}, "clave": {"corta"}})
	if !strings.Contains(body, "Programación · Nivel 1 · 1 de 12 retos") || !strings.Contains(body, "Crear cuenta y guardar mi avance") {
		t.Error("crear cuenta no muestra el avance de la prueba")
	}
	res, _ = n.post("/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"ana@correo.com"}, "clave": {"una frase larga"}})
	n.debeIr(res, "/inicio?bienvenida=1&prueba=guardada")
	if n.prueba != "" {
		t.Error("la cookie de la prueba sigue ahí")
	}
	_, body = n.get("/inicio?bienvenida=1&prueba=guardada")
	for _, want := range []string{"Guardamos en ella lo que hiciste en la prueba.", "Sigue donde lo dejaste", "Reto 2 de 12", "<dd>10</dd>", "<dd>1 día</dd>"} {
		if !strings.Contains(body, want) {
			t.Errorf("al inicio le falta %q", want)
		}
	}
}

func TestPruebaUltimoRetoInvitaACrearCuenta(t *testing.T) {
	n := navegadorConFlags(t, flagsPrueba)
	n.prueba = "js.7ff" // 11 de 12
	res, _ := n.get("/aula/programacion")
	n.debeIr(res, "/aula/programacion/LOG-1.4.3")
	if _, body := n.get("/aula/programacion/LOG-1.4.3"); !strings.Contains(body, `href="/crear-cuenta" hidden>Guardar mis 12 retos</a>`) {
		t.Error("el último reto no lleva a crear la cuenta")
	}
	n.superar("LOG-1.4.3")
	res, _ = n.get("/aula/programacion")
	n.debeIr(res, "/crear-cuenta")
}

// La cookie la puede escribir cualquiera: lo raro se ignora y nunca da retos fuera del nivel 1.
func TestPruebaCookieManipulada(t *testing.T) {
	for valor, hechos := range map[string]int{
		"py.ffffffffffffffff": 12, "py.0": 0, "py": 0, "rb.fff": 0, "py.zz": 0, "py.-1": 0, ".fff": 0, "py.fffffffffffffffff": 0,
	} {
		n := navegadorConFlags(t, flagsPrueba)
		n.prueba = valor
		n.post("/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"ana@correo.com"}, "clave": {"una frase larga"}})
		_, body := n.get("/inicio")
		if want := "<dt>XP</dt><dd>" + map[int]string{0: "0", 12: "120"}[hechos] + "</dd>"; !strings.Contains(body, want) {
			t.Errorf("cookie %q: esperaba %d retos", valor, hechos)
		}
	}
}

// Al entrar en una cuenta con avance se suman los retos, sin XP doble y sin tocar su lenguaje.
func TestPruebaAlEntrarRespetaLaCuenta(t *testing.T) {
	n := navegadorConFlags(t, flagsPrueba)
	n.entrarComoAna()
	n.escoger("js")
	n.superar("LOG-1.1.1")
	n.post("/salir", nil)

	n.prueba = "py.3" // los retos 1 y 2
	res, _ := n.post("/entrar", url.Values{"correo": {"ana@correo.com"}, "clave": {"una frase larga"}})
	n.debeIr(res, "/inicio?prueba=guardada")
	_, body := n.get("/inicio")
	if !strings.Contains(body, "<dt>XP</dt><dd>20</dd>") {
		t.Error("esperaba 20 XP (el reto repetido no suma)")
	}
	if _, body = n.get("/aula/programacion/LOG-1.1.3"); !strings.Contains(body, "main.js") {
		t.Error("la cuenta conserva JavaScript")
	}
}

// Una sesión caducada es de alguien con cuenta: se le pide entrar, no se le pone a probar.
func TestPruebaNoSustituyeUnaSesionCaducada(t *testing.T) {
	n := navegadorConFlags(t, flagsPrueba)
	n.cookie = &http.Cookie{Name: "sesion", Value: "caducada"}
	res, _ := n.get("/aula/programacion/LOG-1.1.1")
	n.debeIr(res, "/entrar")
}

type progresoSinEscribir struct{ progreso.Almacen }

func (progresoSinEscribir) Completar(context.Context, string, string, int, time.Time) (bool, error) {
	return false, errors.New("base caída")
}

// Si no se puede guardar la prueba, la cuenta se crea igual y la prueba se conserva.
func TestPruebaConBaseCaida(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse(flagsPrueba), Progreso: progreso.NuevoServicio(progresoSinEscribir{progreso.NuevaMemoria()})})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler(), prueba: "py.1"}
	res, _ := n.post("/crear-cuenta", url.Values{"nombre": {"Ana"}, "correo": {"ana@correo.com"}, "clave": {"una frase larga"}})
	n.debeIr(res, "/inicio?bienvenida=1&prueba=pendiente")
	if n.prueba != "py.1" {
		t.Error("se perdió la prueba")
	}
}

// La tarjeta «Lo que hiciste en modo prueba» marca el primer reto sin hacer, aunque haya saltos.
func TestPruebaBarraDeAvance(t *testing.T) {
	for _, c := range []struct{ cookie, titulo, boton, volver string }{
		{"py.5", "2 de 12 retos", "Crear cuenta y guardar mi avance", "Seguir con la prueba"},
		{"py.fff", "12 de 12 retos", "Crear cuenta y guardar mis 12 retos", "Volver a la portada"},
	} {
		n := navegadorConFlags(t, flagsPrueba)
		n.prueba = c.cookie
		_, body := n.get("/crear-cuenta")
		for _, want := range []string{c.titulo, c.boton, c.volver, "Aprendes con Python."} {
			if !strings.Contains(body, want) {
				t.Errorf("%s: falta %q", c.cookie, want)
			}
		}
		if strings.Count(body, "boton-principal") != 1 {
			t.Errorf("%s: debe haber un solo botón principal", c.cookie)
		}
		if completo := strings.Contains(body, "¡Nivel 1 completo!"); completo != (c.cookie == "py.fff") {
			t.Errorf("%s: nivel completo = %v", c.cookie, completo)
		}
		if c.cookie == "py.5" && !strings.Contains(body, `<i class="hecho parte"></i><i class=" aqui"></i><i class="hecho"></i><i class=" parte"></i>`) {
			t.Error("la barra no marca el primer reto sin hacer")
		}
	}
	n := navegadorConFlags(t, flagsPrueba)
	if _, body := n.get("/crear-cuenta"); !strings.Contains(body, "Qué incluye tu cuenta gratis") || strings.Contains(body, "barra-mini") {
		t.Error("sin retos hechos no se inventa ningún avance")
	}
}

// /empezar y /prueba son direcciones cortas: llevan a la pantalla que toca.
func TestDireccionesCortasDeAcceso(t *testing.T) {
	va := func(n *navegador, desde, hasta string) {
		t.Helper()
		res, _ := n.get(desde)
		n.debeIr(res, hasta)
	}
	n := navegadorConFlags(t, flagsPrueba)
	va(n, "/empezar", "/rutas/programacion?probar=1")
	va(n, "/prueba", "/aula/programacion")
	n.entrarComoAna()
	va(n, "/empezar", "/inicio")
	va(n, "/prueba", "/inicio")
	n = navegadorConFlags(t, "aula,entorno-programacion")
	va(n, "/empezar", "/crear-cuenta")
	va(n, "/prueba", "/crear-cuenta")
}
