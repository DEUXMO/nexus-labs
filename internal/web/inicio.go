package web

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// vistaInicio es lo que el inicio personal muestra según el avance del alumno en la ruta donde sigue.
type vistaInicio struct {
	Estado string // "nuevo" (sin retos hechos), "en-curso" o "terminado"

	// Nivel donde sigue (en-curso): número visible, nombre y el reto que le falta.
	NivelNumero  int
	NivelNombre  string
	NivelResumen string
	RetoNumero   int // posición del reto pendiente dentro de su nivel, desde 1
	RetosNivel   int
	URL          string // en-curso: el reto pendiente; terminado: el primer reto, para repasar

	RetosHechosNivel int

	Parte         string        // «Parte 1 · Lógica de programación»; vacío si el curso no tiene partes
	Niveles       []nivelInicio // los niveles de la parte donde sigue
	NivelesHechos int
	TotalNiveles  int

	NivelesHechosParte int
	Avance             int // por ciento de los retos de la ruta donde sigue

	Meta      metaSemanal
	Actividad []actividadInicio // lo último que completó

	Rutas []rutaInicio
	Radar *vistaRadar // nil con el interruptor «radar» apagado
}

type nivelInicio struct {
	Numero int
	Nombre string
	Hecho  bool
	Actual bool
}

type rutaInicio struct {
	Route
	Numero        int // posición en el orden recomendado, desde 1
	NivelesHechos int
	TotalNiveles  int
	RetosHechos   int
	TotalRetos    int
	TotalPartes   int
	EstadoTexto   string

	siguienteNivel int // número del primer nivel sin terminar; 0 si ya los terminó o la ruta está cerrada
	siguienteURL   string
}

// metaSemanal cuenta los retos completados desde el lunes. Los días van en UTC, como la racha.
type metaSemanal struct {
	Hechos  int
	Meta    int
	Avance  int // por ciento, 100 como máximo
	Dias    []diaSemana
	Ritmos  []ritmo
	Resumen string // para lectores de pantalla
}

type diaSemana struct {
	Letra string
	Hecho bool
	Hoy   bool
}

type ritmo struct {
	Nombre string
	Retos  int
	Actual bool
}

type actividadInicio struct {
	Titulo string
	Ruta   string
	Dia    string // «Hoy», «Ayer» o la fecha; inicio.js añade la hora del alumno
	Cuando time.Time
}

// calcularInicio resume el avance en un curso a partir de los retos completados (de cualquier curso).
func calcularInicio(c *contenido.Curso, hechos map[string]bool) vistaInicio {
	v := vistaInicio{Estado: "nuevo", TotalNiveles: len(c.Niveles)}
	if c.Primero() == nil {
		return v
	}
	algunoHecho, todosHechos := false, true
	total, completados := 0, 0
	actual := -1
	hechoNivel := make([]bool, len(c.Niveles))
	for i, n := range c.Niveles {
		completo := len(n.Retos) > 0
		total += len(n.Retos)
		for _, r := range n.Retos {
			if hechos[r.ID] {
				algunoHecho = true
				completados++
			} else {
				completo = false
				todosHechos = false
				if actual < 0 {
					actual = i
					v.NivelNumero, v.NivelNombre, v.NivelResumen = n.Numero, n.Nombre, n.Resumen
					v.RetoNumero, v.RetosNivel = r.Indice+1, len(n.Retos)
					v.URL = urlReto(c, r)
				}
			}
		}
		hechoNivel[i] = completo
		if completo {
			v.NivelesHechos++
		}
	}
	v.Avance = completados * 100 / total
	switch {
	case !algunoHecho:
		v.Estado = "nuevo"
	case todosHechos:
		v.Estado = "terminado"
		v.URL = urlReto(c, c.Primero())
	default:
		v.Estado = "en-curso"
	}
	if actual < 0 {
		actual = 0
		if v.Estado == "terminado" {
			actual = len(c.Niveles) - 1
		}
	}
	for _, r := range c.Niveles[actual].Retos {
		if hechos[r.ID] {
			v.RetosHechosNivel++
		}
	}
	if v.Estado == "nuevo" {
		// Sin avance, el primer nivel con retos es el «actual», como antes.
		n := c.Niveles[actual]
		v.NivelNumero, v.NivelNombre, v.NivelResumen = n.Numero, n.Nombre, n.Resumen
	}

	// Se muestran los niveles de la parte donde sigue (todos, si el curso no tiene partes).
	visibles := c.Niveles
	for _, p := range c.Partes {
		for _, n := range p.Niveles {
			if n.Numero == c.Niveles[actual].Numero {
				v.Parte, visibles = fmt.Sprintf("Parte %d · %s", p.Numero, p.Nombre), p.Niveles
			}
		}
	}
	for _, n := range visibles {
		fila := nivelInicio{Numero: n.Numero, Nombre: n.Nombre, Actual: n.Numero == c.Niveles[actual].Numero && v.Estado != "terminado"}
		for i := range c.Niveles {
			if c.Niveles[i].Numero == n.Numero {
				fila.Hecho = hechoNivel[i]
				if fila.Hecho {
					v.NivelesHechosParte++
				}
			}
		}
		v.Niveles = append(v.Niveles, fila)
	}
	return v
}

