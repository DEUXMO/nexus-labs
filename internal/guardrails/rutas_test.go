package guardrails

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// slugsDeRutas son las carpetas de internal/contenido que tienen su indice.json.
func slugsDeRutas(t *testing.T, root string) []string {
	t.Helper()
	indices, _ := filepath.Glob(filepath.Join(root, "internal", "contenido", "*", "indice.json"))
	if len(indices) < 8 {
		t.Fatalf("solo se encontraron %d rutas en internal/contenido", len(indices))
	}
	var out []string
	for _, f := range indices {
		out = append(out, filepath.Base(filepath.Dir(f)))
	}
	return out
}

// nombraRuta busca una ruta escrita a mano: el texto es su slug o una dirección suya (/rutas/git, /aula/git/GIT-1.1.1).
func nombraRuta(slugs []string) func(texto string) bool {
	re := regexp.MustCompile(`^(?:` + strings.Join(slugs, "|") + `)$|/(?:rutas|aula|constancias)/(?:` + strings.Join(slugs, "|") + `)\b`)
	return re.MatchString
}

var (
	textoEnPlantilla = regexp.MustCompile("\\{\\{[^}]*\\}\\}")
	entreComillas    = regexp.MustCompile("\"([^\"]*)\"|`([^`]*)`")
	bloqueIcono      = regexp.MustCompile(`(?s)\{\{define "icono-ruta"\}\}.*?\n\{\{end\}\}`)
	enlace           = regexp.MustCompile(`(?:href|action)="([^"]*)"`)
)

// rutasEnGo y rutasEnPlantilla devuelven los textos que nombran una ruta.
func rutasEnGo(archivo string, codigo []byte, nombra func(string) bool) ([]string, error) {
	f, err := parser.ParseFile(token.NewFileSet(), archivo, codigo, parser.SkipObjectResolution)
	if err != nil {
		return nil, err
	}
	var out []string
	ast.Inspect(f, func(n ast.Node) bool {
		if l, ok := n.(*ast.BasicLit); ok && l.Kind == token.STRING {
			if s, err := strconv.Unquote(l.Value); err == nil && nombra(s) {
				out = append(out, s)
			}
		}
		return true
	})
	return out, nil
}

func rutasEnPlantilla(html string, nombra func(string) bool) []string {
	var out []string
	mirar := func(s string) {
		if nombra(s) {
			out = append(out, s)
		}
	}
	for _, accion := range textoEnPlantilla.FindAllString(html, -1) {
		for _, m := range entreComillas.FindAllStringSubmatch(accion, -1) {
			mirar(m[1] + m[2])
		}
	}
	for _, m := range enlace.FindAllStringSubmatch(html, -1) {
		mirar(m[1])
	}
	return out
}

// Cada ruta es un paquete en internal/contenido/<ruta> y la parte web la lee de su ficha. Si un archivo de internal/web
// vuelve a nombrar una ruta, un curso nuevo volvería a tocar archivos comunes (docs/ARQUITECTURA.md).
func TestWebNoNombraRutas(t *testing.T) {
	root := repoRoot(t)
	nombra := nombraRuta(slugsDeRutas(t, root))
	web := filepath.Join(root, "internal", "web")
	revisados := 0
	err := filepath.WalkDir(web, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(web, p)
		if d.IsDir() {
			if rel == "static" {
				return filepath.SkipDir
			}
			return nil
		}
		b, err := os.ReadFile(p)
		if err != nil {
			return err
		}
		var hay []string
		switch {
		case strings.HasSuffix(p, "_test.go"), filepath.Base(p) == "traslado.go": // la app anterior solo tenía Programación y Docker
			return nil
		case strings.HasSuffix(p, ".go"):
			if hay, err = rutasEnGo(p, b, nombra); err != nil {
				return err
			}
		case strings.HasSuffix(p, ".html"): // el icono de cada ruta es diseño, no un dato
			hay = rutasEnPlantilla(bloqueIcono.ReplaceAllString(string(b), ""), nombra)
		default:
			return nil
		}
		revisados++
		if len(hay) > 0 {
			t.Errorf("internal/web/%s nombra una ruta a mano (%s): ponlo en la ficha de la ruta, internal/contenido/<ruta>/indice.json, y léelo de ahí", rel, strings.Join(hay, ", "))
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if revisados < 40 {
		t.Errorf("solo se revisaron %d archivos: ¿se movió internal/web?", revisados)
	}
}

// La regla ve lo que tiene que ver, y no confunde un entorno o una palabra suelta con una ruta.
func TestReglaDeRutasReconoceUnaListaAMano(t *testing.T) {
	nombra := nombraRuta([]string{"git", "docker"})
	for codigo, mal := range map[string]bool{
		`var x = map[string]string{"git": "Git"}`:  true,
		"var x = `/aula/git/GIT-1.1.1`":            true,
		`var x = "/rutas/docker#lenguaje"`:         true,
		`var x = "entorno-git"`:                    false,
		`var x = "/aula/" + slug // "git"`:         false,
		`var x = "Usa git para guardar versiones"`: false,
	} {
		hay, err := rutasEnGo("x.go", []byte("package x\n"+codigo), nombra)
		if err != nil || (len(hay) > 0) != mal {
			t.Errorf("%s: %v %v", codigo, hay, err)
		}
	}
	for html, mal := range map[string]bool{
		`{{if eq .Slug "git"}}x{{end}}`: true,
		`<a href="/rutas/docker">x</a>`: true,
		`<p class="git">"git"</p>`:      false,
		`<a href="/rutas/{{.Slug}}">`:   false,
	} {
		if hay := rutasEnPlantilla(html, nombra); (len(hay) > 0) != mal {
			t.Errorf("%s: %v", html, hay)
		}
	}
}

// El color es lo único que una ruta nueva necesita fuera de su carpeta: sin él, sus tarjetas salen sin color.
func TestCadaRutaTieneColor(t *testing.T) {
	root := repoRoot(t)
	b, err := os.ReadFile(filepath.Join(root, "internal", "web", "static", "css", "app.css"))
	if err != nil {
		t.Fatal(err)
	}
	for _, slug := range slugsDeRutas(t, root) {
		if !strings.Contains(string(b), `[data-ruta="`+slug+`"]`) || strings.Count(string(b), "--ruta-"+slug+":") < 2 {
			t.Errorf("a app.css le falta el color de la ruta %s: --ruta-%s en el tema oscuro y en el claro, y su línea [data-ruta=%q]", slug, slug, slug)
		}
	}
}
