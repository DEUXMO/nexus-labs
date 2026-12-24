package web

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
)

func newTestServer(t *testing.T, db Pinger) http.Handler {
	t.Helper()
	s, err := New(Options{DB: db})
	if err != nil {
		t.Fatal(err)
	}
	return s.Handler()
}

func get(t *testing.T, h http.Handler, path string) (*http.Response, string) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
	res := rec.Result()
	b, _ := io.ReadAll(res.Body)
	return res, string(b)
}

func TestHomeShowsAllRoutesInOrder(t *testing.T) {
	h := newTestServer(t, nil)
	res, body := get(t, h, "/")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("status %d", res.StatusCode)
	}
	if !strings.Contains(body, "<h1 id=\"titulo-portada\">Aprende a programar desde cero, escribiendo código desde el primer minuto</h1>") {
		t.Error("falta el título de la portada")
	}
	last := -1
	for _, r := range Rutas {
		i := strings.Index(body, "data-ruta=\""+r.Slug+"\"")
		if i < 0 {
			t.Fatalf("falta la ruta %s", r.Slug)
		}
		if i < last {
			t.Errorf("la ruta %s está fuera de orden", r.Slug)
		}
		last = i
	}
	if n := strings.Count(body, "boton-principal"); n != 1 {
		t.Errorf("debe haber exactamente un botón principal por pantalla, hay %d", n)
	}
}

func TestSecurityHeaders(t *testing.T) {
	h := newTestServer(t, nil)
	res, _ := get(t, h, "/")
	csp := res.Header.Get("Content-Security-Policy")
	for _, want := range []string{"default-src 'self'", "script-src 'self'", "frame-ancestors 'none'", "object-src 'none'"} {
		if !strings.Contains(csp, want) {
			t.Errorf("la CSP no contiene %q", want)
		}
	}
	if strings.Contains(csp, "unsafe-inline") || strings.Contains(csp, "unsafe-eval") {
		t.Error("la CSP no debe permitir unsafe-inline ni unsafe-eval")
	}
	if res.Header.Get("X-Content-Type-Options") != "nosniff" {
		t.Error("falta nosniff")
	}
}

func TestNotFound(t *testing.T) {
	h := newTestServer(t, nil)
	res, body := get(t, h, "/no-existe")
	if res.StatusCode != http.StatusNotFound {
		t.Fatalf("status %d", res.StatusCode)
	}
	if !strings.Contains(body, "Esta página no existe") {
		t.Error("la página 404 no explica qué pasó")
	}
}

func TestAssetsResolveAndAreCachedByVersion(t *testing.T) {
	h := newTestServer(t, nil)
	_, body := get(t, h, "/")
	re := regexp.MustCompile(`(?:href|src)="(/static/[^"]+)"`)
	matches := re.FindAllStringSubmatch(body, -1)
	if len(matches) < 3 {
		t.Fatalf("esperaba al menos 3 estáticos, hay %d", len(matches))
	}
	for _, m := range matches {
		res, _ := get(t, h, m[1])
		if res.StatusCode != http.StatusOK {
			t.Errorf("%s devuelve %d", m[1], res.StatusCode)
		}
		// La fuente precargada va sin versión a propósito: tiene que ser la misma URL que pide app.css,
		// o el navegador la descarga dos veces.
		if strings.HasPrefix(m[1], "/static/fonts/") {
			_, css := get(t, h, "/static/css/app.css")
			if !strings.Contains(css, `url("../fonts/`+strings.TrimPrefix(m[1], "/static/fonts/")+`")`) {
				t.Errorf("la precarga %s no coincide con la URL de la fuente en app.css", m[1])
			}
			continue
		}
		if !strings.Contains(res.Header.Get("Cache-Control"), "immutable") {
			t.Errorf("%s con versión debería ser immutable", m[1])
		}
	}
}

type fakeDB struct{ err error }

func (f fakeDB) Ping(context.Context) error { return f.err }

func TestReadiness(t *testing.T) {
	cases := []struct {
		name string
		db   Pinger
		want int
	}{
		{"sin base", nil, http.StatusServiceUnavailable},
		{"base caída", fakeDB{errors.New("caída")}, http.StatusServiceUnavailable},
		{"base lista", fakeDB{}, http.StatusOK},
	}
	for _, c := range cases {
		res, _ := get(t, newTestServer(t, c.db), "/readyz")
		if res.StatusCode != c.want {
			t.Errorf("%s: status %d, esperaba %d", c.name, res.StatusCode, c.want)
		}
	}
	res, _ := get(t, newTestServer(t, nil), "/healthz")
	if res.StatusCode != http.StatusOK {
		t.Errorf("/healthz debe responder 200 aunque no haya base")
	}
	if v := res.Header.Get("X-Version"); v != "" {
		t.Errorf("sin versión configurada, /healthz no debe enviar X-Version (envió %q)", v)
	}
	s, err := New(Options{Version: "abc123"})
	if err != nil {
		t.Fatal(err)
	}
	res, _ = get(t, s.Handler(), "/healthz")
	if v := res.Header.Get("X-Version"); v != "abc123" {
		t.Errorf("/healthz debe decir la versión publicada en X-Version: %q", v)
	}
}
