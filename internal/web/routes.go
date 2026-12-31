package web

import (
	"cmp"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// Route es una ruta de aprendizaje (un curso), tal como la enseña la parte web. Sus datos salen de la ficha del curso.
type Route struct {
	Slug        string
	Name        string
	Corto       string // el nombre donde no cabe entero, como en el radar
	Summary     string // una frase: qué sabrás hacer al terminar
	Niveles     int    // cuántos niveles tiene su curso (lo cuenta Server.rutas; no se escribe a mano)
	SinResumen  bool   // sus tarjetas de nivel van sin descripción
	Flag        string // interruptor opcional propio del curso además de «aula»
	Status      string // "abierta" si se puede practicar ya; "pronto" si no (lo calcula Server.rutas)
	StatusLabel string
}

// rutas devuelve las rutas con su estado y su número de niveles. No se escriben a mano: el estado sale
// de rutaAbierta (visibles.go); los niveles se cuentan en el curso tal como se ofrece ahora.
func (s *Server) rutas() []Route {
	out := make([]Route, len(s.lista))
	for i, r := range s.lista {
		r.Status, r.StatusLabel = "pronto", "Próximamente"
		if s.rutaAbierta(r.Slug) {
			r.Status, r.StatusLabel = "abierta", "Disponible"
		}
		c := s.curso(r.Slug)
		if c == nil {
			c = s.cursos[r.Slug]
		}
		if c != nil {
			r.Niveles = len(c.Niveles)
			if c.Motores { // la ruta es la suma de sus motores
				for _, v := range c.Variantes() {
					r.Niveles += len(v.Niveles)
				}
			}
		}
		out[i] = r
	}
	return out
}

// rutasDe arma las rutas con la ficha de cada curso (su indice.json), en el orden recomendado: primero pensar como
// programador, después construir, guardar datos, versionar, manejar el sistema, empaquetar y, al final, proteger.
func rutasDe(cursos map[string]*contenido.Curso) []Route {
	var out []Route
	for _, c := range contenido.EnOrden(cursos) {
		out = append(out, Route{Slug: c.Slug, Name: c.Nombre, Corto: cmp.Or(c.Ficha.Corto, c.Nombre), Summary: c.Ficha.Resumen, Flag: c.Ficha.Interruptor, SinResumen: c.Ficha.SinResumen})
	}
	return out
}

// primeraRuta es por donde se empieza: la primera abierta en el orden recomendado o, si no hay ninguna, la primera.
func primeraRuta(rutas []Route) Route {
	for _, r := range rutas {
		if r.Status == "abierta" {
			return r
		}
	}
	return rutas[0]
}
