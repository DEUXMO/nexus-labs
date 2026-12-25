package web

import (
	"context"
	"html/template"
	"net/http"
	"slices"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// opcionLenguaje es una tarjeta de «¿Con qué lenguaje quieres aprender?».
type opcionLenguaje struct {
	contenido.Lenguaje
	Codigo      string
	Detalle     string
	Descripcion string
	Archivo     string
	Ejemplo     []template.HTML // el mismo programa en cada lenguaje, línea a línea; es texto fijo de aquí abajo
	Puntos      []string
	Recomendado bool

	// Lo que cambia en el aula y en la portada. Un lenguaje nuevo se añade aquí, en la guía rápida (guias.go)
	// y en contenido.go; su botón «Empezar con…» necesita además una línea en app.css.
	Version  string // barra de estado del aula
	Orden    string // lo que se escribiría en una terminal de verdad para correr Archivo
	Espacios int    // sangría habitual
	Portada  string // su frase en la portada
	Hace     string // qué hace Ejemplo, si no es el mismo programa que los demás
	Salida   string // y lo que muestra en ese caso
	Pasos    string // título de su «Paso a paso», si lo tiene

	Niveles int // cuántos niveles propios tiene publicados; 0 si comparte los del curso
}

// fichaLenguaje es lo que la app sabe del lenguaje, o nil si el curso no tiene lenguajes.
func fichaLenguaje(id string) *opcionLenguaje {
	for i := range opcionesLenguaje {
		if opcionesLenguaje[i].ID == id {
			return &opcionesLenguaje[i]
		}
	}
	return nil
}

var opcionesLenguaje = []opcionLenguaje{
	{
		Lenguaje:    contenido.Lenguaje{ID: "py", Nombre: "Python"},
		Codigo:      "PY",
		Detalle:     "Python 3 · lectura directa",
		Descripcion: "Ideal si empiezas desde cero: sintaxis limpia y muy usada en automatización, datos y servidores.",
		Archivo:     "main.py",
		Ejemplo: []template.HTML{
			`nombre = <span class="muestra-cadena">"Ana"</span>`,
			`<span class="muestra-funcion">print</span>(<span class="muestra-cadena">"Hola,"</span>, nombre)`,
		},
		Puntos:      []string{"Menos símbolos al escribir: sin punto y coma ni llaves.", "Muy usado en datos, automatización, servidores e IA."},
		Recomendado: true,
		Version:     "Python 3",
		Pasos:       "Qué guardó Python después de cada línea.",
		Orden:       "python",
		Espacios:    4,
		Portada:     "Ideal para empezar desde cero, automatizar tareas y trabajar con datos.",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "js", Nombre: "JavaScript"},
		Codigo:      "JS",
		Detalle:     "JavaScript · lenguaje de la web",
		Descripcion: "El lenguaje que corre en todos los navegadores: da vida a páginas interactivas y también sirve en servidores.",
		Archivo:     "main.js",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">let</span> nombre = <span class="muestra-cadena">"Ana"</span>;`,
			`<span class="muestra-funcion">console.log</span>(<span class="muestra-cadena">"Hola, "</span> + nombre);`,
		},
		Puntos:   []string{"Sintaxis con llaves y punto y coma, estándar en la web.", "Muy usado en páginas web, aplicaciones y servidores."},
		Version:  "JavaScript",
		Orden:    "node",
		Espacios: 2,
		Portada:  "El lenguaje de la web: da vida a las páginas y también funciona en el servidor.",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "cob", Nombre: "COBOL"},
		Codigo:      "CB",
		Detalle:     "COBOL · un clásico de 1960",
		Descripcion: "El lenguaje de los bancos: se lee casi como frases en inglés y todavía mueve cajeros, seguros y gobiernos.",
		Archivo:     "main.cob",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">MOVE</span> <span class="muestra-cadena">"Ana"</span> <span class="muestra-funcion">TO</span> NOMBRE.`,
			`<span class="muestra-funcion">DISPLAY</span> <span class="muestra-cadena">"Hola, "</span> NOMBRE.`,
		},
		Puntos:   []string{"Cada dato ocupa un sitio exacto, como las casillas de un formulario.", "Muy usado en bancos, seguros y administración pública."},
		Version:  "COBOL",
		Orden:    "cobc -x -free -j",
		Espacios: 4,
		Portada:  "Un clásico que sigue moviendo bancos y seguros. Tiene sus propios niveles.",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "asm", Nombre: "Ensamblador"},
		Codigo:      "AS",
		Detalle:     "RISC-V · y lenguaje máquina",
		Descripcion: "Le hablas directo al procesador, sin nada en medio. Aprendes qué pasa por dentro cuando corre cualquier programa.",
		Archivo:     "main.s",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">li</span> a0, 5`,
			`<span class="muestra-funcion">addi</span> a0, a0, 3`,
		},
		Puntos:   []string{"Ves cada instrucción y el número en que se convierte.", "Muy usado en chips, aparatos y seguridad."},
		Version:  "RISC-V",
		Orden:    "as",
		Espacios: 4,
		Portada:  "Habla directo con el procesador, también en lenguaje máquina. Tiene sus propios niveles.",
		Hace:     "Suma 5 y 3",
		Salida:   "a0 = 8",
		Pasos:    "Cuánto vale cada registro después de cada línea.",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "c", Nombre: "C"},
		Codigo:      "C",
		Detalle:     "Desde 1972",
		Descripcion: "Con él se escriben sistemas operativos y los programas que llevan muchos aparatos. Tú decides el tipo de cada dato.",
		Archivo:     "main.c",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">char</span> nombre[] = <span class="muestra-cadena">"Ana"</span>;`,
			`<span class="muestra-funcion">printf</span>(<span class="muestra-cadena">"Hola, %s\n"</span>, nombre);`,
		},
		Puntos:   []string{"Entiendes qué guarda la memoria y cuánto cabe.", "Muy usado en sistemas operativos, aparatos y videojuegos."},
		Version:  "C17",
		Orden:    "gcc",
		Espacios: 4,
		Portada:  "La base de Linux y de muchos otros lenguajes. Tiene sus propios niveles.",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "lua", Nombre: "Lua"},
		Codigo:      "LU",
		Detalle:     "Lua 5.4 · videojuegos",
		Descripcion: "Pequeño y fácil de leer. Vive dentro de otros programas, sobre todo videojuegos: Roblox usa una versión propia de Lua.",
		Archivo:     "main.lua",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">local</span> nombre = <span class="muestra-cadena">"Ana"</span>`,
			`<span class="muestra-funcion">print</span>(<span class="muestra-cadena">"Hola, "</span> .. nombre)`,
		},
		Puntos:   []string{"Pocas reglas: ves resultados desde la primera línea.", "Muy usado para programar juegos y ampliar programas."},
		Version:  "Lua 5.4",
		Orden:    "lua",
		Espacios: 4,
		Portada:  "Sencillo y muy usado en videojuegos. Tiene sus propios niveles.",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "pro", Nombre: "Prolog"},
		Codigo:      "PL",
		Detalle:     "Desde 1972 · lógica",
		Descripcion: "No le das órdenes: le cuentas lo que sabes, le haces preguntas y él busca la respuesta.",
		Archivo:     "main.pl",
		Ejemplo: []template.HTML{
			`nombre(ana).`,
			`<span class="muestra-funcion">?-</span> nombre(Quien).`,
		},
		Puntos:   []string{"Piensas en qué es cierto, no en los pasos.", "Usado en inteligencia artificial y para resolver problemas con reglas."},
		Version:  "Prolog",
		Orden:    "swipl",
		Espacios: 4,
		Portada:  "Cuéntale hechos y pregúntale. Otra forma de pensar, con sus propios niveles.",
		Hace:     "Pregunta un nombre",
		Salida:   "Quien = ana",
	},
}

