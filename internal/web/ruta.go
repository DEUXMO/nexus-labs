package web

import (
	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
	"net/http"
	"slices"
	"strings"
)

// vistaRuta es lo que muestra la página de una ruta (/rutas/{ruta}).
type vistaRuta struct {
	Ruta        Route
	Numero      int // posición en el orden recomendado, desde 1
	Total       int
	Abierta     bool
	EnPausaRuta bool // publicada, pero desactivada en el panel

	// Solo si la ruta está abierta.
	Niveles          []nivelRuta
	Partes           []parteRuta
	NivelesHechos    int
	Estado           string // "nuevo", "en-curso" o "terminado" (con sesión)
	NivelActual      int    // número del primer nivel sin terminar (en-curso)
	RetoActual       int    // posición del reto pendiente dentro de ese nivel, desde 1
	RetosHechos      int
	RetosTotal       int
	RequiereLenguaje bool

	Constancia string // con la ruta terminada, el enlace a su constancia

	Siguiente *Route // la ruta que viene después en el orden recomendado

	// Lenguaje (solo con sesión, ruta abierta y curso multi-lenguaje).
	Opciones []opcionLenguaje    // tarjetas para elegir; vacío si ya escogió
	Lenguaje *contenido.Lenguaje // el escogido; nil si aún no escogió (se cambia en Mi cuenta)
	Propios  *lenguajesPropios   // lenguajes que no comparten los niveles del curso
	HayOtros bool                // con sesión: puede cambiar de lenguaje en Mi cuenta
	EnPausa  *contenido.Lenguaje // el que escogió, si el administrador lo desactivó y aún no tiene otro
	PyJs     bool                // se ofrecen Python y JavaScript, que comparten niveles
	Motores  bool                // lo que se elige es una base de datos, no un lenguaje
	Todos    string              // sus nombres, para quien aún no tiene cuenta

	// Niveles en orden (candado.go).
	EnOrden    bool
	ModoAdmin  bool // un administrador: ve el candado, pero puede abrir todo
	ComoAlumno bool // un administrador que la mira como la ve un estudiante
}

// nivelRuta es la tarjeta de un nivel. Todos se pueden abrir, salvo que la ruta vaya en orden (candado.go).
type nivelRuta struct {
	Numero  int
	Nombre  string
	Resumen string
	Retos   int
	Hechos  int
	Estado  string // "hecho", "en-curso", "nuevo" o "pronto" (aún sin retos)
	XP      int    // lo que se gana al completar todos sus retos
	URL     string // primer reto sin hacer del nivel; si está hecho, su primer reto

	Candado *requisito // nil si está abierto
	Ver     string     // con candado: su primer reto, que explica qué falta para abrirlo
}

// EsFinal dice si es el proyecto final de la ruta: su nombre siempre empieza así.
func (n nivelRuta) EsFinal() bool { return strings.HasPrefix(n.Nombre, "Proyecto final") }

// parteRuta agrupa los niveles de una parte del curso con sus totales de avance.
type parteRuta struct {
	Numero        int
	Nombre        string
	Resumen       string
	Desde, Hasta  int // números del primer y del último nivel
	Niveles       []nivelRuta
	NivelesHechos int
	RetosHechos   int
	RetosTotal    int
	Estado        string // "hecho", "en-curso", "nuevo" o "pronto"
	Cerrada       bool   // ninguno de sus niveles está abierto todavía
	Actual        bool   // la parte del nivel donde sigue: es la que viene elegida
}

