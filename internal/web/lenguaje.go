package web

import (
	"net/http"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// opcionLenguaje es una tarjeta de «Elige tu lenguaje» (textos de la app anterior).
type opcionLenguaje struct {
	contenido.Lenguaje
	Codigo      string
	Descripcion string
}

var opcionesLenguaje = []opcionLenguaje{
	{contenido.Lenguaje{ID: "py", Nombre: "Python"}, "PY", "Ideal para empezar desde cero, automatizar tareas, trabajar con datos y crear el lado del servidor de una web."},
	{contenido.Lenguaje{ID: "js", Nombre: "JavaScript"}, "JS", "El lenguaje de la web: da vida a las páginas en el navegador y también funciona en el servidor."},
}

// opcionesParaCurso devuelve las tarjetas de elección correspondientes a los lenguajes del curso.
func opcionesParaCurso(c *contenido.Curso) []opcionLenguaje {
	if !c.RequiereLenguaje() {
		return nil
	}
	out := make([]opcionLenguaje, 0, len(c.Lenguajes))
	for _, l := range c.Lenguajes {
		var encontrada *opcionLenguaje
		for i := range opcionesLenguaje {
			if opcionesLenguaje[i].ID == l.ID {
				encontrada = &opcionesLenguaje[i]
				break
			}
		}
		if encontrada != nil {
			out = append(out, *encontrada)
			continue
		}
		out = append(out, opcionLenguaje{Lenguaje: l, Codigo: strings.ToUpper(l.ID)})
	}
	return out
}

// cursoConLenguaje devuelve el primer curso abierto (en el orden de Rutas) que pide escoger lenguaje.
func (s *Server) cursoConLenguaje() *contenido.Curso {
	if !s.flags.On("aula") {
		return nil
	}
	for _, r := range Rutas {
		c := s.cursos[r.Slug]
		if c != nil && c.Primero() != nil && c.RequiereLenguaje() {
			return c
		}
	}
	return nil
}

// puedeCambiarLenguaje, como en la app anterior: mientras no ha completado ningún reto del curso
// puede cambiar; después el lenguaje queda fijo hasta terminar todos los niveles publicados.
func puedeCambiarLenguaje(c *contenido.Curso, hechos map[string]bool) bool {
	total, n := 0, 0
	for _, nivel := range c.Niveles {
		for _, r := range nivel.Retos {
			total++
			if hechos[r.ID] {
				n++
			}
		}
	}
	return n == 0 || n == total
}

// POST /rutas/{ruta}/lenguaje: el alumno escoge (o cambia) el lenguaje del curso.
func (s *Server) handleElegirLenguaje(w http.ResponseWriter, r *http.Request) {
	c := s.cursos[r.PathValue("ruta")]
	if !s.flags.On("aula") || c == nil || c.Primero() == nil || !c.RequiereLenguaje() {
		s.handleNotFound(w, r)
		return
	}
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	l := c.BuscarLenguaje(r.PostFormValue("lenguaje"))
	if l == nil {
		http.Error(w, "Ese lenguaje no existe en este curso.", http.StatusBadRequest)
		return
	}
	actual, err := s.progreso.Lenguaje(r.Context(), u.ID, c.Slug)
	if err != nil {
		s.errorInterno(w, "leer lenguaje", err)
		return
	}
	if actual != "" && actual != l.ID {
		hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
		if err != nil {
			s.errorInterno(w, "completados", err)
			return
		}
		if !puedeCambiarLenguaje(c, hechos) {
			// La página de la ruta explica cuándo se abre el otro lenguaje.
			http.Redirect(w, r, "/rutas/"+c.Slug+"#lenguaje", http.StatusSeeOther)
			return
		}
	}
	if err := s.progreso.GuardarLenguaje(r.Context(), u.ID, c.Slug, l.ID); err != nil {
		s.errorInterno(w, "guardar lenguaje", err)
		return
	}
	http.Redirect(w, r, "/aula/"+c.Slug, http.StatusSeeOther)
}