// ponerRutas prepara una tarjeta por ruta, en el orden recomendado.
func (v *vistaInicio) ponerRutas(rutas []Route, cursos map[string]*contenido.Curso, hechos map[string]bool) {
	for i, r := range rutas {
		item := rutaInicio{Route: r, Numero: i + 1, TotalNiveles: r.Niveles}
		if c := cursos[r.Slug]; c != nil {
			var niveles []nivelRuta
			niveles, item.NivelesHechos = calcularRuta(c, hechos)
			item.TotalNiveles, item.TotalPartes = len(niveles), len(c.Partes)
			for _, n := range niveles {
				item.RetosHechos += n.Hechos
				item.TotalRetos += n.Retos
				if item.siguienteNivel == 0 && n.URL != "" && n.Estado != "hecho" {
					item.siguienteNivel, item.siguienteURL = n.Numero, n.URL
				}
			}
		}
		switch {
		case r.Status != "abierta":
			item.EstadoTexto = "Próximamente"
			item.siguienteNivel, item.siguienteURL = 0, ""
		case item.TotalRetos > 0 && item.RetosHechos == item.TotalRetos:
			item.EstadoTexto = "Completada"
		case item.RetosHechos > 0:
			item.EstadoTexto = "En curso"
		default:
			item.EstadoTexto = "Sin empezar"
		}
		v.Rutas = append(v.Rutas, item)
	}
}

// rutaDondeSigue es la ruta del último reto que completó, si aún le queda algo por hacer en ella.
// Si no, la primera que esté abierta.
// cursos son los del alumno (cursosDe).
func (s *Server) rutaDondeSigue(cursos map[string]*contenido.Curso, historial []progreso.Hecho, hechos map[string]bool) Route {
	visto, rutas := map[string]bool{}, s.rutas()
	for _, h := range historial {
		for _, r := range rutas {
			c := cursos[r.Slug]
			if visto[r.Slug] || c == nil || s.cursos[r.Slug].BuscarReto(h.Reto) == nil {
				continue
			}
			visto[r.Slug] = true
			if s.rutaAbierta(r.Slug) && calcularInicio(c, hechos).Estado == "en-curso" {
				return r
			}
		}
	}
	return primeraRuta(rutas)
}

const cookieRitmo = "ritmo"

func ritmos() []ritmo {
	return []ritmo{{Nombre: "Suave", Retos: 3}, {Nombre: "Normal", Retos: 5}, {Nombre: "Intenso", Retos: 8}}
}

// ritmoElegido lee la meta semanal que el alumno escogió en este navegador; 5 retos si no hay ninguna válida.
func ritmoElegido(r *http.Request) int {
	if k, err := r.Cookie(cookieRitmo); err == nil {
		for _, o := range ritmos() {
			if k.Value == strconv.Itoa(o.Retos) {
				return o.Retos
			}
		}
	}
	return 5
}

// POST /inicio/ritmo: guarda la meta semanal en este navegador (no es un dato de la cuenta).
func (s *Server) handleRitmo(w http.ResponseWriter, r *http.Request) {
	if u, _ := s.usuario(r); u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	for _, o := range ritmos() {
		if r.FormValue("ritmo") == strconv.Itoa(o.Retos) {
			http.SetCookie(w, &http.Cookie{Name: cookieRitmo, Value: strconv.Itoa(o.Retos), Path: "/inicio", MaxAge: 365 * 24 * 60 * 60, HttpOnly: true, Secure: s.production, SameSite: http.SameSiteLaxMode})
		}
	}
	http.Redirect(w, r, "/inicio#meta", http.StatusSeeOther)
}

func calcularMeta(historial []progreso.Hecho, meta int, ahora time.Time) metaSemanal {
	hoy := ahora.UTC().Truncate(24 * time.Hour)
	indiceHoy := (int(hoy.Weekday()) + 6) % 7
	lunes := hoy.AddDate(0, 0, -indiceHoy)
	m := metaSemanal{Meta: meta, Ritmos: ritmos()}
	for i := range m.Ritmos {
		m.Ritmos[i].Actual = m.Ritmos[i].Retos == meta
	}
	for i, l := range []string{"L", "M", "X", "J", "V", "S", "D"} {
		m.Dias = append(m.Dias, diaSemana{Letra: l, Hoy: i == indiceHoy})
	}
	for _, h := range historial {
		if d := int(h.Cuando.UTC().Sub(lunes) / (24 * time.Hour)); !h.Cuando.Before(lunes) && d < 7 {
			m.Hechos++
			m.Dias[d].Hecho = true
		}
	}
	m.Avance = min(100, m.Hechos*100/meta)
	nombres := []string{"lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"}
	m.Resumen = "Días con retos:"
	conRetos := false
	for i, d := range m.Dias {
		if d.Hecho {
			if conRetos {
				m.Resumen += ","
			}
			m.Resumen += " " + nombres[i]
			conRetos = true
		}
	}
	if !conRetos {
		m.Resumen += " ninguno todavía"
	}
	m.Resumen += "; hoy es " + nombres[indiceHoy]
	return m
}

// ponerActividad muestra los dos últimos retos completados que siguen publicados.
func (v *vistaInicio) ponerActividad(historial []progreso.Hecho, cursos map[string]*contenido.Curso, rutas []Route, ahora time.Time) {
	hoy := ahora.UTC().Format(time.DateOnly)
	ayer := ahora.UTC().AddDate(0, 0, -1).Format(time.DateOnly)
	for _, h := range historial {
		for _, r := range rutas {
			c := cursos[r.Slug]
			if c == nil || c.BuscarReto(h.Reto) == nil {
				continue
			}
			dia := h.Cuando.UTC().Format(time.DateOnly)
			switch dia {
			case hoy:
				dia = "Hoy"
			case ayer:
				dia = "Ayer"
			default:
				dia = h.Cuando.UTC().Format("02/01/2006")
			}
			v.Actividad = append(v.Actividad, actividadInicio{Titulo: c.BuscarReto(h.Reto).Titulo, Ruta: r.Name, Dia: dia, Cuando: h.Cuando.UTC()})
			break
		}
		if len(v.Actividad) == 2 {
			return
		}
	}
}
