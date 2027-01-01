package contenido

import (
	"cmp"
	"fmt"
	"maps"
	"regexp"
	"slices"
	"strings"
)

// Ficha es lo que la parte web necesita saber de una ruta, además de sus niveles. Va al principio de su
// indice.json, para que una ruta nueva o un cambio en una se quede en su carpeta.
type Ficha struct {
	Corto       string     `json:"corto,omitempty"`               // el nombre donde no cabe entero, como en el radar; vacío si cabe
	Resumen     string     `json:"resumen"`                       // una frase: qué sabrás hacer al terminar
	Orden       int        `json:"orden"`                         // orden recomendado; de 10 en 10, para poder meter una en medio
	Interruptor string     `json:"interruptor,omitempty"`         // el suyo, además de «aula»; vacío si no tiene
	Sigla       string     `json:"sigla"`                         // de 2 a 5 letras; identifica la ruta en el folio de sus constancias
	Prefijos    []string   `json:"prefijos"`                      // con qué empiezan los IDs de sus niveles (LOG en LOG-1); no se comparten ni cambian
	Guias       []Guia     `json:"-"`                             // la guía rápida, de su guia.json
	SinResumen  bool       `json:"niveles_sin_resumen,omitempty"` // sus tarjetas de nivel van sin la frase de descripción
	PreviaAdmin bool       `json:"previa_admin,omitempty"`        // con su interruptor apagado, los administradores pueden abrir sus retos para probarlos
	MotorReal   *MotorReal `json:"motor_real,omitempty"`          // si algunos de sus retos pueden abrirse con el programa de verdad
}

// MotorReal dice qué entorno abre el programa de verdad en lugar del simulador, y en qué retos.
type MotorReal struct {
	Sustituye string   `json:"sustituye"`            // el entorno del simulador
	Entorno   string   `json:"entorno"`              // el del programa de verdad
	Retos     []string `json:"retos"`                // comienzos de ID de los retos que sabe revisar
	SoloAdmin bool     `json:"solo_admin,omitempty"` // con su interruptor apagado, los administradores lo ven igual
}

// EnOrden devuelve los cursos en el orden recomendado para alguien que empieza de cero.
func EnOrden(cursos map[string]*Curso) []*Curso {
	return slices.SortedFunc(maps.Values(cursos), func(a, b *Curso) int {
		return cmp.Or(cmp.Compare(a.Ficha.Orden, b.Ficha.Orden), cmp.Compare(a.Slug, b.Slug))
	})
}

// sigla es la forma que admite el folio (certificates_folio_check en la base de datos).
var sigla = regexp.MustCompile(`^[A-Z]{2,5}$`)

// revisarFichas falla si a una ruta le falta algo en su ficha o choca con otra.
func revisarFichas(cursos map[string]*Curso) error {
	ordenes, siglas, prefijos, guias, motores := map[int]string{}, map[string]string{}, map[string]string{}, map[string]string{}, map[string]string{}
	for _, c := range EnOrden(cursos) {
		mal := func(formato string, args ...any) error {
			return fmt.Errorf("%s/indice.json: "+formato, append([]any{c.Slug}, args...)...)
		}
		f := c.Ficha
		switch {
		case strings.TrimSpace(c.Nombre) == "":
			return mal("falta «nombre»")
		case strings.TrimSpace(f.Resumen) == "":
			return mal("falta «resumen»")
		case f.Orden < 1:
			return mal("falta «orden»")
		case ordenes[f.Orden] != "":
			return mal("el orden %d ya es de %s", f.Orden, ordenes[f.Orden])
		case !sigla.MatchString(f.Sigla):
			return mal("«sigla» debe tener de 2 a 5 letras mayúsculas, no %q", f.Sigla)
		case siglas[f.Sigla] != "":
			return mal("la sigla %s ya es de %s", f.Sigla, siglas[f.Sigla])
		case len(f.Prefijos) == 0:
			return mal("falta «prefijos»")
		}
		ordenes[f.Orden], siglas[f.Sigla] = c.Slug, c.Slug
		for _, p := range f.Prefijos {
			if otra, repetido := prefijos[p]; repetido || p == "" {
				return mal("el prefijo %q está vacío o ya es de %s", p, otra)
			}
			prefijos[p] = c.Slug
		}
		for _, g := range f.Guias {
			if otra := guias[g.ID]; otra != "" {
				return mal("la guía %q ya es de %s", g.ID, otra)
			}
			if guias[g.ID] = c.Slug; g.Tema == "" && c.BuscarLenguaje(g.ID) == nil {
				return mal("la guía %q no es de un lenguaje suyo: le falta «tema»", g.ID)
			}
		}
		for _, v := range append([]*Curso{c}, c.variantes...) {
			for _, n := range v.Niveles {
				if p, _, _ := strings.Cut(n.ID, "-"); !slices.Contains(f.Prefijos, p) {
					return mal("el nivel %s no empieza por ninguno de sus prefijos", n.ID)
				}
			}
		}
		if m := f.MotorReal; m != nil {
			if m.Sustituye == "" || m.Entorno == "" || len(m.Retos) == 0 {
				return mal("«motor_real» necesita «sustituye», «entorno» y «retos»")
			}
			if otra := motores[m.Sustituye]; otra != "" {
				return mal("el simulador %q ya lo sustituye %s", m.Sustituye, otra)
			}
			motores[m.Sustituye] = c.Slug
			for _, p := range m.Retos {
				if c.PrimeroCon([]string{p}) == nil {
					return mal("«motor_real» nombra %q y ningún reto empieza así", p)
				}
			}
		}
	}
	return nil
}

// PrimeroCon es el primer reto del curso cuyo ID empieza por alguno de esos comienzos.
func (c *Curso) PrimeroCon(comienzos []string) *Reto {
	for _, v := range append([]*Curso{c}, c.variantes...) {
		for _, n := range v.Niveles {
			for _, r := range n.Retos {
				if slices.ContainsFunc(comienzos, func(x string) bool { return strings.HasPrefix(r.ID, x) }) {
					return r
				}
			}
		}
	}
	return nil
}
