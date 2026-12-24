package web

import (
	"fmt"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// vistaInicio es lo que el inicio personal muestra según el avance del alumno en la primera ruta.
type vistaInicio struct {
	Estado string // "nuevo" (sin retos hechos), "en-curso" o "terminado"

	// Nivel donde sigue (en-curso): número visible, nombre y el reto que le falta.
	NivelNumero int
	NivelNombre string
	RetoNumero  int // posición del reto pendiente dentro de su nivel, desde 1
	RetosNivel  int
	URL         string // en-curso: el reto pendiente; terminado: el primer reto, para repasar

	RetosHechosNivel int

	Parte         string        // «Parte 1 · Lógica de programación»; vacío si el curso no tiene partes
	Niveles       []nivelInicio // los niveles de la parte donde sigue
	NivelesHechos int
	TotalNiveles  int

	RetosHechosTotal int
	Lenguaje         string // «Python» o «JavaScript»; vacío si aún no escogió

	TotalRutas  int
	EnMarcha    []rutaInicio // la primera ruta y las que ya empezó
	Disponibles []rutaInicio // abiertas y sin empezar
	Pronto      []rutaInicio // todavía sin curso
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
	EstadoTexto   string
}

// calcularInicio resume el avance en un curso a partir de los retos completados (de cualquier curso).
func calcularInicio(c *contenido.Curso, hechos map[string]bool) vistaInicio {
	v := vistaInicio{Estado: "nuevo", TotalNiveles: len(c.Niveles)}
	if c.Primero() == nil {
		return v
	}
	algunoHecho, todosHechos := false, true
	actual := -1
	hechoNivel := make([]bool, len(c.Niveles))
	for i, n := range c.Niveles {
		completo := len(n.Retos) > 0
		for _, r := range n.Retos {
			if hechos[r.ID] {
				algunoHecho = true
			} else {
				completo = false
				todosHechos = false
				if actual < 0 {
					actual = i
					v.NivelNumero, v.NivelNombre = n.Numero, n.Nombre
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
		v.NivelNumero, v.NivelNombre = c.Niveles[actual].Numero, c.Niveles[actual].Nombre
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
			}
		}
		v.Niveles = append(v.Niveles, fila)
	}
	return v
}

// ponerRutas reparte las rutas del inicio: la primera y las empezadas, las que se pueden abrir y las
// que aún no tienen curso.
func (v *vistaInicio) ponerRutas(rutas []Route, cursos map[string]*contenido.Curso, hechos map[string]bool) {
	v.TotalRutas = len(rutas)
	for i, r := range rutas {
		item := rutaInicio{Route: r, Numero: i + 1, TotalNiveles: r.Niveles}
		if c := cursos[r.Slug]; c != nil {
			var niveles []nivelRuta
			niveles, item.NivelesHechos = calcularRuta(c, hechos)
			item.TotalNiveles = len(niveles)
			for _, n := range niveles {
				item.RetosHechos += n.Hechos
				item.TotalRetos += n.Retos
			}
		}
		switch {
		case item.TotalRetos > 0 && item.RetosHechos == item.TotalRetos:
			item.EstadoTexto = "Completada"
		case item.RetosHechos > 0:
			item.EstadoTexto = "En curso"
		default:
			item.EstadoTexto = "Empiezas aquí"
		}
		switch {
		case i == 0 || (r.Status == "abierta" && item.RetosHechos > 0):
			v.EnMarcha = append(v.EnMarcha, item)
		case r.Status == "abierta":
			v.Disponibles = append(v.Disponibles, item)
		default:
			v.Pronto = append(v.Pronto, item)
		}
	}
}
