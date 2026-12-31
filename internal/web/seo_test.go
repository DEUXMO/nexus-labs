package web

import (
	"strings"
	"testing"
)

func TestPortadaTieneCanonicalYOpenGraph(t *testing.T) {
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
}

func TestRutaTieneCanonical(t *testing.T) {
	h := newTestServer(t, nil)
	r := Rutas[0]
	res, body := get(t, h, "/rutas/"+r.Slug)
	if res.Header.Get("X-Robots-Tag") != "" {
		t.Error("una ruta no debe llevar noindex")
	}
	if !strings.Contains(body, `<link rel="canonical" href="http://example.com/rutas/`+r.Slug+`">`) {
		t.Error("falta la dirección canónica de la ruta")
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