// lenguajeOfrecido busca un lenguaje del curso que el administrador tenga encendido; nil si no. Uno apagado es
// como si el alumno aún no hubiera escogido: se le pide otro, y su avance espera a que se vuelva a encender.
func (s *Server) lenguajeOfrecido(c *contenido.Curso, id string) *contenido.Lenguaje {
	l := c.BuscarLenguaje(id)
	if l == nil || !s.ajustes.LenguajeActivo(c.Slug, id) {
		return nil
	}
	return l
}

func (s *Server) lenguajesOfrecidos(c *contenido.Curso) []contenido.Lenguaje {
	return slices.DeleteFunc(c.Opciones(), func(l contenido.Lenguaje) bool { return !s.ajustes.LenguajeActivo(c.Slug, l.ID) })
}

// ofreceAmbos dice si están encendidos todos los lenguajes que comparten los niveles del curso.
func (s *Server) ofreceAmbos(c *contenido.Curso) bool {
	return !slices.ContainsFunc(c.Lenguajes, func(l contenido.Lenguaje) bool { return s.lenguajeOfrecido(c, l.ID) == nil })
}

// opcionesParaCurso devuelve las tarjetas de elección correspondientes a los lenguajes del curso.
func (s *Server) opcionesParaCurso(c *contenido.Curso) []opcionLenguaje {
	if !c.RequiereLenguaje() {
		return nil
	}
	opciones := s.lenguajesOfrecidos(c)
	out := make([]opcionLenguaje, 0, len(opciones))
	for _, l := range opciones {
		o := opcionLenguaje{Lenguaje: l, Codigo: strings.ToUpper(l.ID)}
		if ficha := fichaLenguaje(l.ID); ficha != nil {
			o = *ficha
		}
		if v := c.Variante(l.ID); v != nil {
			o.Niveles = len(v.Niveles)
		}
		out = append(out, o)
	}
	return out
}

