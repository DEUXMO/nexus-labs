package web

import (
	"net/http"
	"net/url"
	"strings"
	"testing"
)

// Reglas de la app anterior: mientras no completó ningún reto puede cambiar; después, el lenguaje
// queda fijo hasta terminar todos los niveles.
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
	if !puedeCambiarLenguaje(c, todos) {
		t.Error("con el curso terminado se abre el otro lenguaje")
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
	if !strings.Contains(body, "Aprendes con <strong>JavaScript</strong>") || !strings.Contains(body, `value="py">Cambiar a Python</button>`) {
		t.Error("sin retos hechos se ofrece cambiar a Python")
	}
	n.escoger("py")
	_, body = n.get("/aula/programacion/LOG-1.1.1")
	if !strings.Contains(body, `data-lenguaje-activo="py"`) || strings.Contains(body, "console.log") {
		t.Error("tras cambiar a Python, el aula muestra Python")
	}

	// Con un reto hecho, el lenguaje queda fijo: pedir el otro no cambia nada.
	n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"js"}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/rutas/programacion#lenguaje" {
		t.Errorf("cambiar con avance: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	_, body = n.get("/aula/programacion/LOG-1.1.1")
	if !strings.Contains(body, `data-lenguaje-activo="py"`) {
		t.Error("el lenguaje sigue siendo Python")
	}
	_, body = n.get("/rutas/programacion")
	if strings.Contains(body, "Cambiar a JavaScript") {
		t.Error("con avance no se ofrece cambiar")
	}
	// Volver a escoger el mismo es inofensivo.
	n.escoger("py")
}
