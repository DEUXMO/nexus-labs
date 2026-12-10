package web

// Route es una ruta de aprendizaje (un curso). El orden de Rutas es el orden
// recomendado para alguien que empieza de cero.
type Route struct {
	Slug        string
	Name        string
	Summary     string // una frase: qué sabrás hacer al terminar
	IDPrefix    string // prefijo de los IDs de reto que se conservan de la app anterior
	Niveles     int    // cuántos niveles (retos) tendrá la ruta
	Status      string // "pronto" hasta que su fase esté lista
	StatusLabel string
}

// Rutas en orden pedagógico: primero pensar como programador, después construir,
// guardar datos, versionar, manejar el sistema, empaquetar y, al final, proteger.
var Rutas = []Route{
	{Slug: "programacion", Name: "Programación", Summary: "Escribe tus primeros programas: variables, decisiones, bucles y funciones.", IDPrefix: "LOG", Niveles: 18, Status: "pronto", StatusLabel: "Llega en la fase 2"},
	{Slug: "web", Name: "Web: frontend y backend", Summary: "Construye una página y el servidor que le responde.", Niveles: 22, Status: "pronto", StatusLabel: "Próximamente"},
	{Slug: "datos", Name: "Bases de datos", Summary: "Guarda y consulta información con SQL y NoSQL.", Niveles: 20, Status: "pronto", StatusLabel: "Próximamente"},
	{Slug: "git", Name: "Git", Summary: "Guarda versiones de tu trabajo y colabora sin perder nada.", Niveles: 9, Status: "pronto", StatusLabel: "Próximamente"},
	{Slug: "linux", Name: "Linux", Summary: "Muévete por la terminal y entiende cómo funciona un servidor.", Niveles: 10, Status: "pronto", StatusLabel: "Próximamente"},
	{Slug: "docker", Name: "Docker", Summary: "Empaqueta una aplicación para que funcione igual en cualquier máquina.", IDPrefix: "DOCK", Niveles: 8, Status: "pronto", StatusLabel: "Próximamente"},
	{Slug: "seguridad", Name: "Ciberseguridad", Summary: "Aprende cómo se ataca un sistema para saber defenderlo.", Niveles: 27, Status: "pronto", StatusLabel: "Próximamente"},
}
