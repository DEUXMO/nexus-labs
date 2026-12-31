package guardrails

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// Ejecuta scripts/limpiar-ramas.sh con un «gh» simulado donde todas las ramas ya están unidas.
func TestLimpiarRamas(t *testing.T) {
	for _, prog := range []string{"bash", "jq"} {
		if _, err := exec.LookPath(prog); err != nil {
			if os.Getenv("CI") != "" {
				t.Fatalf("falta %s en CI", prog)
			}
			t.Skipf("falta %s", prog)
		}
	}
	dir := t.TempDir()
	gh := `#!/usr/bin/env bash
case "$*" in
  *"-X DELETE"*) echo "$GH_TOKEN ${4##*/heads/}" >>"$(dirname "$0")/borradas" ;;
  *branches*) printf '%s abc\n' main develop Mario feat/x mario/tarea ;;
  *state=open*) echo 0 ;;
  *) echo '[{"number":7,"state":"closed","merged_at":"x","head":{"sha":"abc"},"base":{"ref":"develop"}}]' ;;
esac
`
	if err := os.WriteFile(filepath.Join(dir, "gh"), []byte(gh), 0o700); err != nil { //nolint:gosec // el simulador tiene que ser ejecutable
		t.Fatal(err)
	}
	correr := func(token string) (string, string) {
		cmd := exec.Command("bash", filepath.Join(repoRoot(t), "scripts", "limpiar-ramas.sh"))
		cmd.Env = append(os.Environ(), "PATH="+dir+string(os.PathListSeparator)+os.Getenv("PATH"), "REPO=D/r", "GH_TOKEN=robot", "UNIR_TOKEN="+token, "SOLO_REVISAR=")
		out, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("el script falló: %v\n%s", err, out)
		}
		b, _ := os.ReadFile(filepath.Join(dir, "borradas"))
		return string(out), string(b)
	}
	if out, borradas := correr(""); borradas != "" || !strings.Contains(out, "falta UNIR_TOKEN") {
		t.Errorf("sin token no debe borrar nada y debe decirlo:\n%s\n%s", out, borradas)
	}
	if _, borradas := correr("dueno"); borradas != "dueno feat/x\ndueno mario/tarea\n" {
		t.Errorf("debe borrar solo feat/x y mario/tarea, con el token del dueño; borró:\n%s", borradas)
	}
}
