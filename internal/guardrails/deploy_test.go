package guardrails

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// La publicación usa el entorno «produccion» (solo main) y el paso que instala dependencias de terceros
// no recibe ni el token de GitHub ni la dirección secreta de Render.
func TestDeployProtegeSecretos(t *testing.T) {
	b, err := os.ReadFile(filepath.Join(repoRoot(t), ".github", "workflows", "deploy.yml"))
	if err != nil {
		t.Fatal(err)
	}
	cabeza, pasos, ok := strings.Cut(string(b), "\n    steps:\n")
	if !ok {
		t.Fatal("deploy.yml no tiene pasos")
	}
	if !strings.Contains(cabeza, "\n    environment:\n      name: produccion\n") {
		t.Error("el trabajo desplegar debe usar el entorno produccion")
	}
	secreto := func(s string) bool {
		return strings.Contains(s, "secrets.") || strings.Contains(s, "github.token")
	}
	if secreto(cabeza) {
		t.Error("deploy.yml no debe dar secretos a todo el trabajo: solo a los pasos que los usan")
	}
	instala := 0
	for _, paso := range strings.Split(pasos, "\n      - ") {
		if strings.Contains(paso, "npm ci") || strings.Contains(paso, "npx ") {
			instala++
			if secreto(paso) {
				t.Error("el paso que ejecuta npm ci no debe recibir secretos")
			}
		}
		if strings.Contains(paso, "gh api") && !strings.Contains(paso, "GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}") {
			t.Errorf("un paso llama a GitHub sin GH_TOKEN: %.60q", paso)
		}
	}
	if instala != 1 {
		t.Errorf("se esperaba un paso con npm ci, hay %d", instala)
	}
}
