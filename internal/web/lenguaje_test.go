package web

import (
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/flags"
)

// Solo se puede cambiar antes del primer reto; después el lenguaje queda fijo, también al terminar.
func TestPuedeCambiarLenguaje(t *testing.T) {
	c := cursoProgramacion(t)
	if !puedeCambiarLenguaje(c, map[string]bool{}) {
		t.Error("sin retos completados se puede cambiar")
	}
	if puedeCambiarLenguaje(c, map[string]bool{c.Niveles[0].Retos[0].ID: true}) {
		t.Error("con un reto completado ya no se puede cambiar")
	}
	todos := map[string]bool{}
	for _, n := range c.Niveles {
		for _, r := range n.Retos {
			todos[r.ID] = true
		}
	}
	if puedeCambiarLenguaje(c, todos) {
		t.Error("con la ruta terminada el lenguaje sigue fijo")
	}
	if !puedeCambiarLenguaje(c, map[string]bool{"DOCK-1.1.1": true}) {
		t.Error("los retos de otros cursos no cuentan")
	}
}

func TestElegirLenguaje(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	if res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"py"}}); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/entrar" {
		t.Errorf("sin sesión manda a Entrar: %d", res.StatusCode)
	}
	n.entrarComoAna()
	for _, malo := range []string{"", "ts", "<script>"} {
		if res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {malo}}); res.StatusCode != http.StatusBadRequest {
			t.Errorf("lenguaje %q: %d", malo, res.StatusCode)
		}
	}
	if res, _ := n.post("/rutas/docker/lenguaje", url.Values{"lenguaje": {"py"}}); res.StatusCode != http.StatusNotFound {
		t.Errorf("un curso sin aula: %d", res.StatusCode)
	}

	// Sin retos hechos se puede cambiar, y el aula muestra solo el escogido.
	n.escoger("js")
	_, body := n.get("/rutas/programacion")
	if !strings.Contains(body, "Aprendes con JavaScript") || strings.Contains(body, "Python") {
		t.Error("la ruta dice el lenguaje escogido y no nombra el otro")
	}
	_, body = n.get("/cuenta")
	if !strings.Contains(body, `value="py">Cambiar a Python</button>`) {
		t.Error("sin retos hechos, Mi cuenta ofrece cambiar a Python")
	}
	n.escoger("py")
	_, body = n.get("/aula/programacion/LOG-1.1.1")
	if !strings.Contains(body, `data-lenguaje-activo="py"`) || strings.Contains(body, "console.log") {
		t.Error("tras cambiar a Python, el aula muestra Python")
	}

	// Con un reto hecho, el lenguaje queda fijo: pedir el otro no cambia nada.
	n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"js"}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/cuenta#lenguaje" {
		t.Errorf("cambiar con avance: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	_, body = n.get("/aula/programacion/LOG-1.1.1")
	if !strings.Contains(body, `data-lenguaje-activo="py"`) {
		t.Error("el lenguaje sigue siendo Python")
	}
	for pagina, otro := range map[string]string{"/cuenta": `value="js"`, "/rutas/programacion": "JavaScript"} {
		if _, body = n.get(pagina); strings.Contains(body, otro) {
			t.Errorf("%s: con avance en Python no se ofrece JavaScript", pagina)
		}
	}
	// Volver a escoger el mismo es inofensivo.
	n.escoger("py")
}

func TestElegirLenguajeEnCursoSinLenguajes(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	docker := cursoDockerSintetico(t)
	s.cursos["docker"] = docker

	if ops := servidorVacio(t).opcionesParaCurso(docker); ops != nil {
		t.Errorf("curso sin lenguajes no tiene opciones: %+v", ops)
	}
	if ops := servidorVacio(t).opcionesParaCurso(cursoProgramacion(t)); len(ops) != 7 {
		t.Errorf("programación debe tener 7 opciones: %+v", ops)
	}

	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	if res, _ := n.post("/rutas/docker/lenguaje", url.Values{"lenguaje": {"py"}}); res.StatusCode != http.StatusNotFound {
		t.Errorf("POST lenguaje en curso sin elección esperaba 404, obtuve %d", res.StatusCode)
	}
}
