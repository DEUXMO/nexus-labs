// Package guardrails reúne reglas del proyecto que se comprueban solas en cada cambio
// (skill deterministic-guardrails). Si una regla falla, el mensaje explica cómo arreglarlo.
package guardrails

import (
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/flags"
)

func repoRoot(t *testing.T) string {
	t.Helper()
	dir, _ := os.Getwd()
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			t.Fatal("no se encontró go.mod")
		}
		dir = parent
	}
}

func walk(t *testing.T, root string, fn func(path string, data []byte)) {
	t.Helper()
	skip := map[string]bool{".git": true, "node_modules": true, "bin": true, ".agents": true}
	err := filepath.WalkDir(root, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() && skip[d.Name()] {
			return filepath.SkipDir
		}
		if d.IsDir() || strings.HasSuffix(p, ".woff2") {
			return nil
		}
		b, err := os.ReadFile(p)
		if err != nil {
			return err
		}
		fn(p, b)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
}

// Sin estilos ni scripts en línea: la CSP los bloquearía y la página se rompería en producción.
func TestTemplatesHaveNoInlineCode(t *testing.T) {
	root := repoRoot(t)
	inlineScript := regexp.MustCompile(`<script(?:\s[^>]*)?>\s*[^<\s]`)
	inlineStyle := regexp.MustCompile(`(?i)<style|\sstyle="|\son[a-z]+="`)
	walk(t, filepath.Join(root, "internal", "web", "templates"), func(p string, b []byte) {
		s := string(b)
		if inlineScript.MatchString(s) {
			t.Errorf("%s: hay un <script> con código dentro. Muévelo a internal/web/static/js/", p)
		}
		if inlineStyle.MatchString(s) {
			t.Errorf("%s: hay style=, <style> u onclick=. Usa clases en app.css y JS en static/js/", p)
		}
	})
}

// Ningún secreto en el repositorio.
func TestNoSecretsCommitted(t *testing.T) {
	root := repoRoot(t)
	patterns := map[string]*regexp.Regexp{
		"clave privada":          regexp.MustCompile(`-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----`),
		"cuenta de servicio":     regexp.MustCompile(`"type":\s*"service_account"`),
		"URL con contraseña":     regexp.MustCompile(`postgres(?:ql)?://[^:\s/"']+:[^@\s"'$]{6,}@[a-z0-9.-]+\.(?:com|tech|io|net)`),
		"clave de API de Google": regexp.MustCompile(`AIza[0-9A-Za-z_-]{35}`),
	}
	walk(t, root, func(p string, b []byte) {
		for name, re := range patterns {
			if re.Match(b) {
				t.Errorf("%s parece contener un secreto (%s). Guárdalo en Secret Manager o en los secretos de GitHub", p, name)
			}
		}
	})
}

// Las migraciones publicadas no se editan: cada cambio de base va en un archivo nuevo.
// Esta prueba fija la lista; al añadir una migración nueva, se añade aquí también.
func TestMigrationsAreAppendOnly(t *testing.T) {
	root := repoRoot(t)
	entries, err := os.ReadDir(filepath.Join(root, "internal", "db", "migrations"))
	if err != nil {
		t.Fatal(err)
	}
	known := []string{"0001_base.sql", "0002_intentos_entrada.sql", "0003_recuperar_clave.sql", "0004_lenguaje_curso.sql"}
	var got []string
	for _, e := range entries {
		got = append(got, e.Name())
	}
	for i, k := range known {
		if i >= len(got) || got[i] != k {
			t.Fatalf("la migración %s falta o cambió de nombre. Nunca borres ni renombres una migración publicada", k)
		}
	}
	if len(got) != len(known) {
		t.Errorf("hay migraciones nuevas %v: añádelas a la lista known de esta prueba", got[len(known):])
	}
}

// Los IDs de la app anterior (LOG-n, DOCK-n) se conservan para poder migrar el progreso.
func TestLegacyPrefixesKept(t *testing.T) {
	root := repoRoot(t)
	b, err := os.ReadFile(filepath.Join(root, "internal", "web", "routes.go"))
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`IDPrefix: "LOG"`, `IDPrefix: "DOCK"`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("routes.go perdió %s: el progreso de la app anterior usa esos IDs", want)
		}
	}
}

