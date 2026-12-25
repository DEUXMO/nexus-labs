package fuentes

import "regexp"

// Fuente es un proyecto oficial cuya versión se vigila.
type Fuente struct {
	ID        string // no se cambia: es su clave en la base de datos
	Ruta      string // slug de la ruta que lo enseña
	Nombre    string
	Novedades string // página para que el administrador lea qué cambió

	url    string         // archivo oficial, pequeño y público, donde está escrita la versión
	patron *regexp.Regexp // el primer grupo es la versión
}

// Lista son las fuentes vigiladas. Se compara la versión y no la página entera: una página cambia casi cada
// semana por detalles que no afectan a los retos. El patrón guarda solo la parte de la versión que trae
// novedades (3.15 y no 3.15.3), para no avisar por cada corrección pequeña.
var Lista = []Fuente{
	{ID: "python", Ruta: "programacion", Nombre: "Python", Novedades: "https://docs.python.org/3/whatsnew/",
		url:    "https://raw.githubusercontent.com/docker-library/official-images/master/library/python",
		patron: regexp.MustCompile(`(?m)^SharedTags: [\d.]+, (\d+\.\d+), \d+, latest$`)},
	{ID: "typescript", Ruta: "programacion", Nombre: "TypeScript", Novedades: "https://www.typescriptlang.org/docs/handbook/release-notes/overview.html",
		url:    "https://registry.npmjs.org/typescript/latest",
		patron: regexp.MustCompile(`"version":"(\d+\.\d+)\.\d+"`)},
	{ID: "node", Ruta: "web", Nombre: "Node.js (versión estable)", Novedades: "https://nodejs.org/en/blog/release",
		url:    "https://nodejs.org/dist/index.json",
		patron: regexp.MustCompile(`"version":"v(\d+)\.[^{}]*"lts":"`)},
	{ID: "postgresql", Ruta: "datos", Nombre: "PostgreSQL", Novedades: "https://www.postgresql.org/docs/release/",
		url:    "https://raw.githubusercontent.com/docker-library/official-images/master/library/postgres",
		patron: regexp.MustCompile(`(?m)^Tags: [\d.]+, (\d+), latest,`)},
	{ID: "git", Ruta: "git", Nombre: "Git", Novedades: "https://github.com/git/git/tree/master/Documentation/RelNotes",
		url:    "https://raw.githubusercontent.com/git/git/master/GIT-VERSION-GEN",
		patron: regexp.MustCompile(`(?m)^DEF_VER=v(\d+\.\d+)`)},
	{ID: "coreutils", Ruta: "linux", Nombre: "Comandos básicos de Linux (GNU coreutils)", Novedades: "https://github.com/coreutils/coreutils/blob/master/NEWS",
		url:    "https://raw.githubusercontent.com/coreutils/coreutils/master/NEWS",
		patron: regexp.MustCompile(`(?m)^\* Noteworthy changes in release (\d+\.\d+)[\d.]* \([\d-]+\) \[stable\]`)},
	{ID: "docker", Ruta: "docker", Nombre: "Docker", Novedades: "https://docs.docker.com/engine/release-notes/",
		url:    "https://raw.githubusercontent.com/docker/docs/main/hugo.yaml",
		patron: regexp.MustCompile(`(?m)^\s*docker_ce_version: "(\d+)\.`)},
	{ID: "owasp", Ruta: "seguridad", Nombre: "OWASP Top 10", Novedades: "https://owasp.org/Top10/",
		url:    "https://raw.githubusercontent.com/OWASP/Top10/master/README.md",
		patron: regexp.MustCompile(`(?m)^#+ OWASP Top 10 (\d{4}) - RELEASED`)},
}
