// Package contenido carga los cursos (niveles y retos) desde archivos de datos incluidos en el
// binario. Escribir o corregir un reto es editar un JSON, sin tocar código.
//
// Las soluciones de referencia NO están aquí: viven en tests/ y solo las usan las pruebas.
package contenido

import (
	"embed"
	"encoding/json"
	"fmt"
	"html/template"
	"io/fs"
	"regexp"
	"strings"
)

//go:embed programacion/*.json
var archivos embed.FS

// Lenguajes que entiende el editor de Programación, en el orden en que se muestran.
var Lenguajes = []Lenguaje{{ID: "py", Nombre: "Python"}, {ID: "js", Nombre: "JavaScript"}}

// Lenguaje es una opción del selector del aula.
type Lenguaje struct{ ID, Nombre string }

// PorLenguaje es un texto que puede ser igual para todos los lenguajes ("texto") o
// distinto en cada uno ({"py": "...", "js": "..."}).
type PorLenguaje map[string]string

// UnmarshalJSON acepta las dos formas.
func (p *PorLenguaje) UnmarshalJSON(b []byte) error {
	var uno string
	if err := json.Unmarshal(b, &uno); err == nil {
		*p = PorLenguaje{}
		for _, l := range Lenguajes {
			(*p)[l.ID] = uno
		}
		return nil
	}
	var varios map[string]string
	if err := json.Unmarshal(b, &varios); err != nil {
		return err
	}
	*p = varios
	return nil
}

// Reto es un ejercicio del aula.
type Reto struct {
	ID          string          `json:"id"` // LOG-1.2.3: nivel LOG-1, paso 2, reto 3
	Paso        int             `json:"paso"`
	Tipo        string          `json:"tipo"` // base, trampa o caso
	Titulo      string          `json:"titulo"`
	Explicacion PorLenguaje     `json:"explicacion"`
	Ejemplo     PorLenguaje     `json:"ejemplo"`
	Despues     PorLenguaje     `json:"despues"` // texto opcional tras el ejemplo
	Tarea       PorLenguaje     `json:"tarea"`
	Pista       PorLenguaje     `json:"pista"`
	Inicial     PorLenguaje     `json:"inicial"`
	Comprobar   json.RawMessage `json:"comprobar"` // lo interpreta el entorno (comprobar.js)
	Exito       string          `json:"exito"`

	Nivel  *Nivel `json:"-"`
	Indice int    `json:"-"` // posición dentro del nivel, desde 0
}

// Nivel agrupa retos por pasos.
type Nivel struct {
	ID     string   `json:"id"` // LOG-n: nunca cambia
	Nombre string   `json:"nombre"`
	Pasos  []string `json:"pasos"`
	Retos  []*Reto  `json:"retos"`

	Numero int `json:"-"` // posición visible en el curso, desde 1
}

// Curso es una ruta con sus niveles en el orden en que se recorren.
type Curso struct {
	Slug    string
	Nombre  string
	Niveles []*Nivel
	retos   map[string]*Reto
}

// indice describe el orden y nombre de los niveles; los que aún no tienen retos se muestran bloqueados.
type indice struct {
	Nombre  string `json:"nombre"`
	Niveles []struct {
		ID     string `json:"id"`
		Nombre string `json:"nombre"`
	} `json:"niveles"`
}

// Cargar lee todos los cursos. Falla si un archivo está mal: mejor al arrancar que delante de un alumno.
func Cargar() (map[string]*Curso, error) {
	c, err := cargarCurso(archivos, "programacion")
	if err != nil {
		return nil, err
	}
	return map[string]*Curso{c.Slug: c}, nil
}

var idReto = regexp.MustCompile(`^([A-Z]+-\d+)\.(\d+)\.(\d+)$`)

func cargarCurso(fsys fs.FS, slug string) (*Curso, error) {
	b, err := fs.ReadFile(fsys, slug+"/indice.json")
	if err != nil {
		return nil, err
	}
	var idx indice
	if err := json.Unmarshal(b, &idx); err != nil {
		return nil, fmt.Errorf("%s/indice.json: %w", slug, err)
	}
	c := &Curso{Slug: slug, Nombre: idx.Nombre, retos: map[string]*Reto{}}
	for i, n := range idx.Niveles {
		nivel := &Nivel{ID: n.ID, Nombre: n.Nombre, Numero: i + 1}
		b, err := fs.ReadFile(fsys, slug+"/"+n.ID+".json")
		if err == nil {
			if err := json.Unmarshal(b, nivel); err != nil {
				return nil, fmt.Errorf("%s/%s.json: %w", slug, n.ID, err)
			}
			if nivel.ID != n.ID || nivel.Nombre != n.Nombre {
				return nil, fmt.Errorf("%s/%s.json: el id o el nombre no coinciden con indice.json", slug, n.ID)
			}
		}
		for j, r := range nivel.Retos {
			if err := validar(nivel, r); err != nil {
				return nil, fmt.Errorf("%s/%s.json: %w", slug, n.ID, err)
			}
			if c.retos[r.ID] != nil {
				return nil, fmt.Errorf("%s: reto repetido %s", slug, r.ID)
			}
			r.Nivel, r.Indice = nivel, j
			c.retos[r.ID] = r
		}
		c.Niveles = append(c.Niveles, nivel)
	}
	return c, nil
}

