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
		// Un enlace a una carpeta (.claude/skills) no tiene contenido propio que leer.
		if d.Type()&os.ModeSymlink != 0 {
			if destino, err := os.Stat(p); err == nil && destino.IsDir() {
				return nil
			}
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
	inlineScript := regexp.MustCompile(`(?i)<script(?:\s[^>]*)?>\s*[^<\s]`)
	jsonLD := regexp.MustCompile(`<script type="application/ld\+json">\{\{\.\}\}</script>`)
	inlineStyle := regexp.MustCompile(`(?i)<style|\sstyle\s*=|\son[a-z]+\s*=|href\s*=\s*["']?\s*javascript:`)
	revisar := func(p string, b []byte) {
		s := string(b)
		// Los bloques de datos JSON-LD no se ejecutan y la CSP no los bloquea; solo pueden llevar {{.}}.
		s = jsonLD.ReplaceAllString(s, "")
		if inlineScript.MatchString(s) {
			t.Errorf("%s: hay un <script> con código dentro. Muévelo a un archivo .js externo", p)
		}
		if inlineStyle.MatchString(s) {
			t.Errorf("%s: hay style=, <style>, on*= o javascript:. Usa CSS y JS externos", p)
		}
	}
	walk(t, filepath.Join(root, "internal", "web", "templates"), revisar)
	walk(t, filepath.Join(root, "internal", "web", "static", "entornos"), func(p string, b []byte) {
		rel := filepath.ToSlash(p)
		if strings.Contains(rel, "/pyodide-") || !strings.HasSuffix(p, ".html") {
			return
		}
		revisar(p, b)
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
		"clave de Brevo":         regexp.MustCompile(`xkeysib-[0-9A-Za-z-]{20,}`),
		"token de GitHub":        regexp.MustCompile(`(?:gh[pousr]_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]{20,})`),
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
	known := []string{"0001_base.sql", "0002_intentos_entrada.sql", "0003_recuperar_clave.sql", "0004_lenguaje_curso.sql", "0005_roles.sql", "0006_mas_lenguajes.sql", "0007_visibilidad.sql", "0008_actividad_cuentas.sql", "0009_fuentes_oficiales.sql"}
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
			PerfilCSP   string `json:"perfil_csp"`
		}
		if err := json.Unmarshal(ficha, &f); err != nil || f.Nombre != n || f.Pagina != "entorno.html" {
			t.Errorf("ficha.json de %s: nombre igual a la carpeta y pagina \"entorno.html\" (%v)", n, err)
		}
		switch f.PerfilCSP {
		case "estricto", "worker-wasm", "preview-web":
		default:
			t.Errorf("ficha.json de %s: perfil_csp debe ser \"estricto\", \"worker-wasm\" o \"preview-web\", tiene %q", n, f.PerfilCSP)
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
	iframeTag := regexp.MustCompile(`(?i)<iframe\b[^>]*>`)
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
		esHTMLEntorno := strings.HasPrefix(rel, "internal/web/static/entornos/") && strings.HasSuffix(rel, ".html") && !strings.Contains(rel, "/pyodide-")
		if strings.HasPrefix(rel, "internal/web/templates/") || esHTMLEntorno {
			for _, tag := range iframeTag.FindAllString(string(b), -1) {
				if !strings.Contains(tag, `sandbox="allow-scripts"`) {
					t.Errorf("%s: todo <iframe> debe aislarse con sandbox=\"allow-scripts\" (%s)", rel, tag)
				}
			}
		}
		if !strings.Contains(rel, "/pyodide-") {
			switch {
			case strings.HasPrefix(rel, "internal/web/templates/") && strings.Contains(string(b), "allow-same-origin"):
				t.Errorf("%s: un entorno nunca lleva allow-same-origin (podría leer la sesión del alumno)", rel)
			case strings.HasPrefix(rel, "internal/web/static/") && strings.HasSuffix(rel, ".html") && strings.Contains(string(b), "allow-same-origin"):
				t.Errorf("%s: no puede incluir allow-same-origin", rel)
			case strings.HasPrefix(rel, "internal/web/static/") && strings.HasSuffix(rel, ".js") && strings.Contains(sinComentariosJS(string(b)), "allow-same-origin"):
				t.Errorf("%s: el código JS no puede configurar allow-same-origin", rel)
			}
		}
	})
	aulaJS, err := os.ReadFile(filepath.Join(root, "internal", "web", "static", "js", "aula.js"))
	if err != nil {
		t.Fatal(err)
	}
	aulaLimpio := sinComentariosJS(string(aulaJS))
	tieneOrigen := strings.Contains(aulaLimpio, "e.origin !== 'null'") || strings.Contains(aulaLimpio, `e.origin !== "null"`) ||
		strings.Contains(aulaLimpio, "e.origin === 'null'") || strings.Contains(aulaLimpio, `e.origin === "null"`)
	if !strings.Contains(aulaLimpio, "e.source") || !tieneOrigen {
		t.Error("internal/web/static/js/aula.js debe validar e.source y e.origin === 'null' (o !== 'null') al recibir postMessage")
	}
	if len(nombres) == 0 {
		t.Error("no hay ningún entorno: si se retiraron todos, borra también esta prueba")
	}
}