// Cada interruptor tiene dueño, criterio de éxito y fecha de revisión (skill safe-shipping-feature-flags).
// Si la fecha pasó, la CI falla hasta decidir: encenderlo para todos y borrar el interruptor,
// retirar la función, o mover la fecha explicando por qué en el PR.
func TestFlagsHaveOwnerCriteriaAndReviewDate(t *testing.T) {
	hoy := time.Now().UTC().Truncate(24 * time.Hour)
	for nombre, f := range flags.Known {
		if strings.TrimSpace(f.Descripcion) == "" || strings.TrimSpace(f.Dueno) == "" || strings.TrimSpace(f.Criterio) == "" {
			t.Errorf("el interruptor %q necesita descripción, dueño y criterio de éxito", nombre)
		}
		fecha, err := time.Parse("2006-01-02", f.Revisar)
		if err != nil {
			t.Errorf("el interruptor %q necesita fecha de revisión AAAA-MM-DD, tiene %q", nombre, f.Revisar)
			continue
		}
		if fecha.Before(hoy) {
			t.Errorf("el interruptor %q pasó su fecha de revisión (%s): enciéndelo para todos y bórralo, retíralo o mueve la fecha explicando por qué", nombre, f.Revisar)
		}
	}
}

// El mapa de funciones nombra cada paquete Go: si alguien crea uno nuevo sin documentarlo,
// el siguiente agente no sabrá que existe ni qué rompe (skill autonomous-feedback-loop).
func TestFeatureMapMentionsEveryPackage(t *testing.T) {
	root := repoRoot(t)
	mapa, err := os.ReadFile(filepath.Join(root, "docs", "FEATURE_MAP.md"))
	if err != nil {
		t.Fatal("falta docs/FEATURE_MAP.md")
	}
	for _, dir := range []string{"internal", "cmd"} {
		entries, err := os.ReadDir(filepath.Join(root, dir))
		if err != nil {
			t.Fatal(err)
		}
		for _, e := range entries {
			if !e.IsDir() || e.Name() == "guardrails" {
				continue
			}
			ruta := dir + "/" + e.Name()
			if !strings.Contains(string(mapa), ruta) {
				t.Errorf("docs/FEATURE_MAP.md no menciona %s: añade su fila (qué hace, cómo se prueba, qué afecta)", ruta)
			}
		}
	}
}

// Las máquinas de GitHub van fijadas a una versión de Ubuntu. «ubuntu-latest» cambió a 26.04 sin aviso
// y rompió la instalación del navegador de pruebas (PR #8). Subir de versión es una decisión, en su PR.
func TestWorkflowsPinRunnerVersion(t *testing.T) {
	root := repoRoot(t)
	files, _ := filepath.Glob(filepath.Join(root, ".github", "workflows", "*.yml"))
	if len(files) == 0 {
		t.Fatal("no se encontraron workflows")
	}
	for _, f := range files {
		b, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(b), "ubuntu-latest") {
			t.Errorf("%s usa ubuntu-latest: fija la versión (por ejemplo ubuntu-24.04)", filepath.Base(f))
		}
	}
}

