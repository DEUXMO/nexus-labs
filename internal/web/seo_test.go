package web

import (
	"encoding/json"
	"regexp"
	"strings"
	"testing"
)

var bloqueLD = regexp.MustCompile(`(?s)<script type="application/ld\+json">(.*?)</script>`)

func jsonLD(t *testing.T, body string) []map[string]any {
	t.Helper()
	var out []map[string]any
	for _, m := range bloqueLD.FindAllStringSubmatch(body, -1) {
		var v map[string]any
		if err := json.Unmarshal([]byte(m[1]), &v); err != nil {
			t.Fatalf("JSON-LD inválido: %v\n%s", err, m[1])
		}
		out = append(out, v)
	}
	return out
}

func TestPortadaTieneCanonicalOpenGraphYFAQ(t *testing.T) {
	h := newTestServer(t, nil)
	res, body := get(t, h, "/")
	if res.Header.Get("X-Robots-Tag") != "" {
		t.Error("la portada no debe llevar noindex")
	}
	for _, want := range []string{
		`<link rel="canonical" href="http://example.com/">`,
		`<meta property="og:title" content="Aprende a programar desde cero | NEXUS LABS">`,
		`<meta property="og:description"`,
		`<meta name="twitter:card" content="summary">`,
		`<summary>¿Cuesta algo?</summary>`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("falta %q", want)
		}
	}
	ld := jsonLD(t, body)
	if len(ld) != 1 {
		t.Fatalf("esperaba 1 bloque JSON-LD, hay %d", len(ld))
	}
	b, _ := json.Marshal(ld[0])
	for _, want := range []string{`"FAQPage"`, `"EducationalOrganization"`, `"WebSite"`, `¿Cuesta algo?`} {
		if !strings.Contains(string(b), want) {
			t.Errorf("el JSON-LD no tiene %s", want)
		}
	}
	// Cada pregunta del FAQPage se ve en la página.
	if n := strings.Count(body, "<details><summary>"); n != strings.Count(string(b), `"Question"`) {
		t.Errorf("la página tiene %d preguntas y el FAQPage otras", n)
	}
}

func TestRutaTieneCourse(t *testing.T) {
	h := newTestServer(t, nil)
	r := Rutas[0]
	res, body := get(t, h, "/rutas/"+r.Slug)
	if res.Header.Get("X-Robots-Tag") != "" {
		t.Error("una ruta no debe llevar noindex")
	}
	if !strings.Contains(body, `<link rel="canonical" href="http://example.com/rutas/`+r.Slug+`">`) {
		t.Error("falta la dirección canónica de la ruta")
	}
	ld := jsonLD(t, body)
	if len(ld) != 1 || ld[0]["@type"] != "Course" || ld[0]["name"] != r.Name {
		t.Fatalf("JSON-LD de curso inesperado: %v", ld)
	}
}

func TestPaginasPrivadasNoSeIndexan(t *testing.T) {
	h := newTestServer(t, nil)
	for _, p := range []string{"/entrar", "/crear-cuenta", "/recuperar", "/cuenta", "/admin", "/inicio", "/no-existe"} {
		res, body := get(t, h, p)
		if res.Header.Get("X-Robots-Tag") != "noindex" {
			t.Errorf("%s debe llevar X-Robots-Tag: noindex", p)
		}
		if strings.Contains(body, `rel="canonical"`) {
			t.Errorf("%s no debe tener dirección canónica", p)
		}
	}
}

func TestRobotsSitemapYLLMs(t *testing.T) {
	h := newTestServer(t, nil)
	res, robots := get(t, h, "/robots.txt")
	if res.StatusCode != 200 || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/plain") {
		t.Fatalf("robots.txt: %d %s", res.StatusCode, res.Header.Get("Content-Type"))
	}
	for _, want := range []string{"User-agent: *", "Disallow: /admin", "Disallow: /cuenta", "Sitemap: http://example.com/sitemap.xml"} {
		if !strings.Contains(robots, want) {
			t.Errorf("robots.txt no tiene %q", want)
		}
	}
	res, mapa := get(t, h, "/sitemap.xml")
	if res.StatusCode != 200 || !strings.Contains(mapa, "<loc>http://example.com/</loc>") {
		t.Fatalf("sitemap.xml inesperado: %d\n%s", res.StatusCode, mapa)
	}
	for _, r := range Rutas {
		if !strings.Contains(mapa, "<loc>http://example.com/rutas/"+r.Slug+"</loc>") {
			t.Errorf("el sitemap no tiene la ruta %s", r.Slug)
		}
	}
	res, llms := get(t, h, "/llms.txt")
	if res.StatusCode != 200 || !strings.HasPrefix(llms, "# NEXUS LABS\n") {
		t.Fatalf("llms.txt inesperado: %d\n%s", res.StatusCode, llms)
	}
	for _, r := range Rutas {
		if !strings.Contains(llms, "](http://example.com/rutas/"+r.Slug+")") {
			t.Errorf("llms.txt no enlaza la ruta %s", r.Slug)
		}
	}
}
