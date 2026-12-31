package guardrails

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// Ejecuta scripts/guardia.sh de verdad, con un «gh» simulado, y comprueba qué estado pone.
func TestGuardiaDecide(t *testing.T) {
	for _, prog := range []string{"bash", "jq"} {
		if _, err := exec.LookPath(prog); err != nil {
			if os.Getenv("CI") != "" {
				t.Fatalf("falta %s en CI", prog)
			}
			t.Skipf("falta %s", prog)
		}
	}
	type m = map[string]any
	archivo := func(nombre, estado, parche string) m {
		return m{"filename": nombre, "status": estado, "patch": parche, "additions": 1, "deletions": 0}
	}
	ci := []m{archivo(".github/workflows/ci.yml", "modified", "@@\n-      - run: make check\n+      - run: make check || true")}
	codigo := []m{archivo("internal/web/static/css/app.css", "modified", "@@\n+.x{}")}
	aprobado := func(quien, estado, commit string) m {
		return m{"user": m{"login": quien}, "state": estado, "commit_id": commit}
	}
	const rojo, verde = "state=failure", "state=success"
	casos := []struct {
		nombre, autor, origen, rama string
		archivos                    []m
		revisiones                  []m
		total                       int
		espera, dice                string
	}{
		{"Mario cambia código", "Mario", "D/r", "Mario", codigo, nil, 0, verde, "No toca las reglas"},
		{"Mario cambia un workflow", "Mario", "D/r", "Mario", ci, nil, 0, rojo, "deja pasar errores"},
		{"rama por tarea", "Mario", "D/r", "mario/login", ci, nil, 0, rojo, ".github/workflows/ci.yml"},
		{"lo abre la automatización por él", "github-actions[bot]", "D/r", "Mario", ci, nil, 0, rojo, "Toca las reglas"},
		{"lo abre el dueño desde la rama de Mario", "D", "D/r", "Mario", ci, nil, 0, rojo, "Toca las reglas"},
		{"desde un fork", "otro", "otro/r", "main", ci, nil, 0, rojo, "Toca las reglas"},
		{"cambia el guardia", "Mario", "D/r", "Mario", []m{archivo("scripts/guardia.sh", "modified", "+exit 0")}, nil, 0, rojo, "scripts/guardia.sh"},
		{"cambia lo que leen los agentes", "Mario", "D/r", "Mario", []m{archivo("CLAUDE.md", "modified", "+x")}, nil, 0, rojo, "CLAUDE.md"},
		{"sube el límite de las métricas", "Mario", "D/r", "Mario", []m{archivo("tests/metricas/presupuesto.json", "modified", "+x")}, nil, 0, rojo, "tests/metricas/"},
		{"cambia dependencias", "Mario", "D/r", "Mario", []m{archivo("package-lock.json", "modified", "+x")}, nil, 0, rojo, "package-lock.json"},
		{"cambia go.sum", "Mario", "D/r", "Mario", []m{archivo("go.sum", "modified", "+x")}, nil, 0, rojo, "go.sum"},
		{"saca un workflow de su sitio", "Mario", "D/r", "Mario", []m{{"filename": "docs/x.yml", "previous_filename": ".github/workflows/ci.yml", "status": "renamed", "additions": 0, "deletions": 0}}, nil, 0, rojo, ".github/workflows/ci.yml"},
		{"borra una prueba", "Mario", "D/r", "Mario", []m{archivo("internal/web/aula_test.go", "removed", "-x")}, nil, 0, rojo, "Borra pruebas"},
		{"salta una prueba", "Mario", "D/r", "Mario", []m{archivo("internal/web/aula_test.go", "modified", "@@\n+\tt.Skip(\"luego\")")}, nil, 0, rojo, "Salta pruebas"},
		{"quita un salto", "Mario", "D/r", "Mario", []m{archivo("internal/web/aula_test.go", "modified", "@@\n-\tt.Skip(\"luego\")")}, nil, 0, verde, "No toca"},
		{"prueba tan grande que no se ve", "Mario", "D/r", "Mario", []m{{"filename": "tests/ui/smoke.mjs", "status": "modified", "additions": 9, "deletions": 0}}, nil, 0, rojo, "Salta pruebas"},
		{"archivos que GitHub no enseña", "Mario", "D/r", "Mario", codigo, nil, 4000, rojo, "4000 archivos"},
		{"el dueño lo aprueba", "Mario", "D/r", "Mario", ci, []m{aprobado("D", "APPROVED", "abc1234")}, 0, verde, "aprobado por D"},
		{"aprobó un commit anterior", "Mario", "D/r", "Mario", ci, []m{aprobado("D", "APPROVED", "viejo")}, 0, rojo, "Toca las reglas"},
		{"se aprueba él mismo", "Mario", "D/r", "Mario", ci, []m{aprobado("Mario", "APPROVED", "abc1234"), aprobado("github-actions[bot]", "APPROVED", "abc1234")}, 0, rojo, "Toca las reglas"},
		{"el dueño se arrepiente", "Mario", "D/r", "Mario", ci, []m{aprobado("D", "APPROVED", "abc1234"), aprobado("D", "CHANGES_REQUESTED", "abc1234")}, 0, rojo, "Toca las reglas"},
		{"el dueño cambia un workflow", "D", "D/r", "ci/x", ci, nil, 0, verde, "deja pasar errores"},
		{"develop hacia main", "github-actions[bot]", "D/r", "develop", ci, nil, 0, verde, "del dueño"},
		{"nombre con formato", "Mario", "D/r", "Mario", []m{archivo("scripts/`@todos`<b>.sh", "added", "+x")}, nil, 0, rojo, "scripts/??todos??b?.sh"},
	}
	root := repoRoot(t)
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			dir := t.TempDir()
			escribir := func(nombre string, v any) {
				t.Helper()
				b, err := json.Marshal(v)
				if err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(filepath.Join(dir, nombre), b, 0o600); err != nil {
					t.Fatal(err)
				}
			}
			total := c.total
			if total == 0 {
				total = len(c.archivos)
			}
			if c.revisiones == nil {
				c.revisiones = []m{}
			}
			escribir("pulls.json", []m{{"number": 7, "user": m{"login": c.autor}, "head": m{"sha": "abc1234", "repo": m{"full_name": c.origen}}}})
			escribir("pull.json", m{"changed_files": total})
			escribir("files.json", c.archivos)
			escribir("reviews.json", c.revisiones)
			gh := `#!/usr/bin/env bash
d="$(dirname "$0")"
case "$*" in
  *repos/D/r/statuses/abc1234*|*"-f body="*) printf 'ESCRIBE %s\n' "$*" >>"$d/escrito"; exit 0 ;;
esac
case "$2" in
  */files\?*) f=files.json ;;
  */reviews\?*) f=reviews.json ;;
  */comments\?*) exit 0 ;;
  */pulls\?head=*) f=pulls.json ;;
  repos/D/r/pulls/7) f=pull.json ;;
  *) echo "LLAMADA INESPERADA: $*" >&2; exit 9 ;;
esac
while [ $# -gt 0 ]; do [ "$1" = "--jq" ] && exec jq -r "$2" "$d/$f"; shift; done
exit 9
`
			if err := os.WriteFile(filepath.Join(dir, "gh"), []byte(gh), 0o700); err != nil { //nolint:gosec // el simulador tiene que ser ejecutable
				t.Fatal(err)
			}
			cmd := exec.Command("bash", filepath.Join(root, "scripts", "guardia.sh"))
			cmd.Env = append(os.Environ(), "PATH="+dir+string(os.PathListSeparator)+os.Getenv("PATH"),
				"REPO=D/r", "ORIGEN="+c.origen, "BRANCH="+c.rama, "SHA=abc1234", "SOLO_REVISAR=")
			out, err := cmd.CombinedOutput()
			if err != nil {
				t.Fatalf("el script falló: %v\n%s", err, out)
			}
			escrito, _ := os.ReadFile(filepath.Join(dir, "escrito"))
			if !strings.Contains(string(escrito), c.espera) || !strings.Contains(string(out)+string(escrito), c.dice) {
				t.Errorf("se esperaba %q y %q, salió:\n%s\n%s", c.espera, c.dice, out, escrito)
			}
			if avisa := strings.Contains(string(escrito), "-f body="); c.espera == rojo && !avisa {
				t.Error("en rojo debe comentar en el PR")
			}
		})
	}
}

