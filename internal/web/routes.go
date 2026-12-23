package web

// Route es una ruta de aprendizaje (un curso). El orden de Rutas es el orden
// recomendado para alguien que empieza de cero.
type Route struct {
	Slug        string
	Name        string
	Summary     string // una frase: qué sabrás hacer al terminar
	IDPrefix    string // prefijo de los IDs de reto que se conservan de la app anterior
	Niveles     int    // cuántos niveles (retos) tendrá la ruta
	Flag        string // interruptor opcional propio del curso además de «aula»
	Status      string // "abierta" si se puede practicar ya; "pronto" si no (lo calcula Server.rutas)
	StatusLabel string
}

// rutaAbierta dice si una ruta se puede practicar: el aula encendida, el curso con retos y su interruptor si tiene.
func (s *Server) rutaAbierta(slug string) bool {
	c := s.cursos[slug]
	if !s.flags.On("aula") || c == nil || c.Primero() == nil {
		return false
	}
	for _, r := range Rutas {
		if r.Slug == slug && r.Flag != "" {
			return s.flags.On(r.Flag)
		}
	}
	return true
}

// rutas devuelve las rutas con su estado actual. El estado no se escribe a mano: sale del
// interruptor «aula» y de si el curso tiene retos, así nunca queda un texto viejo.
func (s *Server) rutas() []Route {
	out := make([]Route, len(Rutas))
	for i, r := range Rutas {
		r.Status, r.StatusLabel = "pronto", "Próximamente"
		if s.rutaAbierta(r.Slug) {
			r.Status, r.StatusLabel = "abierta", "Disponible"
		}
		out[i] = r
	}
	return out
}

// Rutas en orden pedagógico: primero pensar como programador, después construir,
// guardar datos, versionar, manejar el sistema, empaquetar y, al final, proteger.
var Rutas = []Route{
	{Slug: "programacion", Name: "Programación", Summary: "Escribe tus primeros programas: variables, decisiones, bucles y funciones.", IDPrefix: "LOG", Niveles: 18},
	{Slug: "web", Name: "Web: frontend y backend", Summary: "Construye una página y el servidor que le responde.", Niveles: 8, Flag: "entorno-web"},
	{Slug: "datos", Name: "Bases de datos", Summary: "Guarda y consulta información con SQL y NoSQL.", Niveles: 16, Flag: "entorno-sql"},
	{Slug: "git", Name: "Git", Summary: "Guarda versiones de tu trabajo y colabora sin perder nada.", Niveles: 9, Flag: "entorno-git"},
	{Slug: "linux", Name: "Linux", Summary: "Muévete por la terminal y entiende cómo funciona un servidor.", Niveles: 10, Flag: "entorno-linux"},
	{Slug: "docker", Name: "Docker", Summary: "Empaqueta una aplicación para que funcione igual en cualquier máquina.", IDPrefix: "DOCK", Niveles: 8, Flag: "entorno-docker"},
	{Slug: "seguridad", Name: "Ciberseguridad", Summary: "Aprende cómo se ataca un sistema para saber defenderlo.", Niveles: 16, Flag: "entorno-seguridad"},
}
