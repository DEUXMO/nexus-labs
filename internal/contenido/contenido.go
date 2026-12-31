// Package contenido carga los cursos (niveles y retos) desde archivos de datos incluidos en el
// binario. Escribir o corregir un reto es editar un JSON, sin tocar código.
//
// Las soluciones de referencia NO están aquí: viven en tests/ y solo las usan las pruebas.
package contenido

import (
	"bytes"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"io/fs"
	"maps"
	"path"
	"regexp"
	"slices"
	"strings"
)

//go:embed */*.json
var archivos embed.FS

// Lenguajes que entiende el editor de Programación, en el orden en que se muestran.
var Lenguajes = []Lenguaje{{ID: "py", Nombre: "Python"}, {ID: "js", Nombre: "JavaScript"}}

// lenguajesConNiveles son los que no traducen los niveles del curso: traen los suyos (ver Curso.Para).
var lenguajesConNiveles = []Lenguaje{{ID: "cob", Nombre: "COBOL"}, {ID: "asm", Nombre: "Ensamblador"}, {ID: "c", Nombre: "C"}, {ID: "lua", Nombre: "Lua"}, {ID: "pro", Nombre: "Prolog"}, {ID: "for", Nombre: "Forth"}, {ID: "ftn", Nombre: "Fortran"}, {ID: "ts", Nombre: "TypeScript"}}

// Lenguaje es una opción del selector del aula.
type Lenguaje struct{ ID, Nombre string }

func todosLosLenguajes() []Lenguaje { return slices.Concat(Lenguajes, lenguajesConNiveles) }

func lenguajePorID(id string) Lenguaje {
	for _, l := range todosLosLenguajes() {
		if l.ID == id {
			return l
		}
	}
	return Lenguaje{ID: id, Nombre: id}
}

// PorLenguaje es un texto que puede ser igual para todos los lenguajes ("texto") o
// distinto en cada uno ({"py": "...", "js": "..."}).
type PorLenguaje map[string]string

