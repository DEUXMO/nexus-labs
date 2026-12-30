package guardrails

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// Ejecuta scripts/unir-solo.sh de verdad, con un «gh» simulado y SOLO_REVISAR=1, y comprueba qué decide:
// solo se une hacia develop; todo lo delicado, y cualquier cosa hacia main, espera al dueño.
func TestUnirSoloDecide(t *testing.T) {
	for _, prog := range []string{"bash", "jq"} {
		if _, err := exec.LookPath(prog); err != nil {
			if os.Getenv("CI") != "" {
				t.Fatalf("falta %s en CI", prog)
			}
			t.Skipf("falta %s", prog)
		}
	}
	const (
		aula       = "internal/web/aula.go internal/web/templates/aula.html internal/web/static/js/aula.js"
		une        = "uniría el PR"
		delicada   = "zonas delicadas"
		altoRiesgo = "marcado como **Alto riesgo**"
		manual     = "no se unen solas"
		haciaOtra  = "**nada se une solo**"
	)
	casos := []struct {
		nombre, base, rama, archivos, tipo, espera string
		roja                                       bool
	}{
		{"aula hacia develop", "develop", "feat/x", aula, "Cambio visible para el alumno", une, false},
		{"aula hacia main", "main", "feat/x", aula, "Cambio visible para el alumno", haciaOtra, false},
		{"cambio sencillo hacia main", "main", "feat/x", "internal/web/static/css/app.css", "Mantenimiento verificable", haciaOtra, false},
		{"documento hacia main", "main", "docs/x", "docs/README.md", "Mantenimiento verificable", haciaOtra, false},
		{"otra base", "feat/y", "fix/x", "docs/README.md", "Mantenimiento verificable", haciaOtra, false},
		{"entorno de un reto", "develop", "feat/x", "internal/web/static/entornos/web/entorno.js", "Cambio visible para el alumno", une, false},
		{"aula con cuentas", "develop", "feat/x", aula + " internal/cuentas/cuentas.go", "Cambio visible para el alumno", delicada, false},
		{"base de datos", "develop", "feat/x", "internal/db/db.go", "Mantenimiento verificable", delicada, false},
		{"cabeceras", "develop", "feat/x", "internal/web/security.go", "Mantenimiento verificable", delicada, false},
		{"CSP de los entornos", "develop", "feat/x", "internal/web/entornos_registro.go", "Mantenimiento verificable", delicada, false},
		{"servidor de los entornos", "develop", "feat/x", "internal/web/entornos.go", "Mantenimiento verificable", delicada, false},
		{"nombre parecido", "develop", "feat/x", "internal/web/aula.go internal/web/admin.go", "Mantenimiento verificable", delicada, false},
		{"este script", "develop", "feat/x", "scripts/unir-solo.sh", "Mantenimiento verificable", delicada, false},
		{"instrucciones de los agentes", "develop", "feat/x", "internal/web/static/css/app.css CLAUDE.md", "Mantenimiento verificable", delicada, false},
		{"skills", "develop", "feat/x", ".agents/skills/nexus-mode/SKILL.md", "Mantenimiento verificable", delicada, false},
		{"límites de las métricas", "develop", "feat/x", "tests/metricas/presupuesto.json", "Mantenimiento verificable", delicada, false},
		{"dependencias", "develop", "feat/x", "package-lock.json", "Mantenimiento verificable", delicada, false},
		{"aula de alto riesgo", "develop", "feat/x", aula, "Alto riesgo", altoRiesgo, false},
		{"aula en rama de seguridad", "develop", "seguridad/x", aula, "Mantenimiento verificable", manual, false},
		{"develop hacia main", "main", "develop", "docs/README.md", "Cambio visible para el alumno", haciaOtra, false},
		{"aula con una revisión en rojo", "develop", "feat/x", aula, "Cambio visible para el alumno", "revisiones en rojo", true},
		{"rama de Mario", "develop", "Mario", aula, "Cambio visible para el alumno", "rama de un colaborador", false},
		{"rama de Mario en minúsculas", "develop", "mario/x", "docs/README.md", "Mantenimiento verificable", "rama de un colaborador", false},
		{"rama de Mario con zonas delicadas", "develop", "Mario", ".github/workflows/ci.yml", "Mantenimiento verificable", delicada, false},
	}
	root := repoRoot(t)
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			dir := t.TempDir()
			escribir := func(nombre string, v any, modo os.FileMode) {
				t.Helper()
				b, ok := v.(string)
				if !ok {
					j, err := json.Marshal(v)
					if err != nil {
						t.Fatal(err)
					}
					b = string(j)
				}
				if err := os.WriteFile(filepath.Join(dir, nombre), []byte(b), modo); err != nil {
					t.Fatal(err)
				}
			}
			type m = map[string]any
			escribir("pulls.json", []m{{
				"number": 7, "draft": false, "body": "- [x] **" + c.tipo + "**",
				"head": m{"sha": "abc1234", "repo": m{"full_name": "D/r"}}, "base": m{"ref": c.base},
			}}, 0o600)
			var archivos []m
			for _, a := range strings.Fields(c.archivos) {
				archivos = append(archivos, m{"filename": a})
			}
			escribir("files.json", archivos, 0o600)
			var revisiones []m
			for i, n := range []string{"Go (formato, vet, pruebas con PostgreSQL)", "Sin credenciales", "Pantallas (escritorio y móvil)",
				"Pantallas en Firefox y WebKit", "Imagen de producción", "medir"} {
				fin := "success"
				if c.roja && i == 2 {
					fin = "failure"
				}
				revisiones = append(revisiones, m{"id": i, "name": n, "status": "completed", "conclusion": fin})
			}
			escribir("checks.json", m{"check_runs": revisiones}, 0o600)
			// Cualquier llamada que no sea una de estas tres lecturas falla: el script no debe escribir nada.
			escribir("gh", `#!/usr/bin/env bash
case "$2" in
  */files\?*) f=files.json ;;
  */check-runs\?*) f=checks.json ;;
  */pulls\?head=*) f=pulls.json ;;
  *) echo "LLAMADA INESPERADA: $*"; exit 9 ;;
esac
while [ $# -gt 0 ]; do [ "$1" = "--jq" ] && exec jq -r "$2" "$(dirname "$0")/$f"; shift; done
exit 9
`, 0o700)
			cmd := exec.Command("bash", filepath.Join(root, "scripts", "unir-solo.sh"))
			cmd.Env = append(os.Environ(), "PATH="+dir+string(os.PathListSeparator)+os.Getenv("PATH"),
				"REPO=D/r", "BRANCH="+c.rama, "SHA=abc1234", "SOLO_REVISAR=1")
			out, err := cmd.CombinedOutput()
			if err != nil {
				t.Fatalf("el script falló: %v\n%s", err, out)
			}
			got := string(out)
			if !strings.Contains(got, c.espera) || (c.espera != une && strings.Contains(got, une)) {
				t.Errorf("se esperaba %q, salió:\n%s", c.espera, got)
			}
		})
	}
}
