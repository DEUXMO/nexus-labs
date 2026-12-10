// Package guardrails reúne reglas del proyecto que se comprueban solas en cada cambio
// (skill deterministic-guardrails). Si una regla falla, el mensaje explica cómo arreglarlo.
package guardrails

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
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
	known := []string{"0001_base.sql"}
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