// UnmarshalJSON acepta las dos formas.
func (p *PorLenguaje) UnmarshalJSON(b []byte) error {
	var uno string
	if err := json.Unmarshal(b, &uno); err == nil {
		*p = PorLenguaje{"": uno}
		for _, l := range todosLosLenguajes() {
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

// Texto devuelve el texto para el lenguaje indicado, o el general ("") si existe.
func (p PorLenguaje) Texto(lang string) string {
	if lang != "" {
		if t := p[lang]; t != "" {
			return t
		}
	}
	return p[""]
}

// Vacio indica que el texto de ese lenguaje está escrito a propósito como "". En «inicial» significa
// que el alumno escribe el programa desde cero. Si la clave no existe, es un olvido y no cuenta.
func (p PorLenguaje) Vacio(lang string) bool {
	t, existe := p[lang]
	return lang != "" && existe && t == ""
}

// TieneContenido indica si existe al menos un texto o archivo no vacío en cualquier clave.
func (p PorLenguaje) TieneContenido() bool {
	for _, v := range p {
		if strings.TrimSpace(v) != "" {
			return true
		}
	}
	return false
}

// Archivo acompaña al programa principal en los retos de varios archivos.
type Archivo struct {
	Nombre string `json:"nombre"`
	Codigo string `json:"codigo"`
	Fijo   bool   `json:"fijo,omitempty"` // solo lectura: el alumno lo usa, pero no lo cambia
}

// Tipo es la extensión, para el distintivo de la pestaña.
func (a Archivo) Tipo() string { return strings.TrimPrefix(path.Ext(a.Nombre), ".") }

var nombreArchivo = regexp.MustCompile(`^[a-z][a-z_]*\.(py|js|json)$`)

// Reto es un ejercicio del aula.
type Reto struct {
	ID          string               `json:"id"` // LOG-1.2.3: nivel LOG-1, paso 2, reto 3
	Paso        int                  `json:"paso"`
	Tipo        string               `json:"tipo"` // base, trampa o caso
	Titulo      string               `json:"titulo"`
	Entorno     string               `json:"entorno,omitempty"`
	Explicacion PorLenguaje          `json:"explicacion"`
	Ejemplo     PorLenguaje          `json:"ejemplo"`
	Despues     PorLenguaje          `json:"despues"` // texto opcional tras el ejemplo
	Tarea       PorLenguaje          `json:"tarea"`
	Pista       PorLenguaje          `json:"pista"`
	Inicial     PorLenguaje          `json:"inicial"`
	Archivos    map[string][]Archivo `json:"archivos,omitempty"` // por lenguaje: los que acompañan al principal
	Escenario   json.RawMessage      `json:"escenario,omitempty"`
	Comprobar   json.RawMessage      `json:"comprobar"` // lo interpreta el entorno (comprobar.js)
	Exito       string               `json:"exito"`

	Nivel  *Nivel `json:"-"`
	Indice int    `json:"-"` // posición dentro del nivel, desde 0
}

// Nivel agrupa retos por pasos.
type Nivel struct {
	ID      string   `json:"id"` // LOG-n: nunca cambia
	Nombre  string   `json:"nombre"`
	Resumen string   `json:"resumen,omitempty"`
	Pasos   []string `json:"pasos"`
	Retos   []*Reto  `json:"retos"`

	Numero int `json:"-"` // posición visible en el curso, desde 1
	Parte  int `json:"-"` // número de parte a la que pertenece (0 si no hay partes)
}

// Parte agrupa niveles relacionados dentro de un curso.
type Parte struct {
	Numero  int
	Nombre  string
	Resumen string
	Niveles []*Nivel

	interruptor string   // si no está vacío, la parte solo existe con ese interruptor encendido (ver SinPartesApagadas)
	motores     []string // con qué motores se practica (ver PorMotores)
}

// Curso es una ruta con sus niveles en el orden en que se recorren.
type Curso struct {
	Slug      string
	Nombre    string
	Ficha     Ficha
	Entorno   string
	Lenguajes []Lenguaje
	Niveles   []*Nivel
	Partes    []*Parte
	retos     map[string]*Reto

	// variantes son los lenguajes con niveles propios: misma ruta y misma dirección, otros niveles y otros retos.
	variantes []*Curso

	// Motores: lo que se escoge es un motor de base de datos, no un lenguaje, y se cambia cuando se quiera.
	Motores bool

	// elige: el curso ofrece varios lenguajes, aunque ahora mismo solo se vea uno (ver Solo).
	elige bool
}

// Solo devuelve el curso con los lenguajes que diga visible; el mismo curso si se ven todos o si no se
// escoge lenguaje, y nil si no queda ninguno. No cambia el original ni sus retos.
func (c *Curso) Solo(visible func(lenguaje string) bool) *Curso {
	if c == nil || !c.RequiereLenguaje() {
		return c
	}
	v := *c
	v.elige, v.Lenguajes, v.variantes = true, nil, nil
	for _, l := range c.Lenguajes {
		if visible(l.ID) {
			v.Lenguajes = append(v.Lenguajes, l)
		}
	}
	for _, o := range c.variantes {
		if visible(o.Lenguajes[0].ID) {
			v.variantes = append(v.variantes, o)
		}
	}
	switch {
	case len(v.Lenguajes) == len(c.Lenguajes) && len(v.variantes) == len(c.variantes):
		return c
	case len(v.Lenguajes) > 0:
		return &v
	case len(v.variantes) == 0:
		return nil
	}
	// Nadie aprende ahora con los niveles compartidos: se enseñan los del primer lenguaje que se ve.
	primero := v.variantes[0]
	v.Niveles, v.Partes, v.retos = primero.Niveles, primero.Partes, primero.retos
	return &v
}

// SinPartesApagadas devuelve el curso sin las partes cuyo interruptor está apagado: ni se ven, ni cuentan
// para el avance, ni se abren sus retos. Es el mismo curso si no falta ninguna. No cambia el original.
func (c *Curso) SinPartesApagadas(encendido func(interruptor string) bool) *Curso {
	fuera := map[int]bool{}
	for _, p := range c.Partes {
		if p.interruptor != "" && !encendido(p.interruptor) {
			fuera[p.Numero] = true
		}
	}
	if len(fuera) == 0 {
		return c
	}
	v := *c
	v.Partes = slices.DeleteFunc(slices.Clone(c.Partes), func(p *Parte) bool { return fuera[p.Numero] })
	v.Niveles = slices.DeleteFunc(slices.Clone(c.Niveles), func(n *Nivel) bool { return fuera[n.Parte] })
	v.retos = maps.Clone(c.retos)
	maps.DeleteFunc(v.retos, func(_ string, r *Reto) bool { return fuera[r.Nivel.Parte] })
	return &v
}

// Para devuelve el curso tal como lo ve quien aprende con ese lenguaje: el mismo curso o, si el lenguaje
// tiene niveles propios, esos niveles.
func (c *Curso) Para(lenguaje string) *Curso {
	if v := c.Variante(lenguaje); v != nil {
		return v
	}
	return c
}

// Variante devuelve los niveles propios de un lenguaje, o nil si aprende con los niveles del curso.
func (c *Curso) Variante(lenguaje string) *Curso {
	if c == nil {
		return nil
	}
	for _, v := range c.variantes {
		if v.Lenguajes[0].ID == lenguaje {
			return v
		}
	}
	return nil
}

// Variantes son los lenguajes con niveles propios que ofrece el curso.
func (c *Curso) Variantes() []*Curso {
	if c == nil {
		return nil
	}
	return c.variantes
}

// Opciones son todos los lenguajes que el alumno puede escoger, en el orden en que se muestran.
func (c *Curso) Opciones() []Lenguaje {
	if c == nil {
		return nil
	}
	out := slices.Clone(c.Lenguajes)
	for _, v := range c.variantes {
		out = append(out, v.Lenguajes[0])
	}
	return out
}

// BuscarReto busca un reto por su id en todos los lenguajes del curso.
func (c *Curso) BuscarReto(id string) *Reto {
	if r := c.Reto(id); r != nil {
		return r
	}
	for _, v := range c.variantes {
		if r := v.Reto(id); r != nil {
			return r
		}
	}
	return nil
}

// RequiereLenguaje indica si el curso obliga al alumno a escoger entre varios lenguajes.
func (c *Curso) RequiereLenguaje() bool {
	return c != nil && (c.elige || len(c.Opciones()) > 1)
}

// BuscarLenguaje devuelve el lenguaje del curso con ese ID, o nil si no pertenece al curso.
func (c *Curso) BuscarLenguaje(id string) *Lenguaje {
	for _, l := range c.Opciones() {
		if l.ID == id {
			return &l
		}
	}
	return nil
}

// EntornoDe devuelve el entorno específico del reto o el entorno por defecto del curso.
func (c *Curso) EntornoDe(r *Reto) string {
	if r != nil && r.Entorno != "" {
		return r.Entorno
	}
	if c == nil {
		return ""
	}
	return c.Entorno
}

type parteIndice struct {
	Numero  int      `json:"numero"`
	Nombre  string   `json:"nombre"`
	Resumen string   `json:"resumen,omitempty"`
	Niveles []string `json:"niveles"`

	Interruptor string   `json:"interruptor,omitempty"` // la parte se oculta entera mientras esté apagado
	Motores     []string `json:"motores,omitempty"`     // los del catálogo de Bases de datos
}

type nivelIndice struct {
	ID      string `json:"id"`
	Nombre  string `json:"nombre"`
	Resumen string `json:"resumen,omitempty"`
}

// indice describe el orden y nombre de los niveles; los que aún no tienen retos se muestran bloqueados.
type indice struct {
	Nombre string `json:"nombre"`
	Ficha
	Entorno   string        `json:"entorno,omitempty"`
	Lenguajes *[]string     `json:"lenguajes"`
	Partes    []parteIndice `json:"partes,omitempty"`
	Niveles   []nivelIndice `json:"niveles"`

	// Variantes: lenguajes que traen sus propios niveles en vez de traducir los del curso. Usan su mismo entorno.
	Variantes []struct {
		Lenguaje string        `json:"lenguaje"`
		Partes   []parteIndice `json:"partes,omitempty"`
		Niveles  []nivelIndice `json:"niveles"`
	} `json:"variantes,omitempty"`
}

// Cargar lee todos los cursos. Falla si un archivo está mal: mejor al arrancar que delante de un alumno.
func Cargar() (map[string]*Curso, error) {
	cursos, err := CargarFS(archivos)
	if err != nil {
		return nil, err
	}
	return cursos, revisarFichas(cursos)
}

// CargarFS lee todos los cursos desde un sistema de archivos arbitrario (subdirectorios con indice.json).
func CargarFS(fsys fs.FS) (map[string]*Curso, error) {
	entries, err := fs.ReadDir(fsys, ".")
	if err != nil {
		return nil, err
	}
	cursos := map[string]*Curso{}
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		if _, err := fs.Stat(fsys, e.Name()+"/indice.json"); err != nil {
			continue
		}
		c, err := cargarCurso(fsys, e.Name())
		if err != nil {
			return nil, err
		}
		cursos[c.Slug] = c
	}
	return cursos, nil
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
	if idx.Guias, err = cargarGuias(fsys, slug); err != nil {
		return nil, err
	}
	entorno := strings.TrimSpace(idx.Entorno)
	if entorno == "" {
		entorno = slug
	}
	var langs []Lenguaje
	if idx.Lenguajes == nil {
		langs = append(langs, Lenguajes...)
	} else {
		vistosLang := make(map[string]bool, len(*idx.Lenguajes))
		for _, id := range *idx.Lenguajes {
			if strings.TrimSpace(id) == "" || vistosLang[id] {
				return nil, fmt.Errorf("%s/indice.json: lenguaje inválido o repetido %q", slug, id)
			}
			vistosLang[id] = true
			langs = append(langs, lenguajePorID(id))
		}
	}

	c, err := cargarNiveles(fsys, &Curso{Slug: slug, Nombre: idx.Nombre, Ficha: idx.Ficha, Entorno: entorno, Lenguajes: langs}, idx.Niveles, idx.Partes)
	if err != nil {
		return nil, err
	}
	for _, vi := range idx.Variantes {
		if strings.TrimSpace(vi.Lenguaje) == "" || c.BuscarLenguaje(vi.Lenguaje) != nil {
			return nil, fmt.Errorf("%s/indice.json: lenguaje inválido o repetido %q", slug, vi.Lenguaje)
		}
		v, err := cargarNiveles(fsys, &Curso{Slug: slug, Nombre: idx.Nombre, Ficha: idx.Ficha, Entorno: entorno, Lenguajes: []Lenguaje{lenguajePorID(vi.Lenguaje)}}, vi.Niveles, vi.Partes)
		if err != nil {
			return nil, err
		}
		if v.Primero() == nil {
			return nil, fmt.Errorf("%s/indice.json: el lenguaje %q no tiene ningún reto", slug, vi.Lenguaje)
		}
		for id := range v.retos {
			if c.BuscarReto(id) != nil {
				return nil, fmt.Errorf("%s: reto repetido %s", slug, id)
			}
		}
		c.variantes = append(c.variantes, v)
	}
	return c, nil
}

// cargarNiveles lee los niveles y las partes de un curso, o de un lenguaje con niveles propios.
func cargarNiveles(fsys fs.FS, c *Curso, niveles []nivelIndice, partes []parteIndice) (*Curso, error) {
	slug := c.Slug
	c.retos = map[string]*Reto{}
	porID := make(map[string]*Nivel, len(niveles))
	for i, n := range niveles {
		if porID[n.ID] != nil {
			return nil, fmt.Errorf("%s/indice.json: nivel repetido %s", slug, n.ID)
		}
		nivel := &Nivel{ID: n.ID, Nombre: n.Nombre, Resumen: n.Resumen, Numero: i + 1}
		b, err := fs.ReadFile(fsys, slug+"/"+n.ID+".json")
		if err == nil {
			if err := json.Unmarshal(b, nivel); err != nil {
				return nil, fmt.Errorf("%s/%s.json: %w", slug, n.ID, err)
			}
			if nivel.ID != n.ID || nivel.Nombre != n.Nombre {
				return nil, fmt.Errorf("%s/%s.json: el id o el nombre no coinciden con indice.json", slug, n.ID)
			}
			if nivel.Resumen == "" {
				nivel.Resumen = n.Resumen
			}
		} else if !errors.Is(err, fs.ErrNotExist) {
			return nil, fmt.Errorf("%s/%s.json: %w", slug, n.ID, err)
		}
		for j, r := range nivel.Retos {
			if err := validar(c, nivel, r); err != nil {
				return nil, fmt.Errorf("%s/%s.json: %w", slug, n.ID, err)
			}
			if c.retos[r.ID] != nil {
				return nil, fmt.Errorf("%s: reto repetido %s", slug, r.ID)
			}
			r.Nivel, r.Indice = nivel, j
			c.retos[r.ID] = r
		}
		porID[n.ID] = nivel
		c.Niveles = append(c.Niveles, nivel)
	}
	if len(partes) > 0 {
		asignados := make(map[string]bool, len(c.Niveles))
		numeros := make(map[int]bool, len(partes))
		for _, p := range partes {
			if p.Numero < 1 || strings.TrimSpace(p.Nombre) == "" {
				return nil, fmt.Errorf("%s/indice.json: parte inválida (%d, %q)", slug, p.Numero, p.Nombre)
			}
			if numeros[p.Numero] {
				return nil, fmt.Errorf("%s/indice.json: número de parte repetido %d", slug, p.Numero)
			}
			numeros[p.Numero] = true
			if len(p.Niveles) == 0 {
				return nil, fmt.Errorf("%s/indice.json: la parte %d no tiene niveles", slug, p.Numero)
			}
			parte := &Parte{Numero: p.Numero, Nombre: p.Nombre, Resumen: p.Resumen, interruptor: p.Interruptor, motores: p.Motores}
			for _, id := range p.Motores {
				if !esMotor(id) {
					return nil, fmt.Errorf("%s/indice.json: la parte %d nombra el motor %q, que no existe", slug, p.Numero, id)
				}
			}
			for _, id := range p.Niveles {
				n := porID[id]
				if n == nil {
					return nil, fmt.Errorf("%s/indice.json: la parte %d nombra el nivel %s, que no existe en niveles", slug, p.Numero, id)
				}
				if asignados[id] {
					return nil, fmt.Errorf("%s/indice.json: el nivel %s está repetido en partes", slug, id)
				}
				asignados[id] = true
				n.Parte = p.Numero
				parte.Niveles = append(parte.Niveles, n)
			}
			c.Partes = append(c.Partes, parte)
		}
		for _, n := range c.Niveles {
			if !asignados[n.ID] {
				return nil, fmt.Errorf("%s/indice.json: el nivel %s no pertenece a ninguna parte", slug, n.ID)
			}
		}
	}
	return c, nil
}

func tieneEscenario(raw json.RawMessage) bool {
	limpio := bytes.TrimSpace(raw)
	return len(limpio) > 0 && !bytes.Equal(limpio, []byte("null"))
}

func validar(c *Curso, n *Nivel, r *Reto) error {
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
	if len(c.Lenguajes) > 0 {
		for _, l := range c.Lenguajes {
			vistos := map[string]bool{"main.py": true, "main.js": true}
			for _, a := range r.Archivos[l.ID] {
				if vistos[a.Nombre] || !nombreArchivo.MatchString(a.Nombre) || a.Codigo == "" {
					return fmt.Errorf("%s: archivo %q repetido, vacío o con un nombre que no vale en %s", r.ID, a.Nombre, l.Nombre)
				}
				vistos[a.Nombre] = true
			}
			for nombre, campo := range map[string]PorLenguaje{"explicacion": r.Explicacion, "tarea": r.Tarea, "pista": r.Pista, "inicial": r.Inicial} {
				if nombre == "inicial" && campo.Vacio(l.ID) {
					continue // editor vacío a propósito
				}
				if strings.TrimSpace(campo.Texto(l.ID)) == "" {
					return fmt.Errorf("%s: falta %s en %s", r.ID, nombre, l.Nombre)
				}
			}
		}
		return nil
	}
	campos := map[string]PorLenguaje{"explicacion": r.Explicacion, "tarea": r.Tarea, "pista": r.Pista}
	for nombre, campo := range campos {
		if strings.TrimSpace(campo.Texto("")) == "" {
			return fmt.Errorf("%s: falta %s", r.ID, nombre)
		}
	}
	if !tieneEscenario(r.Escenario) && !r.Inicial.TieneContenido() {
		return fmt.Errorf("%s: falta inicial", r.ID)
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