func esIdentificadorJS(c byte) bool {
	return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '$'
}

func palabraPermiteRegex(w string) bool {
	switch w {
	case "return", "case", "typeof", "void", "delete", "in", "instanceof", "of", "throw", "new", "else", "do", "await", "yield":
		return true
	}
	return false
}

func sinComentariosJS(s string) string {
	var out strings.Builder
	out.Grow(len(s))
	var cita byte
	puedeSerRegex := true
	for i := 0; i < len(s); i++ {
		c := s[i]
		if cita != 0 {
			out.WriteByte(c)
			if c == '\\' && i+1 < len(s) {
				i++
				out.WriteByte(s[i])
			} else if c == cita {
				cita = 0
				puedeSerRegex = false
			}
			continue
		}
		if c == ' ' || c == '\t' || c == '\n' || c == '\r' {
			out.WriteByte(c)
			continue
		}
		if c == '\'' || c == '"' || c == '`' {
			cita = c
			out.WriteByte(c)
			continue
		}
		if c == '/' && i+1 < len(s) {
			if s[i+1] == '/' {
				i += 2
				for i < len(s) && s[i] != '\n' {
					i++
				}
				if i < len(s) {
					out.WriteByte('\n')
				}
				continue
			}
			if s[i+1] == '*' {
				i += 2
				for i+1 < len(s) && !(s[i] == '*' && s[i+1] == '/') {
					i++
				}
				i++
				continue
			}
			if puedeSerRegex {
				out.WriteByte(c)
				enClase := false
				for i+1 < len(s) {
					i++
					rc := s[i]
					out.WriteByte(rc)
					if rc == '\n' || rc == '\r' {
						break
					}
					if rc == '\\' && i+1 < len(s) {
						i++
						out.WriteByte(s[i])
						continue
					}
					if rc == '[' {
						enClase = true
					} else if rc == ']' && enClase {
						enClase = false
					} else if rc == '/' && !enClase {
						break
					}
				}
				puedeSerRegex = false
				continue
			}
		}
		if esIdentificadorJS(c) {
			start := i
			for i+1 < len(s) && esIdentificadorJS(s[i+1]) {
				i++
			}
			palabra := s[start : i+1]
			out.WriteString(palabra)
			puedeSerRegex = palabraPermiteRegex(palabra)
			continue
		}
		out.WriteByte(c)
		puedeSerRegex = strings.IndexByte("=([,{}:;!&|?+-*%^~><}", c) >= 0 || c == '/'
	}
	return out.String()
}

func TestSinComentariosJS(t *testing.T) {
	casos := []struct {
		nombre  string
		entrada string
		quiere  bool
	}{
		{
			nombre:  "regex con backtick impar antes de URL",
			entrada: "s.replace(/\\*\\*|`/g, '');\nvar u = \"https://ejemplo\"; var x = \"allow-same-origin\";\n",
			quiere:  true,
		},
		{
			nombre:  "regex con comilla simple impar antes de URL",
			entrada: "s.replace(/'/g, '');\nvar u = \"https://ejemplo\"; var x = \"allow-same-origin\";\n",
			quiere:  true,
		},
		{
			nombre:  "comentarios de linea y bloque eliminados",
			entrada: "// allow-same-origin\n/* allow-same-origin */\nvar ok = 1;\n",
			quiere:  false,
		},
		{
			nombre:  "division aritmetica antes de comentario",
			entrada: "var z = a / b / c; // allow-same-origin\n",
			quiere:  false,
		},
	}
	for _, c := range casos {
		got := sinComentariosJS(c.entrada)
		tiene := strings.Contains(got, "allow-same-origin")
		if tiene != c.quiere {
			t.Errorf("%s: tiene allow-same-origin = %v, se esperaba %v (salida: %q)", c.nombre, tiene, c.quiere, got)
		}
	}
}

