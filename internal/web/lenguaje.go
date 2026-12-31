package web

import (
	"context"
	"html/template"
	"net/http"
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
	NombrePanel string // su nombre largo en /admin, si es distinto
	Recomendado bool

	// Lo que cambia en el aula y en la portada. Un lenguaje nuevo se añade aquí, en la guía rápida (contenido/programacion/guia.json)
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
	for _, fichas := range [][]opcionLenguaje{opcionesLenguaje, opcionesMotor} {
		for i := range fichas {
			if fichas[i].ID == id {
				return &fichas[i]
			}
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
		NombrePanel: "Ensamblador con lenguaje máquina",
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
	{
		Lenguaje:    contenido.Lenguaje{ID: "for", Nombre: "Forth"},
		Codigo:      "FO",
		Detalle:     "Desde 1970 · la pila",
		Descripcion: "Nació para mover telescopios. Apilas números y le enseñas palabras nuevas hasta que habla tu idioma.",
		Archivo:     "main.fs",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">:</span> doble 2 <span class="muestra-funcion">*</span> <span class="muestra-funcion">;</span>`,
			`4 doble <span class="muestra-funcion">.</span>`,
		},
		Puntos:   []string{"Ves cómo queda la pila después de cada línea.", "Usado en naves espaciales y en aparatos con muy poca memoria."},
		Version:  "Forth",
		Orden:    "gforth",
		Espacios: 2,
		Portada:  "Pequeño y muy distinto: todo pasa por una pila de números. Tiene sus propios niveles.",
		Hace:     "Calcula el doble",
		Salida:   "8",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "ftn", Nombre: "Fortran"},
		Codigo:      "FT",
		Detalle:     "Desde 1957 · ciencia",
		Descripcion: "El traductor de fórmulas. Calcula el clima, los aviones y los terremotos desde hace más de sesenta años.",
		Archivo:     "main.f90",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">integer</span> :: v(3) = [1, 2, 3]`,
			`<span class="muestra-funcion">print</span> *, v * 10`,
		},
		Puntos:   []string{"Una sola cuenta sirve para miles de números a la vez.", "Usado en clima, física e ingeniería."},
		Version:  "Fortran",
		Orden:    "gfortran",
		Espacios: 2,
		Portada:  "El de la ciencia: escribe fórmulas y calcula con miles de números a la vez. Tiene sus propios niveles.",
		Hace:     "Calcula tres a la vez",
		Salida:   "10 20 30",
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "ts", Nombre: "TypeScript"},
		Codigo:      "TS",
		Detalle:     "JavaScript con tipos",
		Descripcion: "Dices de qué tipo es cada dato, y él te avisa de los fallos antes de que los vea nadie.",
		Archivo:     "main.ts",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">const</span> nombre: <span class="muestra-funcion">string</span> = <span class="muestra-texto">'Ana'</span>;`,
			`console.<span class="muestra-funcion">log</span>(nombre);`,
		},
		Puntos:   []string{"Cada aviso dice la línea y cómo arreglarla.", "Muy usado en páginas y aplicaciones de empresas."},
		Version:  "TypeScript",
		Orden:    "tsx",
		Espacios: 2,
		Portada:  "JavaScript que avisa: encuentra los fallos antes de ejecutar el programa. Tiene sus propios niveles.",
		Hace:     "Con su tipo",
		Salida:   "Ana",
	},
}

