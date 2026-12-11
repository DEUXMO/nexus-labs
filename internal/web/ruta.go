package web

import (
	"net/http"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// vistaRuta es lo que muestra la página de una ruta (/rutas/{ruta}).
type vistaRuta struct {
	Ruta    Route
	Numero  int // posición en el orden recomendado, desde 1
	Total   int
	Abierta bool

	// Solo si la ruta está abierta.
	Niveles       []nivelRuta
	NivelesHechos int
	Estado        string // "nuevo", "en-curso" o "terminado" (con sesión)
	NivelActual   int    // número del primer nivel sin terminar (en-curso)

	Siguiente *Route // la ruta que viene después en el orden recomendado

	// Lenguaje (solo con sesión y la ruta abierta).
	Opciones     []opcionLenguaje    // tarjetas de «Elige tu lenguaje»
	Lenguaje     *contenido.Lenguaje // el escogido; nil si aún no escogió
	Otro         *contenido.Lenguaje // el otro lenguaje del curso
	PuedeCambiar bool
}

// nivelRuta es una fila de la lista de niveles. Los niveles están libres: cualquiera se puede abrir.
type nivelRuta struct {
	Numero int
	Nombre string
	Retos  int
	Hechos int
	Estado string // "hecho", "en-curso", "nuevo" o "pronto" (aún sin retos)
	URL    string // primer reto sin hacer del nivel; si está hecho, su primer reto
}

// calcularRuta resume el avance por nivel. hechos puede estar vacío (sin sesión).
func calcularRuta(c *contenido.Curso, hechos map[string]bool) (niveles []nivelRuta, completos int) {
	for _, n := range c.Niveles {
		f := nivelRuta{Numero: n.Numero, Nombre: n.Nombre, Retos: len(n.Retos), Estado: "pronto"}
		if len(n.Retos) > 0 {
			var pendiente *contenido.Reto
			for _, r := range n.Retos {
				if hechos[r.ID] {
					f.Hechos++
				} else if pendiente == nil {
					pendiente = r
				}
			}
			switch {
			case f.Hechos == f.Retos:
				f.Estado = "hecho"
				f.URL = urlReto(c, n.Retos[0])
				completos++
			case f.Hechos > 0:
				f.Estado = "en-curso"
				f.URL = urlReto(c, pendiente)
			default:
				f.Estado = "nuevo"
				f.URL = urlReto(c, pendiente)
			}
		}
		niveles = append(niveles, f)
	}
	return niveles, completos
}

// GET /rutas/{ruta}: la página de una ruta. Existe para las siete rutas; las que aún no tienen
// curso dicen «Próximamente», así su enlace ya funciona cuando llegue el curso.
func (s *Server) handleRuta(w http.ResponseWriter, r *http.Request) {
	rutas := s.rutas()
	v := vistaRuta{Total: len(rutas)}
	for i := range rutas {
		if rutas[i].Slug == r.PathValue("ruta") {
			v.Ruta, v.Numero = rutas[i], i+1
			if i+1 < len(rutas) {
				v.Siguiente = &rutas[i+1]
			}
		}
	}
	if v.Numero == 0 {
		s.handleNotFound(w, r)
		return
	}
	u, _ := s.usuario(r)
	v.Abierta = v.Ruta.Status == "abierta"
	if v.Abierta {
		hechos := map[string]bool{}
		if u != nil {
			var err error
			if hechos, err = s.progreso.Completados(r.Context(), u.ID, ""); err != nil {
				s.errorInterno(w, "completados", err)
				return
			}
		}
		c := s.cursos[v.Ruta.Slug]
		v.Niveles, v.NivelesHechos = calcularRuta(c, hechos)
		if u != nil {
			id, err := s.progreso.Lenguaje(r.Context(), u.ID, c.Slug)
			if err != nil {
				s.errorInterno(w, "leer lenguaje", err)
				return
			}
			v.Opciones, v.Lenguaje = opcionesLenguaje, buscarLenguaje(id)
			if v.Lenguaje != nil {
				v.Otro, v.PuedeCambiar = otroLenguaje(id), puedeCambiarLenguaje(c, hechos)
			}
		}
		inicio := calcularInicio(c, hechos)
		v.Estado, v.NivelActual = inicio.Estado, inicio.NivelNumero
	}
	if u != nil {
		w.Header().Set("Cache-Control", "private, no-store")
	}
	s.render(w, http.StatusOK, "ruta", pageData{
		Title:       v.Ruta.Name + " | NEXUS LABS",
		Description: v.Ruta.Summary,
		Usuario:     u,
		Nav:         "entrar",
		Ruta:        &v,
	})
}