// Las zonas delicadas de scripts/unir-solo.sh deben cubrir la seguridad real y apuntar a rutas
// existentes (un error de nombre aquí dejaría que un PR sensible se una solo).
func TestAutoMergeDelicatePathsCoverSecurity(t *testing.T) {
	root := repoRoot(t)
	b, err := os.ReadFile(filepath.Join(root, "scripts", "unir-solo.sh"))
	if err != nil {
		t.Fatal(err)
	}
	m := regexp.MustCompile(`(?m)^DELICADAS='([^']+)'`).FindSubmatch(b)
	if len(m) < 2 {
		t.Fatal("scripts/unir-solo.sh no define DELICADAS='...'")
	}
	patron := string(m[1])
	re, err := regexp.Compile(patron)
	if err != nil {
		t.Fatalf("DELICADAS en scripts/unir-solo.sh no compila: %v", err)
	}

	sensibles := []string{
		".github/workflows/deploy.yml",
		"docs/diseno/README.md",
		"internal/db/migrations/0001_base.sql",
		"internal/cuentas/cuentas.go",
		"internal/correo/correo.go",
		"internal/guardrails/guardrails_test.go",
		"internal/web/security.go",
		"internal/flags/flags.go",
		"internal/web/aula.go",
		"internal/web/routes.go",
		"internal/web/templates/aula.html",
		"internal/web/static/js/aula.js",
		"internal/web/entornos.go",
		"internal/web/entornos_registro.go",
		"internal/web/server.go",
		"internal/web/cuentas.go",
		"internal/web/recuperar.go",
		"internal/web/cuenta.go",
		"internal/web/admin.go",
		"internal/web/visibles.go",
		"internal/ajustes/postgres.go",
		"internal/config/config.go",
		"cmd/server/main.go",
		"Dockerfile",
		"render.yaml",
		"go.mod",
		"go.sum",
		"scripts/unir-solo.sh",
		"scripts/clasificar-cambios.sh",
		"package.json",
		"package-lock.json",
		"AGENTS.md",
		"CLAUDE.md",
		"GEMINI.md",
		".agents/skills/nexus-mode/SKILL.md",
		".claude/skills",
	}
	for _, s := range sensibles {
		if !re.MatchString(s) {
			t.Errorf("DELICADAS en scripts/unir-solo.sh no cubre %s (se uniría sin revisión del dueño)", s)
		}
	}

	script := string(b)
	for _, aviso := range []string{`avisar_una_vez "alto-riesgo"`, `avisar_una_vez "zona-delicada"`, `avisar_una_vez "rama-manual"`} {
		idx := strings.Index(script, aviso)
		if idx < 0 {
			t.Errorf("scripts/unir-solo.sh perdió %s", aviso)
			continue
		}
		linea := script[idx:]
		if nl := strings.IndexByte(linea, '\n'); nl >= 0 {
			linea = linea[:nl]
		}
		if !strings.Contains(linea, "@$OWNER") {
			t.Errorf("%s debe mencionar @$OWNER para notificar a GitHub Mobile", aviso)
		}
	}

	lista := strings.TrimSuffix(strings.TrimPrefix(patron, "^("), ")")
	if lista == patron {
		t.Fatalf("DELICADAS debe tener la forma ^(...), tiene %q", patron)
	}
	for _, alt := range strings.Split(lista, "|") {
		ruta := strings.ReplaceAll(alt, `\.`, ".")
		if ruta == "" {
			t.Error("DELICADAS tiene una alternativa vacía")
			continue
		}
		if _, err := os.Stat(filepath.Join(root, ruta)); err != nil {
			t.Errorf("DELICADAS nombra %q, que no existe en el repositorio (%v)", ruta, err)
		}
	}
}