// opcionesParaCurso devuelve las tarjetas de elección correspondientes a los lenguajes del curso.
func opcionesParaCurso(c *contenido.Curso) []opcionLenguaje {
	if !c.RequiereLenguaje() {
		return nil
	}
	opciones := c.Opciones()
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

// repartir separa los lenguajes que comparten los niveles del curso de los que tienen los suyos.
func repartir(opciones []opcionLenguaje) (base, propias []opcionLenguaje) {
	for _, o := range opciones {
		if o.Niveles == 0 {
			base = append(base, o)
		} else {
			propias = append(propias, o)
		}
	}
	return base, propias
}

// lenguajesPropios nombra en una frase los lenguajes que no comparten los niveles del curso.
type lenguajesPropios struct {
	Nombres string // «COBOL», «COBOL y C» o «COBOL, C y Lua»
	Tienen  string // «tiene» o «tienen»
}

func propiosDe(c *contenido.Curso) *lenguajesPropios {
	var n []contenido.Lenguaje
	for _, v := range c.Variantes() {
		n = append(n, v.Lenguajes[0])
	}
	switch len(n) {
	case 0:
		return nil
	case 1:
		return &lenguajesPropios{n[0].Nombre, "tiene"}
	}
	return &lenguajesPropios{nombrar(n), "tienen"}
}

// nombrar los une en una frase: «COBOL», «COBOL y C» o «COBOL, C y Lua».
func nombrar(ls []contenido.Lenguaje) string {
	n := make([]string, len(ls))
	for i, l := range ls {
		n[i] = l.Nombre
	}
	if len(n) < 2 {
		return strings.Join(n, "")
	}
	return strings.Join(n[:len(n)-1], ", ") + " y " + n[len(n)-1]
}

// cursosConLenguaje son los cursos abiertos (en el orden recomendado) que piden escoger lenguaje o motor.
func (s *Server) cursosConLenguaje() []*contenido.Curso {
	if !s.flags.On("aula") {
		return nil
	}
	var out []*contenido.Curso
	for _, r := range s.lista {
		if c := s.curso(r.Slug); s.rutaAbierta(r.Slug) && c.RequiereLenguaje() {
			out = append(out, c)
		}
	}
	return out
}

// claveVariante guarda aparte, por alumno y curso, el lenguaje con el que sigue ahora. La elección entre los
// lenguajes que comparten niveles (Python o JavaScript) queda siempre en su sitio, con el nombre del curso:
// así, quien prueba COBOL vuelve a su lenguaje y a su avance, y apagar un lenguaje no toca nada.
const claveVariante = ":ahora"

// lenguajeActivo es el lenguaje con el que el alumno sigue el curso ("" si aún no escogió, o si el suyo
// está desactivado y todavía no ha escogido otro mientras tanto).
func (s *Server) lenguajeActivo(ctx context.Context, usuarioID string, c *contenido.Curso) (string, error) {
	id, _, err := s.lenguajeDe(ctx, usuarioID, c)
	return id, err
}

// lenguajeDe es lenguajeActivo y, además, el lenguaje que tenía si está desactivado. c es el curso tal como
// se ofrece ahora. No borra ni cambia lo que escogió: al reactivar su lenguaje, sigue donde iba.
func (s *Server) lenguajeDe(ctx context.Context, usuarioID string, c *contenido.Curso) (string, *contenido.Lenguaje, error) {
	todos := s.cursos[c.Slug]
	if !todos.RequiereLenguaje() {
		return "", nil, nil
	}
	compartido, err := s.progreso.Lenguaje(ctx, usuarioID, c.Slug)
	if err != nil {
		return "", nil, err
	}
	ahora, err := s.progreso.Lenguaje(ctx, usuarioID, c.Slug+claveVariante)
	if err != nil {
		return "", nil, err
	}
	if todos.Motores && compartido == "" && ahora == "" {
		// Empezó antes de que se eligiera motor: sigue con el del último reto que hizo.
		if ahora, err = s.motorPorAvance(ctx, usuarioID, todos); err != nil {
			return "", nil, err
		}
		if todos.Variante(ahora) == nil {
			compartido = ahora
		}
	}
	switch {
	case todos.Variante(ahora) != nil: // sigue un lenguaje con niveles propios
		if c.Variante(ahora) != nil {
			return ahora, nil, nil
		}
		return "", todos.BuscarLenguaje(ahora), nil
	case compartido == "" || c.BuscarLenguaje(compartido) != nil:
		return compartido, nil, nil
	case c.BuscarLenguaje(ahora) != nil: // el suyo está desactivado y sigue con el otro mientras tanto
		return ahora, todos.BuscarLenguaje(compartido), nil
	}
	return "", todos.BuscarLenguaje(compartido), nil
}

// guardarLenguaje anota el lenguaje escogido. Quien llama comprueba antes si se puede cambiar.
func (s *Server) guardarLenguaje(ctx context.Context, usuarioID string, c *contenido.Curso, id string) error {
	if s.cursos[c.Slug].Variante(id) == nil {
		compartido, err := s.progreso.Lenguaje(ctx, usuarioID, c.Slug)
		if err != nil {
			return err
		}
		// Si el suyo está desactivado, el otro es solo «mientras tanto»: no se pierde cuál tenía.
		if compartido == "" || c.BuscarLenguaje(compartido) != nil {
			if err := s.progreso.GuardarLenguaje(ctx, usuarioID, c.Slug, id); err != nil {
				return err
			}
		}
	}
	return s.progreso.GuardarLenguaje(ctx, usuarioID, c.Slug+claveVariante, id)
}

// cursosDe son los cursos tal como los ve el alumno: donde escogió un lenguaje con niveles propios, esos niveles.
func (s *Server) cursosDe(ctx context.Context, usuarioID string) (map[string]*contenido.Curso, error) {
	out := make(map[string]*contenido.Curso, len(s.cursos))
	for slug, todos := range s.cursos {
		c := s.curso(slug)
		if c == nil {
			c = todos
		}
		if c.RequiereLenguaje() {
			id, err := s.lenguajeActivo(ctx, usuarioID, c)
			if err != nil {
				return nil, err
			}
			c = c.Para(id)
		}
		out[slug] = c
	}
	return out, nil
}

// lenguajesParaCambiar son los que el alumno puede escoger en vez del activo. Los que tienen niveles propios,
// siempre: su avance va aparte. Entre los que comparten niveles, solo antes del primer reto; después sigue
// con el que empezó (compartido, "" si nunca escogió uno), salvo que esté desactivado.
func lenguajesParaCambiar(c *contenido.Curso, activo, compartido string, hechos map[string]bool) []contenido.Lenguaje {
	var out []contenido.Lenguaje
	for _, l := range c.Opciones() {
		libre := c.Variante(l.ID) != nil || c.BuscarLenguaje(compartido) == nil || l.ID == compartido || puedeCambiarLenguaje(c, hechos)
		if l.ID != activo && libre {
			out = append(out, l)
		}
	}
	return out
}

// puedeCambiarLenguaje dice si aún no hizo ningún reto de los niveles que comparten Python y JavaScript.
// Después, el lenguaje de esos niveles queda fijo.
func puedeCambiarLenguaje(c *contenido.Curso, hechos map[string]bool) bool {
	if c.Motores { // la consulta es la misma en PostgreSQL y en MySQL
		return true
	}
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
	c := s.curso(slug)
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
	l := c.BuscarLenguaje(r.PostFormValue("lenguaje"))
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
	if c.Variante(l.ID) == nil && compartido != l.ID && c.BuscarLenguaje(compartido) != nil {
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