// calcularRuta resume el avance por nivel. hechos puede estar vacío (sin sesión).
func calcularRuta(c *contenido.Curso, hechos map[string]bool) (niveles []nivelRuta, completos int) {
	for _, n := range c.Niveles {
		f := nivelRuta{Numero: n.Numero, Nombre: n.Nombre, Resumen: n.Resumen, Retos: len(n.Retos), XP: len(n.Retos) * progreso.XPPorReto, Estado: "pronto"}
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

func calcularPartes(c *contenido.Curso, niveles []nivelRuta, nivelActual int, estadoCurso string) []parteRuta {
	if c == nil || len(c.Partes) == 0 {
		return nil
	}
	porNumero := make(map[int]nivelRuta, len(niveles))
	for _, nr := range niveles {
		porNumero[nr.Numero] = nr
	}
	out := make([]parteRuta, 0, len(c.Partes))
	for _, p := range c.Partes {
		pr := parteRuta{
			Numero:  p.Numero,
			Nombre:  p.Nombre,
			Resumen: p.Resumen,
			Niveles: make([]nivelRuta, 0, len(p.Niveles)),
		}
		for _, n := range p.Niveles {
			nr := porNumero[n.Numero]
			pr.Niveles = append(pr.Niveles, nr)
			if nr.Retos > 0 {
				pr.Cerrada = nr.Candado != nil && (pr.Cerrada || pr.RetosTotal == 0)
			}
			if pr.Desde == 0 {
				pr.Desde = n.Numero
			}
			pr.Hasta = n.Numero
			pr.RetosTotal += nr.Retos
			pr.RetosHechos += nr.Hechos
			if nr.Estado == "hecho" {
				pr.NivelesHechos++
			}
			if n.Numero == nivelActual && estadoCurso != "terminado" {
				pr.Actual = true
			}
		}
		switch {
		case pr.RetosTotal == 0:
			pr.Estado = "pronto"
		case pr.RetosHechos == pr.RetosTotal:
			pr.Estado = "hecho"
		case pr.RetosHechos > 0:
			pr.Estado = "en-curso"
		default:
			pr.Estado = "nuevo"
		}
		out = append(out, pr)
	}
	// Con la ruta terminada no hay parte «actual»: se enseña la primera.
	if !slices.ContainsFunc(out, func(p parteRuta) bool { return p.Actual }) {
		out[0].Actual = true
	}
	return out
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
	var vp *vistaPrueba
	v.Abierta = v.Ruta.Status == "abierta"
	v.EnPausaRuta = !v.Abierta && s.rutaPublicada(v.Ruta.Slug)
	if v.Abierta {
		hechos := map[string]bool{}
		if u != nil {
			var err error
			if hechos, err = s.progreso.Completados(r.Context(), u.ID, ""); err != nil {
				s.errorInterno(w, r, "completados", err)
				return
			}
		}
		c := s.curso(v.Ruta.Slug)
		v.RequiereLenguaje, v.Propios = c.RequiereLenguaje(), propiosDe(c)
		if v.Motores = c != nil && c.Motores; v.Motores {
			v.Todos = nombrar(c.Opciones())
		}
		v.PyJs = c.BuscarLenguaje("py") != nil && c.BuscarLenguaje("js") != nil
		if p := s.enPrueba(r, c); u == nil && p != nil {
			vp, hechos = s.vistaDePrueba(r), p.Hechos
			v.Lenguaje = c.BuscarLenguaje(p.Lenguaje)
			if r.URL.Query().Get("probar") == "1" && len(p.Hechos) == 0 {
				v.Opciones = opcionesParaCurso(c)
			}
		}
		if u != nil && v.RequiereLenguaje {
			id, pausa, err := s.lenguajeDe(r.Context(), u.ID, c)
			if err != nil {
				s.errorInterno(w, r, "leer lenguaje", err)
				return
			}
			if v.Lenguaje = c.BuscarLenguaje(id); v.Lenguaje == nil {
				v.Opciones, v.EnPausa = opcionesParaCurso(c), pausa
			}
			v.HayOtros = v.Lenguaje != nil && v.Propios != nil
		}
		if v.Lenguaje != nil && v.Opciones == nil {
			// Desde aquí la página es la del lenguaje escogido: sus niveles y su avance.
			c = c.Para(v.Lenguaje.ID)
			v.Ruta.Niveles = len(c.Niveles)
		}
		v.Niveles, v.NivelesHechos = calcularRuta(c, hechos)
		if v.EnOrden = u != nil && s.candadoPuesto(v.Ruta.Slug); v.EnOrden {
			v.ComoAlumno = u.EsAdmin() && r.URL.Query().Get("como") == "estudiante"
			v.ModoAdmin = u.EsAdmin() && !v.ComoAlumno
			ponerCandados(v.Niveles, v.ModoAdmin)
		}
		inicio := calcularInicio(c, hechos)
		v.Estado, v.NivelActual, v.RetoActual = inicio.Estado, inicio.NivelNumero, inicio.RetoNumero
		for _, n := range v.Niveles {
			v.RetosHechos += n.Hechos
			v.RetosTotal += n.Retos
		}
		if u != nil && v.Estado == "terminado" && s.flags.On("constancias") {
			id := ""
			if v.Lenguaje != nil {
				id = v.Lenguaje.ID
			}
			v.Constancia = urlConstancia(v.Ruta.Slug, s.pistaDe(v.Ruta.Slug, id))
		}
		if len(c.Partes) > 0 {
			v.Partes = calcularPartes(c, v.Niveles, v.NivelActual, v.Estado)
		}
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
		Prueba:      vp,
	})
}
