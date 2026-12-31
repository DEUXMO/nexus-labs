package web

import (
	"net/http"
	"slices"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// La página /guia reúne las guías de cada ruta (su guia.json) de todo lo que el alumno puede practicar ahora. La búsqueda se
// hace aquí y la página funciona sin JavaScript; guia.js solo la hace instantánea y añade «Copiar».

type vistaGuia struct {
	Grupos      []grupoGuia
	Actual      temaGuia // el tema elegido
	Temas       []temaGuia
	Buscado     string
	Fichas      []fichaGuia
	Sugerencias []string // solo si no hay resultados
	Practicar   Route
}

// grupoGuia es una ruta con los temas que tienen guía: sus lenguajes o sus herramientas.
type grupoGuia struct {
	Ruta   Route
	Temas  []temaGuia
	Actual bool
}

type temaGuia struct {
	ID, Nombre string
	Filas      []contenido.FilaGuia
	Ruta       string
	Actual     bool
}

type fichaGuia struct {
	contenido.FilaGuia
	Tema string
}

// gruposGuia son los temas que se pueden practicar ahora. Los que no son un lenguaje van con el interruptor
// «entorno-<id>»: si su entorno está apagado, su guía tampoco se ve.
func (s *Server) gruposGuia() []grupoGuia {
	var grupos []grupoGuia
	for _, r := range s.rutas() {
		if r.Status != "abierta" {
			continue
		}
		g := grupoGuia{Ruta: r}
		for _, t := range s.cursos[r.Slug].Ficha.Guias {
			if t.Tema != "" && s.flags.On("entorno-"+t.ID) {
				g.Temas = append(g.Temas, temaGuia{ID: t.ID, Nombre: t.Tema, Filas: t.Filas})
			}
		}
		if c := s.curso(r.Slug); c.RequiereLenguaje() && !c.Motores { // los motores ya son temas de su guía
			for _, l := range c.Opciones() {
				if t, ok := s.guias[l.ID]; ok {
					g.Temas = append(g.Temas, temaGuia{ID: l.ID, Nombre: l.Nombre, Filas: t.Filas})
				}
			}
		}
		for i := range g.Temas {
			g.Temas[i].Ruta = r.Slug
		}
		if len(g.Temas) > 0 {
			grupos = append(grupos, g)
		}
	}
	return grupos
}

func (s *Server) handleGuia(w http.ResponseWriter, r *http.Request) {
	if !s.flags.On("guia") {
		s.handleNotFound(w, r)
		return
	}
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	grupos := s.gruposGuia()
	if len(grupos) == 0 { // sin ninguna ruta abierta no hay nada que consultar
		s.handleNotFound(w, r)
		return
	}
	elegido := r.URL.Query().Get("de")
	if elegido == "" { // de entrada, el lenguaje del alumno
		if c := s.curso(grupos[0].Ruta.Slug); c.RequiereLenguaje() {
			id, _, err := s.lenguajeDe(r.Context(), u.ID, c)
			if err != nil {
				s.errorInterno(w, r, "leer lenguaje", err)
				return
			}
			elegido = id
		}
	}
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "guia", pageData{
		Title:       "Guía rápida | NEXUS LABS",
		Description: "Busca cómo se escribe algo y cópialo.",
		Usuario:     u,
		Guia:        armarGuia(grupos, elegido, r.URL.Query().Get("q")),
	})
}

// armarGuia marca el tema elegido (el primero si no existe) y pone sus fichas. Si se busca algo, se busca en
// todos los temas y los del elegido salen primero.
func armarGuia(grupos []grupoGuia, elegido, buscado string) *vistaGuia {
	v := &vistaGuia{Grupos: grupos, Buscado: strings.TrimSpace(recortar(buscado, 60)), Actual: grupos[0].Temas[0]}
	for _, g := range grupos {
		for _, t := range g.Temas {
			if t.ID == elegido {
				v.Actual = t
			}
		}
	}
	for i := range v.Grupos {
		g := &v.Grupos[i]
		if g.Actual = g.Ruta.Slug == v.Actual.Ruta; g.Actual {
			v.Practicar = g.Ruta
		}
		for j := range g.Temas {
			g.Temas[j].Actual = g.Temas[j].ID == v.Actual.ID
		}
		if g.Actual && len(g.Temas) > 1 {
			v.Temas = g.Temas
		}
	}
	if v.Buscado == "" {
		v.Fichas = fichasDe(v.Actual, nil)
		return v
	}
	v.Fichas = buscarFichas(grupos, v.Actual, v.Buscado)
	if len(v.Fichas) == 0 {
		for _, sug := range []string{"print", "SELECT", "git switch", "docker ps"} {
			if len(buscarFichas(grupos, v.Actual, sug)) > 0 {
				v.Sugerencias = append(v.Sugerencias, sug)
			}
		}
	}
	return v
}

func buscarFichas(grupos []grupoGuia, primero temaGuia, buscado string) []fichaGuia {
	palabras := strings.Fields(sinTildes(buscado))
	out := fichasDe(primero, palabras)
	for _, g := range grupos {
		for _, t := range g.Temas {
			if t.ID != primero.ID {
				out = append(out, fichasDe(t, palabras)...)
			}
		}
	}
	return out
}

// fichasDe devuelve las fichas de un tema que tienen todas las palabras (ya sin tildes ni mayúsculas).
func fichasDe(t temaGuia, palabras []string) []fichaGuia {
	var out []fichaGuia
	for _, f := range t.Filas {
		texto := sinTildes(f.Para + " " + f.Escribe + " " + t.Nombre)
		if !slices.ContainsFunc(palabras, func(p string) bool { return !strings.Contains(texto, p) }) {
			out = append(out, fichaGuia{f, t.Nombre})
		}
	}
	return out
}

var quitaTildes = strings.NewReplacer("á", "a", "é", "e", "í", "i", "ó", "o", "ú", "u", "ü", "u", "ñ", "n")

func sinTildes(s string) string { return quitaTildes.Replace(strings.ToLower(s)) }

func recortar(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}