// lenguajesPropios nombra en una frase los lenguajes que no comparten los niveles del curso.
type lenguajesPropios struct {
	Nombres string // «COBOL», «COBOL y C» o «COBOL, C y Lua»
	Tienen  string // «tiene» o «tienen»
}

func (s *Server) propiosDe(c *contenido.Curso) *lenguajesPropios {
	var n []string
	for _, v := range c.Variantes() {
		if l := v.Lenguajes[0]; s.lenguajeOfrecido(c, l.ID) != nil {
			n = append(n, l.Nombre)
		}
	}
	switch len(n) {
	case 0:
		return nil
	case 1:
		return &lenguajesPropios{n[0], "tiene"}
	}
	return &lenguajesPropios{strings.Join(n[:len(n)-1], ", ") + " y " + n[len(n)-1], "tienen"}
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

// claveVariante guarda aparte, por alumno y curso, el lenguaje con el que sigue ahora. La elección entre los
// lenguajes que comparten niveles (Python o JavaScript) queda siempre en su sitio, con el nombre del curso:
// así, quien prueba COBOL vuelve a su lenguaje y a su avance, y apagar COBOL no toca nada.
const claveVariante = ":ahora"

// lenguajeActivo es el lenguaje con el que el alumno sigue el curso ("" si aún no escogió).
func (s *Server) lenguajeActivo(ctx context.Context, usuarioID string, c *contenido.Curso) (string, error) {
	base, err := s.progreso.Lenguaje(ctx, usuarioID, c.Slug)
	if err != nil || len(c.Variantes()) == 0 {
		return base, err
	}
	ahora, err := s.progreso.Lenguaje(ctx, usuarioID, c.Slug+claveVariante)
	if err != nil {
		return "", err
	}
	// Con el lenguaje de siempre apagado, vale el que escogió mientras tanto. Al volver a encenderlo, sigue
	// con el suyo sin hacer nada.
	if c.Variante(ahora) != nil || (s.lenguajeOfrecido(c, base) == nil && s.lenguajeOfrecido(c, ahora) != nil) {
		return ahora, nil
	}
	return base, nil
}

// guardarLenguaje anota el lenguaje escogido. Quien llama comprueba antes si se puede cambiar.
func (s *Server) guardarLenguaje(ctx context.Context, usuarioID string, c *contenido.Curso, id string) error {
	if c.Variante(id) == nil {
		base, err := s.progreso.Lenguaje(ctx, usuarioID, c.Slug)
		if err != nil {
			return err
		}
		// Si el suyo está apagado, este es provisional: no se borra cuál era.
		if provisional := base != "" && base != id && s.lenguajeOfrecido(c, base) == nil && len(c.Variantes()) > 0; !provisional {
			if err := s.progreso.GuardarLenguaje(ctx, usuarioID, c.Slug, id); err != nil {
				return err
			}
		}
	}
	if len(c.Variantes()) == 0 {
		return nil
	}
	return s.progreso.GuardarLenguaje(ctx, usuarioID, c.Slug+claveVariante, id)
}

// cursosDe son los cursos tal como los ve el alumno: donde escogió un lenguaje con niveles propios, esos niveles.
func (s *Server) cursosDe(ctx context.Context, usuarioID string) (map[string]*contenido.Curso, error) {
	out := make(map[string]*contenido.Curso, len(s.cursos))
	for slug, c := range s.cursos {
		if len(c.Variantes()) > 0 {
			id, err := s.lenguajeActivo(ctx, usuarioID, c)
			if err != nil {
				return nil, err
			}
			if s.lenguajeOfrecido(c, id) != nil {
				c = c.Para(id)
			}
		}
		out[slug] = c
	}
	return out, nil
}

// lenguajesParaCambiar son los que el alumno puede escoger en vez del activo. Los que tienen niveles propios,
// siempre: su avance va aparte. Entre los que comparten niveles, solo antes del primer reto; después sigue
// con el que empezó (compartido, "" si nunca escogió uno).
func (s *Server) lenguajesParaCambiar(c *contenido.Curso, activo, compartido string, hechos map[string]bool) []contenido.Lenguaje {
	var out []contenido.Lenguaje
	for _, l := range s.lenguajesOfrecidos(c) {
		libre := c.Variante(l.ID) != nil || s.lenguajeOfrecido(c, compartido) == nil || l.ID == compartido || puedeCambiarLenguaje(c, hechos)
		if l.ID != activo && libre {
			out = append(out, l)
		}
	}
	return out
}

// puedeCambiarLenguaje dice si aún no hizo ningún reto de los niveles que comparten Python y JavaScript.
// Después, el lenguaje de esos niveles queda fijo.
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
	l := s.lenguajeOfrecido(c, r.PostFormValue("lenguaje"))
	if l == nil {
		http.Error(w, "Ese lenguaje no existe en esta ruta.", http.StatusBadRequest)
		return
	}
	if u == nil {
		s.elegirLenguajePrueba(w, r, c, p, l.ID)
		return
	}
	compartido, err := s.progreso.Lenguaje(r.Context(), u.ID, c.Slug)
	if err != nil {
		s.errorInterno(w, r, "leer lenguaje", err)
		return
	}
	if c.Variante(l.ID) == nil && compartido != l.ID && s.lenguajeOfrecido(c, compartido) != nil {
		hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
		if err != nil {
			s.errorInterno(w, r, "completados", err)
			return
		}
		if !puedeCambiarLenguaje(c, hechos) {
			// Mi cuenta explica por qué el lenguaje ya está fijo.
			http.Redirect(w, r, "/cuenta#lenguaje", http.StatusSeeOther)
			return
		}
	}
	if err := s.guardarLenguaje(r.Context(), u.ID, c, l.ID); err != nil {
		s.errorInterno(w, r, "guardar lenguaje", err)
		return
	}
	http.Redirect(w, r, "/aula/"+c.Slug, http.StatusSeeOther)
}
