package web

import (
	"context"
	"html/template"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// opcionesMotor son las fichas del catálogo de Bases de datos (interruptor «catalogo-datos»). Cada motor necesita
// además su línea en app.css, como los lenguajes.
var opcionesMotor = []opcionLenguaje{
	{
		Lenguaje:    contenido.Lenguaje{ID: "pg", Nombre: "PostgreSQL"},
		Codigo:      "PG",
		Detalle:     "Tablas · SQL",
		Descripcion: "Ideal si nunca has tocado una base de datos: guardas datos en tablas y los consultas con SQL.",
		Archivo:     "consulta.sql",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">SELECT</span> nombre <span class="muestra-funcion">FROM</span> alumnos`,
			`<span class="muestra-funcion">WHERE</span> id = 1;`,
		},
		Hace:        "Busca un alumno",
		Salida:      "Ana",
		Puntos:      []string{"Creas tus propias bases y tablas.", "Ves cómo busca el servidor con EXPLAIN."},
		Recomendado: true,
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "my", Nombre: "MySQL"},
		Codigo:      "MY",
		Detalle:     "Tablas · SQL",
		Descripcion: "El mismo SQL y los mismos niveles que PostgreSQL. Muy usado en páginas web y tiendas.",
		Archivo:     "consulta.sql",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">USE</span> academia_db;`,
			`<span class="muestra-funcion">SELECT</span> nombre <span class="muestra-funcion">FROM</span> alumnos <span class="muestra-funcion">WHERE</span> id = 1;`,
		},
		Hace:   "Elige la base y busca",
		Salida: "Ana",
		Puntos: []string{"Cambias de base con USE.", "Tu avance vale también en PostgreSQL."},
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "mongo", Nombre: "MongoDB"},
		Codigo:      "MG",
		Detalle:     "Documentos JSON",
		Descripcion: "Guarda cada cosa como un documento, sin tablas ni columnas fijas.",
		Archivo:     "consulta.js",
		Ejemplo: []template.HTML{
			`db.usuarios.<span class="muestra-funcion">find</span>(`,
			`  { pais: <span class="muestra-cadena">"Colombia"</span> })`,
		},
		Hace:   "Busca por país",
		Salida: "los usuarios de Colombia",
		Puntos: []string{"Un documento puede llevar listas y otros documentos dentro.", "Resumes miles de documentos por etapas."},
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "redis", Nombre: "Redis"},
		Codigo:      "RD",
		Detalle:     "Clave y valor · en memoria",
		Descripcion: "Guarda datos en memoria para responder al instante: sesiones, colas y rankings.",
		Archivo:     "comandos.redis",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">SET</span> saludo <span class="muestra-cadena">"Hola"</span>`,
			`<span class="muestra-funcion">GET</span> saludo`,
		},
		Hace:   "Guarda y lee una clave",
		Salida: "\"Hola\"",
		Puntos: []string{"Decides cuánto vive cada dato.", "Muy usado para que una página cargue más rápido."},
	},
	{
		Lenguaje:    contenido.Lenguaje{ID: "neo", Nombre: "Neo4j"},
		Codigo:      "NJ",
		Detalle:     "Grafos · Cypher",
		Descripcion: "Guarda cosas y cómo se conectan entre sí, como un mapa de relaciones.",
		Archivo:     "consulta.cypher",
		Ejemplo: []template.HTML{
			`<span class="muestra-funcion">MATCH</span> (e:Estudiante)`,
			`<span class="muestra-funcion">RETURN</span> e.nombre`,
		},
		Hace:   "Busca los estudiantes",
		Salida: "un nombre por estudiante",
		Puntos: []string{"Ves el resultado dibujado.", "Sirve para recomendar y para encontrar caminos."},
	},
}

// motorPorAvance es el motor del último reto que el alumno hizo en el curso, o «» si no ha hecho ninguno.
func (s *Server) motorPorAvance(ctx context.Context, usuarioID string, c *contenido.Curso) (string, error) {
	historial, err := s.progreso.Historial(ctx, usuarioID)
	if err != nil {
		return "", err
	}
	for _, h := range historial { // del más nuevo al más viejo
		if r := c.BuscarReto(h.Reto); r != nil {
			return c.MotorDe(r, ""), nil
		}
	}
	return "", nil
}