func validar(n *Nivel, r *Reto) error {
	m := idReto.FindStringSubmatch(r.ID)
	if m == nil || m[1] != n.ID {
		return fmt.Errorf("id de reto inválido %q (debe ser %s.paso.reto)", r.ID, n.ID)
	}
	if fmt.Sprint(r.Paso) != m[2] || r.Paso < 1 || r.Paso > len(n.Pasos) {
		return fmt.Errorf("%s: el paso no coincide con el id o no existe", r.ID)
	}
	if r.Titulo == "" || len(r.Comprobar) == 0 {
		return fmt.Errorf("%s: falta título o comprobación", r.ID)
	}
	for _, l := range Lenguajes {
		for nombre, campo := range map[string]PorLenguaje{"explicacion": r.Explicacion, "tarea": r.Tarea, "pista": r.Pista, "inicial": r.Inicial} {
			if strings.TrimSpace(campo[l.ID]) == "" {
				return fmt.Errorf("%s: falta %s en %s", r.ID, nombre, l.Nombre)
			}
		}
	}
	return nil
}

// Reto busca un reto por su id.
func (c *Curso) Reto(id string) *Reto { return c.retos[id] }

// Primero es el primer reto del curso.
func (c *Curso) Primero() *Reto {
	for _, n := range c.Niveles {
		if len(n.Retos) > 0 {
			return n.Retos[0]
		}
	}
	return nil
}

// Siguiente es el reto que va después (nil al final de lo publicado).
func (c *Curso) Siguiente(r *Reto) *Reto {
	if r.Indice+1 < len(r.Nivel.Retos) {
		return r.Nivel.Retos[r.Indice+1]
	}
	for i := r.Nivel.Numero; i < len(c.Niveles); i++ {
		if len(c.Niveles[i].Retos) > 0 {
			return c.Niveles[i].Retos[0]
		}
	}
	return nil
}

// PrimeroPendiente es el primer reto sin completar, para continuar donde lo dejó el alumno.
func (c *Curso) PrimeroPendiente(hechos map[string]bool) *Reto {
	for _, n := range c.Niveles {
		for _, r := range n.Retos {
			if !hechos[r.ID] {
				return r
			}
		}
	}
	return c.Primero()
}

// NumeroEnPaso es la posición del reto dentro de su paso (desde 1) y cuántos retos tiene el paso.
func (r *Reto) NumeroEnPaso() (int, int) {
	pos, total := 0, 0
	for _, o := range r.Nivel.Retos {
		if o.Paso == r.Paso {
			total++
			if o.Indice <= r.Indice {
				pos++
			}
		}
	}
	return pos, total
}

// ---------- Texto con formato mínimo ----------

var (
	reNegrita = regexp.MustCompile(`\*\*(.+?)\*\*`)
	reCursiva = regexp.MustCompile(`\*(.+?)\*`)
)

// HTML convierte un texto con un formato mínimo en HTML seguro: párrafos separados por una línea
// en blanco, `código` (o “código con ` dentro“), **negrita** y *cursiva*. Todo lo demás se escapa.
func HTML(texto string) template.HTML {
	var b strings.Builder
	for _, parrafo := range strings.Split(strings.TrimSpace(texto), "\n\n") {
		b.WriteString("<p>")
		b.WriteString(enLinea(strings.TrimSpace(parrafo)))
		b.WriteString("</p>")
	}
	return template.HTML(b.String()) //nolint:gosec // todo el texto pasa por escapar() antes
}

// HTMLEnLinea es como HTML pero en una sola línea y sin párrafos: sirve dentro de un botón o de un
// <summary>, donde no caben párrafos (por ejemplo, el resumen de la tarea en el teléfono).
func HTMLEnLinea(texto string) template.HTML {
	return template.HTML(enLinea(strings.Join(strings.Fields(texto), " "))) //nolint:gosec // enLinea escapa todo el texto
}

// enLinea separa los trozos de código (que no llevan más formato) del texto normal. Un trozo de
// código empieza con una o más comillas invertidas y termina con la misma cantidad.
func enLinea(s string) string {
	var b strings.Builder
	for {
		i := strings.IndexByte(s, '`')
		if i < 0 {
			break
		}
		n := i
		for n < len(s) && s[n] == '`' {
			n++
		}
		valla := s[i:n]
		fin := buscarValla(s[n:], valla)
		if fin < 0 {
			break
		}
		b.WriteString(formato(s[:i]))
		b.WriteString("<code>")
		b.WriteString(template.HTMLEscapeString(strings.TrimSpace(s[n : n+fin])))
		b.WriteString("</code>")
		s = s[n+fin+len(valla):]
	}
	b.WriteString(formato(s))
	return b.String()
}

// buscarValla encuentra exactamente len(valla) comillas invertidas seguidas (ni más ni menos).
func buscarValla(s, valla string) int {
	for i := 0; i < len(s); {
		if s[i] != '`' {
			i++
			continue
		}
		j := i
		for j < len(s) && s[j] == '`' {
			j++
		}
		if j-i == len(valla) {
			return i
		}
		i = j
	}
	return -1
}

func formato(s string) string {
	s = template.HTMLEscapeString(s)
	s = reNegrita.ReplaceAllString(s, "<strong>$1</strong>")
	s = reCursiva.ReplaceAllString(s, "<em>$1</em>")
	return strings.ReplaceAll(s, "\n", "<br>")
}
