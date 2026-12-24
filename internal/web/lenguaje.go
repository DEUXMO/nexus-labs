package web

import (
	"net/http"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// opcionLenguaje es una tarjeta de «¿Con qué lenguaje quieres aprender?».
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
		if s.rutaAbierta(r.Slug) && c != nil && c.RequiereLenguaje() {
			return c
		}
	}
	return nil
}

// puedeCambiarLenguaje: solo antes del primer reto del curso. Después el lenguaje queda fijo.
func puedeCambiarLenguaje(c *contenido.Curso, hechos map[string]bool) bool {
	for _, nivel := range c.Niveles {
		for _, r := range nivel.Retos {
			if hechos[r.ID] {
				return false
			}
		}
	}
	return true
}

// POST /rutas/{ruta}/lenguaje: el alumno escoge (o cambia) el lenguaje del curso.
func (s *Server) handleElegirLenguaje(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("ruta")
	c := s.cursos[slug]
	if !s.rutaAbierta(slug) || c == nil || !c.RequiereLenguaje() {
		s.handleNotFound(w, r)
		return
	}
	u, _ := s.usuario(r)
	p := s.enPrueba(r, c)
	if u == nil && p == nil {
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
		http.Error(w, "Ese lenguaje no existe en esta ruta.", http.StatusBadRequest)
		return
	}
	if u == nil {
		s.elegirLenguajePrueba(w, r, c, p, l.ID)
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
			// Mi cuenta explica por qué el lenguaje ya está fijo.
			http.Redirect(w, r, "/cuenta#lenguaje", http.StatusSeeOther)
			return
		}
	}
	if err := s.progreso.GuardarLenguaje(r.Context(), u.ID, c.Slug, l.ID); err != nil {
		s.errorInterno(w, "guardar lenguaje", err)
		return
	}
	http.Redirect(w, r, "/aula/"+c.Slug, http.StatusSeeOther)
}
