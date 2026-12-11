package web

import "github.com/DEUXMO/nexus-labs/internal/contenido"

// vistaInicio es lo que el inicio personal muestra según el avance del alumno en la primera ruta.
type vistaInicio struct {
	Estado string // "nuevo" (sin retos hechos), "en-curso" o "terminado"

	// Nivel donde sigue (en-curso): número visible, nombre y el reto que le falta.
	NivelNumero int
	NivelNombre string
	RetoNumero  int // posición del reto pendiente dentro de su nivel, desde 1
	RetosNivel  int
	URL         string // en-curso: el reto pendiente; terminado: el primer reto, para repasar

	Niveles       []nivelInicio // hasta 5 niveles alrededor del actual
	NivelesHechos int
	TotalNiveles  int
}

type nivelInicio struct {
	Nombre string
	Hecho  bool
	Actual bool
}

// Cuántos niveles caben en la fila del inicio.
const nivelesVisibles = 5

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
	if v.Estado == "nuevo" {
		// Sin avance, el primer nivel con retos es el «actual», como antes.
		v.NivelNumero, v.NivelNombre = c.Niveles[actual].Numero, c.Niveles[actual].Nombre
	}

	// Ventana de niveles: el actual cerca del centro, sin salirse de la lista.
	ini := actual - nivelesVisibles/2
	if ini < 0 {
		ini = 0
	}
	fin := ini + nivelesVisibles
	if fin > len(c.Niveles) {
		fin = len(c.Niveles)
		if ini = fin - nivelesVisibles; ini < 0 {
			ini = 0
		}
	}
	for i := ini; i < fin; i++ {
		v.Niveles = append(v.Niveles, nivelInicio{
			Nombre: c.Niveles[i].Nombre,
			Hecho:  hechoNivel[i],
			Actual: i == actual && v.Estado != "terminado",
		})
	}
	return v
}