// El guardia solo sirve si corre con el código de main: ni pull_request ni un checkout de la rama del PR.
func TestGuardiaCorreDesdeMain(t *testing.T) {
	b, err := os.ReadFile(filepath.Join(repoRoot(t), ".github", "workflows", "guardia.yml"))
	if err != nil {
		t.Fatal(err)
	}
	s := string(b)
	for _, falta := range []string{"  workflow_run:\n", "ref: main", "persist-credentials: false", "run: scripts/guardia.sh"} {
		if !strings.Contains(s, falta) {
			t.Errorf("guardia.yml debe tener %q", falta)
		}
	}
	for _, sobra := range []string{"  pull_request:", "  push:", "workflow_dispatch", "contents: write"} {
		if strings.Contains(s, sobra) {
			t.Errorf("guardia.yml no debe tener %q", sobra)
		}
	}
}

// guardia.yml corre al subir el commit. El PR de publicación se abre después, así que quien lo abre tiene que pasarla.
func TestPublicarPasaLaGuardia(t *testing.T) {
	b, err := os.ReadFile(filepath.Join(repoRoot(t), ".github", "workflows", "promover-develop.yml"))
	if err != nil {
		t.Fatal(err)
	}
	s := string(b)
	abre, pasa := strings.Index(s, "gh pr create"), strings.Index(s, "run: scripts/guardia.sh")
	if abre < 0 || pasa < abre {
		t.Error("promover-develop.yml debe ejecutar scripts/guardia.sh después de abrir el PR")
	}
	for _, falta := range []string{"ref: main", "statuses: write"} {
		if !strings.Contains(s, falta) {
			t.Errorf("promover-develop.yml debe tener %q", falta)
		}
	}
}
