package web

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/fuentes"
)

type fuentesRotas struct{ *fuentes.Memoria }

func (fuentesRotas) Leer(context.Context) (map[string]fuentes.Estado, error) { return nil, errBase }

type sinRed struct{}

func (sinRed) RoundTrip(*http.Request) (*http.Response, error) { return nil, errors.New("sin red") }

func TestAdminFuentes(t *testing.T) {
	s, admin := servidorConPanel(t)
	mem := fuentes.NuevaMemoria()
	s.fuentes = fuentes.NuevoServicio(mem)
	s.fuentes.Cliente.Transport = sinRed{}
	ctx := context.Background()
	hecho := func(n *navegador, ruta string, f url.Values) (int, string) {
		res, _ := n.post(ruta, f)
		return res.StatusCode, res.Header.Get("Location")
	}

	admin.debe("/admin/fuentes", []string{"Todavía no se ha revisado ninguna fuente", "Sin revisar", "PostgreSQL", "03 · Bases de datos"}, []string{"Ya lo revisé"})
	admin.debe("/admin", []string{"0 por revisar", "Todavía no se ha hecho la primera revisión"}, []string{"En preparación"})

	dia := time.Date(2026, 12, 25, 6, 0, 0, 0, time.UTC)
	for _, v := range []string{"18", "19"} {
		if err := mem.Anotar(ctx, "postgresql", v, "", dia); err != nil {
			t.Fatal(err)
		}
	}
	admin.debe("/admin/fuentes", []string{"PostgreSQL 19", "antes 18", "Por revisar", "https://www.postgresql.org/docs/release/"}, nil)
	admin.debe("/admin", []string{"1 por revisar", "Fuentes (1)", "Versiones nuevas: PostgreSQL 19."}, nil)

	// Sin permiso no se ve ni se hace nada.
	est, visita := alumno(t, s), &navegador{t: t, h: s.Handler()}
	if res, _ := est.get("/admin/fuentes"); res.StatusCode != http.StatusForbidden {
		t.Errorf("un estudiante no entra: %d", res.StatusCode)
	}
	for _, ruta := range []string{"/admin/fuentes/revisar", "/admin/fuentes/postgresql/vista"} {
		if c, _ := hecho(est, ruta, url.Values{"version": {"19"}}); c != http.StatusForbidden {
			t.Errorf("%s como estudiante: %d", ruta, c)
		}
		if _, a := hecho(visita, ruta, url.Values{"version": {"19"}}); a != "/entrar" {
			t.Errorf("%s sin sesión: %q", ruta, a)
		}
	}

	// Marcarla la quita de la lista y queda anotado quién lo hizo.
	for _, c := range []struct{ id, version, va string }{
		{"postgresql", "18", "error=fuente-cambio"}, {"otra", "19", "error=fuente"}, {"postgresql", "19", "aviso=fuente-vista"}, {"postgresql", "19", "error=fuente-cambio"},
	} {
		if _, a := hecho(admin, "/admin/fuentes/"+c.id+"/vista", url.Values{"version": {c.version}}); a != "/admin/fuentes?"+c.va {
			t.Errorf("marcar %s %s: %q", c.id, c.version, a)
		}
	}
	admin.debe("/admin/fuentes", []string{"Todo al día."}, []string{"Ya lo revisé"})
	_, body := admin.get("/admin/cuentas?registro=fuentes")
	if strings.Count(body, "Jefa revisó las novedades de <strong>PostgreSQL 19</strong>") != 1 {
		t.Error("queda anotado una vez quién la revisó")
	}

	// Una fuente que no responde se ve, y se puede reintentar.
	if _, a := hecho(admin, "/admin/fuentes/revisar", url.Values{"fuente": {"git"}}); a != "/admin/fuentes?aviso=fuentes-revisadas" {
		t.Errorf("reintentar: %q", a)
	}
	admin.debe("/admin/fuentes", []string{"Sin respuesta", "No respondió a tiempo", "Reintentar", "1 sin respuesta"}, nil)
	if _, a := hecho(admin, "/admin/fuentes/revisar", url.Values{"fuente": {"otra"}}); a != "/admin/fuentes?error=fuente" {
		t.Errorf("fuente desconocida: %q", a)
	}
	for q, dice := range map[string]string{"aviso=fuentes-revisadas": "Revisión terminada.", "aviso=fuente-vista": "Anotado como revisado.", "error=fuente": "Esa fuente no existe.", "error=fuente-cambio": "ya estaba revisada"} {
		admin.debe("/admin/fuentes?"+q, []string{dice}, nil)
	}

	// Si no se pueden leer, el resto del panel sigue.
	s.fuentes = fuentes.NuevoServicio(fuentesRotas{mem})
	admin.debe("/admin", []string{"Sin datos", "No se pudieron leer ahora"}, nil)
	if res, _ := admin.get("/admin/fuentes"); res.StatusCode != http.StatusInternalServerError {
		t.Errorf("sin base: %d", res.StatusCode)
	}
}

func TestCadaFuenteTieneSuRuta(t *testing.T) {
	for _, f := range fuentes.Lista {
		ok := false
		for _, r := range Rutas {
			ok = ok || r.Slug == f.Ruta
		}
		if !ok {
			t.Errorf("la fuente %s apunta a una ruta que no existe: %q", f.ID, f.Ruta)
		}
	}
}