// Cuida los minutos gratuitos de GitHub Actions: nada de máquinas macOS/Windows (×10/×2),
// todos los flujos con tiempo límite (timeout-minutes) y sin duplicar push en todas las ramas + pull_request.
func TestWorkflowsStayWithinFreeBudget(t *testing.T) {
	root := repoRoot(t)
	files, _ := filepath.Glob(filepath.Join(root, ".github", "workflows", "*.yml"))
	if len(files) == 0 {
		t.Fatal("no se encontraron workflows")
	}
	expensiveRunner := regexp.MustCompile(`(?im)^\s*runs-on:.*(?:macos|windows)`)
	wildcardPush := regexp.MustCompile(`(?m)^\s*branches:\s*\[\s*['"]\*\*['"]\s*\]`)
	pullRequestEvent := regexp.MustCompile(`(?m)^\s*pull_request\s*:`)

	for _, f := range files {
		b, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		s := string(b)
		base := filepath.Base(f)
		if expensiveRunner.MatchString(s) {
			t.Errorf("%s usa un runner caro (macOS o Windows). Usa ubuntu-24.04 para mantener el gasto en $0", base)
		}
		if !strings.Contains(s, "timeout-minutes:") {
			t.Errorf("%s no tiene timeout-minutes: fija un tiempo máximo en cada job para evitar corridas colgadas", base)
		}
		if wildcardPush.MatchString(s) && pullRequestEvent.MatchString(s) {
			t.Errorf("%s combina push a todas las ramas (['**']) con pull_request y duplica corridas: limita push a [main]", base)
		}
	}
}

// Entornos aislados (docs/ENTORNOS.md): cada uno tiene su ficha, su interruptor y sus pruebas, y el resto
// del código solo conoce su página de entrada (entorno.html). Así un entorno se puede cambiar o retirar
// sin tocar el aula.
func TestEntornosAislados(t *testing.T) {
	root := repoRoot(t)
	dir := filepath.Join(root, "internal", "web", "static", "entornos")
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var nombres []string
	for _, e := range entries {
		if !e.IsDir() {
			t.Errorf("static/entornos/%s: aquí solo van carpetas, una por entorno", e.Name())
			continue
		}
		n := e.Name()
		nombres = append(nombres, n)
		ficha, err := os.ReadFile(filepath.Join(dir, n, "ficha.json"))
		if err != nil {
			t.Errorf("el entorno %s no tiene ficha.json", n)
			continue
		}
		var f struct {
			Nombre      string `json:"nombre"`
			Interruptor string `json:"interruptor"`
			Pagina      string `json:"pagina"`
		}
		if err := json.Unmarshal(ficha, &f); err != nil || f.Nombre != n || f.Pagina != "entorno.html" {
			t.Errorf("ficha.json de %s: nombre igual a la carpeta y pagina \"entorno.html\" (%v)", n, err)
		}
		if _, ok := flags.Known[f.Interruptor]; !ok || f.Interruptor != "entorno-"+n {
			t.Errorf("el entorno %s necesita el interruptor entorno-%s en internal/flags", n, n)
		}
		if _, err := os.Stat(filepath.Join(dir, n, "entorno.html")); err != nil {
			t.Errorf("el entorno %s no tiene entorno.html", n)
		}
		if _, err := os.Stat(filepath.Join(root, "tests", "entornos", n)); err != nil {
			t.Errorf("el entorno %s no tiene pruebas en tests/entornos/%s", n, n)
		}
	}
	// Fuera de su carpeta (y de sus pruebas), nadie usa sus archivos internos.
	interno := regexp.MustCompile(`entornos/([a-z0-9-]+)/([A-Za-z0-9._/-]+)`)
	walk(t, filepath.Join(root, "internal"), func(p string, b []byte) {
		rel, _ := filepath.Rel(root, p)
		rel = filepath.ToSlash(rel)
		for _, m := range interno.FindAllStringSubmatch(string(b), -1) {
			if strings.HasPrefix(rel, "internal/web/static/entornos/"+m[1]+"/") || strings.HasPrefix(rel, "internal/guardrails/") ||
				strings.HasSuffix(rel, "_test.go") || m[2] == "entorno.html" {
				continue
			}
			t.Errorf("%s usa %s, que es interno del entorno %s. Habla con él por mensajes (docs/ENTORNOS.md)", rel, m[0], m[1])
		}
		if strings.HasPrefix(rel, "internal/web/templates/") && strings.Contains(string(b), "allow-same-origin") {
			t.Errorf("%s: un entorno nunca lleva allow-same-origin (podría leer la sesión del alumno)", rel)
		}
	})
	if len(nombres) == 0 {
		t.Error("no hay ningún entorno: si se retiraron todos, borra también esta prueba")
	}
}
