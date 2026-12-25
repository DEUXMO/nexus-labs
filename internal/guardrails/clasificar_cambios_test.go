package guardrails

import (
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// Ejecuta scripts/clasificar-cambios.sh de verdad: solo la aplicación y las automatizaciones suben a main;
// las instrucciones de agentes, los documentos, las maquetas y las pruebas esperan en develop.
func TestClasificarCambios(t *testing.T) {
	root := repoRoot(t)
	leer := func(partes ...string) string {
		b, err := os.ReadFile(filepath.Join(append([]string{root}, partes...)...))
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}

	// Lo que «se publica» debe significar lo mismo en los tres sitios.
	filtro := regexp.MustCompile(`DESPLEGABLES="\$\(printf '%s\\n' "\$\w+" \| (.*) \|\| true\)"`)
	quiere := filtro.FindStringSubmatch(leer("scripts", "clasificar-cambios.sh"))
	if quiere == nil {
		t.Fatal("scripts/clasificar-cambios.sh no define DESPLEGABLES")
	}
	for _, ruta := range [][]string{{"scripts", "unir-solo.sh"}, {".github", "workflows", "deploy.yml"}} {
		if got := filtro.FindStringSubmatch(leer(ruta...)); got == nil || got[1] != quiere[1] {
			t.Errorf("DESPLEGABLES en %s no coincide con scripts/clasificar-cambios.sh", filepath.Join(ruta...))
		}
	}
	if !strings.Contains(leer(".github", "workflows", "promover-develop.yml"), "scripts/clasificar-cambios.sh") {
		t.Error("promover-develop.yml debe clasificar con scripts/clasificar-cambios.sh")
	}

	if _, err := exec.LookPath("bash"); err != nil {
		if os.Getenv("CI") != "" {
			t.Fatal("falta bash en CI")
		}
		t.Skip("falta bash")
	}
	for _, c := range []struct{ nombre, archivos, espera string }{
		{"PR 78: solo instrucciones", "AGENTS.md CLAUDE.md docs/sesiones/2026-12-25-relevo-entre-agentes.md", "documentos"},
		{"maquetas", "docs/diseno/13-x/1-inicio.png docs/diseno/13-x/fuente/1-inicio.html docs/diseno/README.md", "documentos"},
		{"skills", ".agents/skills/nexus-mode/SKILL.md", "documentos"},
		{"solo pruebas", "internal/web/aula_test.go internal/guardrails/guardrails_test.go tests/ui/smoke.mjs", "documentos"},
		{"sin archivos", "", "documentos"},
		{"nombre parecido", "docs/internal/x.md docs/Dockerfile.md", "documentos"},
		{"pantalla", "internal/web/templates/aula.html", "aplicacion"},
		{"servidor", "cmd/server/main.go", "aplicacion"},
		{"dependencias", "go.sum", "aplicacion"},
		{"imagen", "Dockerfile", "aplicacion"},
		{"configuración de Render", "render.yaml", "aplicacion"},
		{"flujo de GitHub", ".github/workflows/ci.yml", "automatizacion"},
		{"script", "scripts/unir-solo.sh", "automatizacion"},
		{"documentos y script", "AGENTS.md scripts/unir-solo.sh", "automatizacion"},
		{"mezcla de todo", "AGENTS.md docs/README.md scripts/unir-solo.sh internal/web/ruta.go", "aplicacion"},
	} {
		t.Run(c.nombre, func(t *testing.T) {
			cmd := exec.Command("bash", "scripts/clasificar-cambios.sh")
			cmd.Dir = root
			cmd.Stdin = strings.NewReader(strings.ReplaceAll(c.archivos, " ", "\n"))
			out, err := cmd.CombinedOutput()
			if err != nil {
				t.Fatalf("el script falló: %v\n%s", err, out)
			}
			if got := strings.TrimSpace(string(out)); got != c.espera {
				t.Errorf("se esperaba %q, salió %q", c.espera, got)
			}
		})
	}
}
