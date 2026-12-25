package guardrails

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// Cada acción de terceros va fijada a un commit exacto: una etiqueta (v5) la puede mover su autor, o
// quien le robe la cuenta, y ejecutar código distinto con los permisos de nuestros workflows.
// Tampoco se usa pull_request_target, que da permisos de escritura a los PR de desconocidos.
func TestAccionesFijadas(t *testing.T) {
	archivos, err := filepath.Glob(filepath.Join(repoRoot(t), ".github", "workflows", "*.y*ml"))
	if err != nil || len(archivos) == 0 {
		t.Fatalf("no encuentro los workflows: %v", err)
	}
	uses := regexp.MustCompile(`^\s*(?:-\s+)?uses:\s*(\S+)`)
	fijada := regexp.MustCompile(`^[\w./-]+@[0-9a-f]{40}$`)
	vistas := 0
	for _, f := range archivos {
		b, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		for i, linea := range strings.Split(string(b), "\n") {
			if strings.HasPrefix(strings.TrimSpace(linea), "#") {
				continue
			}
			if strings.Contains(linea, "pull_request_target") {
				t.Errorf("%s:%d usa pull_request_target", filepath.Base(f), i+1)
			}
			m := uses.FindStringSubmatch(linea)
			if m == nil || strings.HasPrefix(m[1], "./") {
				continue
			}
			vistas++
			if !fijada.MatchString(m[1]) {
				t.Errorf("%s:%d: fija %s a un commit exacto (y anota la versión en un comentario)", filepath.Base(f), i+1, m[1])
			}
		}
	}
	if vistas == 0 {
		t.Error("no se encontró ninguna acción: la prueba no está mirando donde debe")
	}
}