// El Aula y el Editor de Programación deben usar solo tokens v2.5, sin colores heredados de VS Code.
func TestSinColoresVSCodeHeredados(t *testing.T) {
	root := repoRoot(t)
	archivos := []string{
		filepath.Join("internal", "web", "static", "css", "aula.css"),
		filepath.Join("internal", "web", "static", "entornos", "programacion", "entorno.css"),
		filepath.Join("internal", "web", "static", "entornos", "docker", "entorno.css"),
		filepath.Join("internal", "web", "static", "entornos", "web", "entorno.css"),
		filepath.Join("internal", "web", "static", "entornos", "api", "entorno.css"),
		filepath.Join("internal", "web", "static", "css", "bases-entorno.css"), // SQL y NoSQL
		filepath.Join("internal", "web", "static", "css", "terminal-entorno.css"),
		filepath.Join("internal", "web", "static", "entornos", "git", "entorno.css"),
		filepath.Join("internal", "web", "static", "entornos", "linux", "entorno.css"),
		filepath.Join("internal", "web", "static", "entornos", "seguridad", "entorno.css"),
	}
	prohibidos := []string{"#1e1e1e", "#007acc", "#252526", "#323233"}
	for _, rel := range archivos {
		b, err := os.ReadFile(filepath.Join(root, rel))
		if err != nil {
			t.Fatalf("no se pudo leer %s: %v", rel, err)
		}
		contenido := strings.ToLower(string(b))
		for _, color := range prohibidos {
			if strings.Contains(contenido, color) {
				t.Errorf("%s contiene el color heredado de VS Code %s; usa tokens v2.5", rel, color)
			}
		}
	}
}

