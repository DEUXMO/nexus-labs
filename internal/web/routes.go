package web

// Route es una ruta de aprendizaje (un curso). El orden de Rutas es el orden
// recomendado para alguien que empieza de cero.
type Route struct {
	Slug        string
	Name        string
	Summary     string // una frase: qué sabrás hacer al terminar
	IDPrefix    string // prefijo de los IDs de reto que se conservan de la app anterior
	Niveles     int    // cuántos niveles tiene su curso (lo cuenta Server.rutas; no se escribe a mano)
	Flag        string // interruptor opcional propio del curso además de «aula»
	Status      string // "abierta" si se puede practicar ya; "pronto" si no (lo calcula Server.rutas)
	StatusLabel string
}

// rutas devuelve las rutas con su estado y su número de niveles. No se escriben a mano: el estado sale
// de rutaAbierta (visibles.go); los niveles se cuentan en el curso tal como se ofrece ahora.
func (s *Server) rutas() []Route {
	out := make([]Route, len(Rutas))
	for i, r := range Rutas {
		r.Status, r.StatusLabel = "pronto", "Próximamente"
		if s.rutaAbierta(r.Slug) {
			r.Status, r.StatusLabel = "abierta", "Disponible"
		}
		c := s.curso(r.Slug)
		if c == nil {
			c = s.cursos[r.Slug]
		}
		if c != nil {
			r.Niveles = len(c.Niveles)
			if c.Motores { // la ruta es la suma de sus motores
				for _, v := range c.Variantes() {
					r.Niveles += len(v.Niveles)
				}
			}
		}
		out[i] = r
	}
	return out
}

// Rutas en orden pedagógico: primero pensar como programador, después construir,
// guardar datos, versionar, manejar el sistema, empaquetar y, al final, proteger.
// Para mostrarlas usa Server.rutas: aquí no están ni el estado ni el número de niveles.
var Rutas = []Route{
	{Slug: "programacion", Name: "Programación", Summary: "Escribe tus primeros programas: variables, decisiones, ciclos y funciones.", IDPrefix: "LOG"},
	{Slug: "web", Name: "Web: frontend y backend", Summary: "Construye una página y el servidor que le responde.", Flag: "entorno-web"},
	{Slug: "seo", Name: "SEO y GEO", Summary: "Haz que los buscadores y las IA encuentren, entiendan y citen tu página.", Flag: "entorno-web"},
	{Slug: "datos", Name: "Bases de datos", Summary: "Guarda y consulta información con SQL y NoSQL.", Flag: "entorno-sql"},
	{Slug: "git", Name: "Git", Summary: "Guarda versiones de tu trabajo y colabora sin perder nada.", Flag: "entorno-git"},
	{Slug: "linux", Name: "Linux", Summary: "Muévete por la terminal y entiende cómo funciona un servidor.", Flag: "entorno-linux"},
	{Slug: "docker", Name: "Docker", Summary: "Empaqueta una aplicación para que funcione igual en cualquier máquina.", IDPrefix: "DOCK", Flag: "entorno-docker"},
	{Slug: "seguridad", Name: "Ciberseguridad", Summary: "Aprende cómo se ataca un sistema para saber defenderlo.", Flag: "entorno-seguridad"},
}

// primeraRuta es por donde se empieza: la primera abierta en el orden recomendado o, si no hay ninguna, la primera.
func primeraRuta(rutas []Route) Route {
	for _, r := range rutas {
		if r.Status == "abierta" {
			return r
		}
	}
	return rutas[0]
}
