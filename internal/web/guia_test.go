package web

import (
	"net/http"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/flags"
)

func TestGuiaBuscaEnTodoYSinTildes(t *testing.T) {
	grupos := func() []grupoGuia {
		return []grupoGuia{
			{Ruta: Route{Slug: "programacion", Name: "Programación"}, Temas: []temaGuia{{ID: "py", Nombre: "Python", Filas: guiasRapidas["py"].Filas, Ruta: "programacion"}, {ID: "js", Nombre: "JavaScript", Filas: guiasRapidas["js"].Filas, Ruta: "programacion"}}},
			{Ruta: Route{Slug: "git", Name: "Git"}, Temas: []temaGuia{{ID: "git", Nombre: "Git", Filas: guiasRapidas["git"].Filas, Ruta: "git"}}},
		}
	}
	v := armarGuia(grupos(), "", "")
	if v.Actual.ID != "py" || len(v.Fichas) != len(guiasRapidas["py"].Filas) || len(v.Temas) != 2 {
		t.Fatalf("de entrada: %s con %d fichas y %d temas", v.Actual.ID, len(v.Fichas), len(v.Temas))
	}
	if v := armarGuia(grupos(), "git", ""); v.Practicar.Slug != "git" || v.Temas != nil {
		t.Errorf("Git no tiene más temas: %+v", v.Temas)
	}
	if v := armarGuia(grupos(), "noexiste", ""); v.Actual.ID != "py" {
		t.Errorf("un tema que no existe enseña el primero, no %s", v.Actual.ID)
	}
	v = armarGuia(grupos(), "js", "NÚMERO pasar")
	if len(v.Fichas) != 2 || v.Fichas[0].Tema != "JavaScript" || v.Fichas[1].Tema != "Python" {
		t.Errorf("primero el tema elegido y luego los demás: %+v", v.Fichas)
	}
	v = armarGuia(grupos(), "py", "kubernetes")
	if len(v.Fichas) != 0 || strings.Join(v.Sugerencias, ",") != "print,git switch" {
		t.Errorf("solo se sugiere lo que da resultados: %v", v.Sugerencias)
	}
}

// Cada guía de una ruta tiene que poder encontrarse en /guia, y ninguna de un entorno apagado.
func TestGuiaEnsenaLoQueSePuedePracticar(t *testing.T) {
	todas := "aula,guia,entorno-programacion,entorno-web,entorno-api,entorno-sql,entorno-nosql,entorno-redis,entorno-neo4j,entorno-git,entorno-linux,entorno-docker,entorno-seguridad,entorno-qa,entorno-redes-vm,entorno-nube-vm,entorno-ia"
	s, err := New(Options{Flags: flags.Parse(todas)})
	if err != nil {
		t.Fatal(err)
	}
	vistos := map[string]bool{}
	for _, g := range s.gruposGuia() {
		for _, x := range g.Temas {
			vistos[x.ID] = true
		}
	}
	for id := range guiasRapidas {
		if lenguaje := s.cursos["programacion"].BuscarLenguaje(id) != nil; !vistos[id] && (!lenguaje || lenguajesDeSiempre[id]) {
			t.Errorf("la guía «%s» no sale en /guia", id)
		}
	}

	n := navegadorConFlags(t, "aula,guia,entorno-programacion,entorno-sql")
	if res, _ := n.get("/guia"); res.Header.Get("Location") != "/entrar" {
		t.Errorf("sin sesión se va a Entrar, no a %q", res.Header.Get("Location"))
	}
	n.entrarComoAna()
	res, body := n.get("/guia?de=sql&q=<b>")
	if res.StatusCode != http.StatusOK || strings.Contains(body, "<b>") || !strings.Contains(body, "No hay fichas con «&lt;b&gt;»") {
		t.Errorf("lo buscado se escribe como texto (%d)", res.StatusCode)
	}
	if strings.Contains(body, `value="redis"`) || !strings.Contains(body, `value="sql"`) {
		t.Error("Redis está apagado: su guía no se ve, y la de SQL sí")
	}
	if _, body := n.get("/inicio"); !strings.Contains(body, `href="/guia"`) {
		t.Error("la cabecera enlaza la guía")
	}
}

func TestGuiaApagada(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	n.entrarComoAna()
	if res, _ := n.get("/guia"); res.StatusCode != http.StatusNotFound {
		t.Errorf("con el interruptor apagado no existe: %d", res.StatusCode)
	}
	if _, body := n.get("/inicio"); strings.Contains(body, `href="/guia"`) {
		t.Error("apagada, no se enlaza")
	}
}