// Ningún archivo JS de entornos para el navegador debe incluir constantes de solución ni respuestas precargadas.
func TestSinSolucionesEnEntornos(t *testing.T) {
	root := repoRoot(t)
	base := filepath.Join(root, "internal", "web", "static", "entornos")
	re := regexp.MustCompile(`\b[A-Z0-9_]+_SOL\b|GROCERY_DF_TARGET|GROCERY_V2_OPT`)
	err := filepath.WalkDir(base, func(ruta string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if d.Name() == "vendor" || strings.HasPrefix(d.Name(), "pyodide-") {
				return filepath.SkipDir
			}
			return nil
		}
		nombre := d.Name()
		if !strings.HasSuffix(nombre, ".js") || strings.HasPrefix(nombre, "pyodide-") {
			return nil
		}
		b, err := os.ReadFile(ruta)
		if err != nil {
			return err
		}
		if match := re.FindString(string(b)); match != "" {
			rel, _ := filepath.Rel(root, ruta)
			t.Errorf("%s contiene identificador de solución prohibido (%s)", rel, match)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("no se pudo recorrer %s: %v", base, err)
	}
}

// Los entornos con perfil_csp "estricto" no deben usar ejecución dinámica, inserción de HTML crudo ni red.
func TestEntornosEstrictosSinFuncionesPeligrosas(t *testing.T) {
	root := repoRoot(t)
	base := filepath.Join(root, "internal", "web", "static", "entornos")
	entries, err := os.ReadDir(base)
	if err != nil {
		t.Fatal(err)
	}
	prohibido := regexp.MustCompile(`\beval\s*\(|\bnew\s+Function\s*\(|\.(?:innerHTML|outerHTML)\b|\bdocument\.write\s*\(|\binsertAdjacentHTML\b|\bfetch\s*\(|\bXMLHttpRequest\b`)
	revisados := 0
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		fichaBytes, err := os.ReadFile(filepath.Join(base, e.Name(), "ficha.json"))
		if err != nil {
			continue
		}
		var f struct {
			PerfilCSP string `json:"perfil_csp"`
		}
		if err := json.Unmarshal(fichaBytes, &f); err != nil || f.PerfilCSP != "estricto" {
			continue
		}
		err = filepath.WalkDir(filepath.Join(base, e.Name()), func(p string, d os.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if d.IsDir() {
				if d.Name() == "vendor" || strings.HasPrefix(d.Name(), "pyodide-") {
					return filepath.SkipDir
				}
				return nil
			}
			if !strings.HasSuffix(d.Name(), ".js") {
				return nil
			}
			b, err := os.ReadFile(p)
			if err != nil {
				return err
			}
			revisados++
			if match := prohibido.FindString(sinComentariosJS(string(b))); match != "" {
				rel, _ := filepath.Rel(root, p)
				t.Errorf("%s (perfil estricto) usa API prohibida (%s)", rel, match)
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	if revisados == 0 {
		t.Error("no se revisó ningún archivo JS en entornos estrictos")
	}
}

// El flujo rama -> develop -> main mantiene el despliegue aislado a main y evita que develop se una solo.
func TestFlujoDevelopSeguro(t *testing.T) {
	root := repoRoot(t)
	autoPR, err := os.ReadFile(filepath.Join(root, ".github", "workflows", "auto-pr.yml"))
	if err != nil {
		t.Fatal(err)
	}
	sAuto := string(autoPR)
	if !strings.Contains(sAuto, "default: 'develop'") || !strings.Contains(sAuto, `if [ "$BASE" != "develop" ] && [ "$BASE" != "main" ]`) {
		t.Error("auto-pr.yml debe usar default: 'develop' y validar que BASE sea develop o main")
	}

	deploy, err := os.ReadFile(filepath.Join(root, ".github", "workflows", "deploy.yml"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(deploy), "branches: [main]") || strings.Contains(string(deploy), "branches: [main, develop]") {
		t.Error("deploy.yml solo debe escuchar branches: [main] para no desplegar develop en Render")
	}

	unir, err := os.ReadFile(filepath.Join(root, "scripts", "unir-solo.sh"))
	if err != nil {
		t.Fatal(err)
	}
	sUnir := string(unir)
	if !strings.Contains(sUnir, "seguridad/*|ci/*|develop) SOLO_AVISAR=true ;;") {
		t.Error("scripts/unir-solo.sh debe incluir develop en SOLO_AVISAR=true")
	}
	if strings.Contains(sUnir, "deploy.yml") {
		t.Error("scripts/unir-solo.sh no debe pedir despliegues: solo une hacia develop")
	}
	if !strings.Contains(sUnir, "promover-develop.yml/dispatches") {
		t.Error("scripts/unir-solo.sh debe disparar promover-develop.yml al unir en develop")
	}

	promover, err := os.ReadFile(filepath.Join(root, ".github", "workflows", "promover-develop.yml"))
	if err != nil {
		t.Fatal(err)
	}
	sProm := string(promover)
	for _, req := range []string{"workflows: [CI]", "workflow_dispatch", "head_branch == 'develop'", "@$OWNER"} {
		if !strings.Contains(sProm, req) {
			t.Errorf("promover-develop.yml debe contener %q", req)
		}
	}
	if strings.Contains(sProm, "pulls/"+"$PR/merge") || strings.Contains(sProm, "gh pr merge") || strings.Contains(sProm, "/merge") {
		t.Error("promover-develop.yml nunca debe hacer merge automático hacia main")
	}
}

// La revisión «Sin credenciales» corre en todos los PR, en todos sus archivos, y «Unir solo» la exige.
func TestSinCredencialesSiempreCorre(t *testing.T) {
	root := repoRoot(t)
	leer := func(partes ...string) string {
		b, err := os.ReadFile(filepath.Join(append([]string{root}, partes...)...))
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	flujo := leer(".github", "workflows", "credenciales.yml")
	for _, req := range []string{"  pull_request:\n", "    name: Sin credenciales\n", "fetch-depth: 0", "credenciales/revisar.sh", "credenciales/probar.sh"} {
		if !strings.Contains(flujo, req) {
			t.Errorf("credenciales.yml debe contener %q", req)
		}
	}
	for _, no := range []string{"paths:", "paths-ignore:", "continue-on-error", "    if:"} {
		if strings.Contains(flujo, no) {
			t.Errorf("credenciales.yml no puede usar %q: dejaría cambios sin revisar", no)
		}
	}
	if !regexp.MustCompile(`(?m)^OBLIGATORIAS=\(.*"Sin credenciales"`).MatchString(leer("scripts", "unir-solo.sh")) {
		t.Error("scripts/unir-solo.sh debe exigir siempre «Sin credenciales»")
	}
	if !strings.Contains(leer(".github", "workflows", "promover-develop.yml"), "credenciales.yml/dispatches") {
		t.Error("promover-develop.yml debe lanzar «Sin credenciales» si no corrió en develop")
	}
}
