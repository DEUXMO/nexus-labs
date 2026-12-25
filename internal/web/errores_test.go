package web

import (
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// Un fallo del servidor enseña una página a quien navega y texto a las peticiones del aula, sin detalles internos.
func TestPaginaDeError500(t *testing.T) {
	srv, _ := nuevoServidorConAdmin(t)
	srv.log = slog.New(slog.NewTextHandler(io.Discard, nil))
	pedir := func(metodo, ruta, acepta string) (*httptest.ResponseRecorder, string) {
		r := httptest.NewRequest(metodo, ruta, nil)
		r.Header.Set("Accept", acepta)
		w := httptest.NewRecorder()
		srv.errorInterno(w, r, "prueba", errBase)
		return w, w.Body.String()
	}
	for _, c := range []struct{ metodo, ruta, volver, titulo string }{
		{"GET", "/rutas/programacion?probar=1", "/rutas/programacion?probar=1", "No pudimos cargar esta página ahora"},
		{"POST", "/entrar", "/entrar", "No pudimos terminar lo que pediste"},
		{"POST", "/cuenta/clave", "/cuenta", "No pudimos terminar lo que pediste"},
		{"POST", "/inicio/ritmo", "/inicio", "No pudimos terminar lo que pediste"},
		{"POST", "/admin/usuarios/1/rol", "/admin", "No pudimos terminar lo que pediste"},
		{"POST", "/rutas/programacion/lenguaje", "/rutas/programacion", "No pudimos terminar lo que pediste"},
		{"POST", "/nueva-clave", "/recuperar", "No pudimos terminar lo que pediste"},
	} {
		w, body := pedir(c.metodo, c.ruta, "text/html,application/xhtml+xml")
		if w.Code != http.StatusInternalServerError || !strings.Contains(body, c.titulo) || !strings.Contains(body, `href="`+c.volver+`">Reintentar</a>`) {
			t.Errorf("%s %s: %d, no enseña la página o no vuelve a %s", c.metodo, c.ruta, w.Code, c.volver)
		}
		if strings.Contains(body, errBase.Error()) || w.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("%s %s: enseña el error interno o se guarda en caché", c.metodo, c.ruta)
		}
	}
	if w, body := pedir("POST", "/aula/programacion/LOG-1.1.1/completado", "*/*"); w.Code != 500 || strings.Contains(body, "<html") {
		t.Errorf("el aula espera texto: %d %s", w.Code, body)
	}
	r := httptest.NewRequest("GET", "/x", nil)
	r.URL.Path = "//otra.web/x"
	if v := volverAIntentar(r); v != "/" {
		t.Errorf("Reintentar no puede llevar a otra web: %q", v)
	}
}
