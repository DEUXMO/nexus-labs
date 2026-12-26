package fuentes

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/db"
)

// internet responde a cada dirección con un texto, o con un error si no está.
type internet map[string]string

func (i internet) RoundTrip(r *http.Request) (*http.Response, error) {
	cuerpo, ok := i[r.URL.String()]
	if !ok {
		return nil, errors.New("sin red")
	}
	codigo := http.StatusOK
	if cuerpo == "404" {
		codigo = http.StatusNotFound
	}
	return &http.Response{StatusCode: codigo, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(cuerpo)), Request: r}, nil
}

// muestras son trozos reales de cada archivo oficial (2026-12-25).
var muestras = map[string][2]string{
	"python":     {"Tags: 3.16.0a3-trixie, 3.16-rc-trixie\nSharedTags: 3.16.0a3, 3.16-rc\nTags: 3.15.3-trixie, 3.15-trixie, 3-trixie, trixie\nSharedTags: 3.15.3, 3.15, 3, latest\n", "3.15"},
	"typescript": {`{"name":"typescript","homepage":"https://www.typescriptlang.org/","version":"7.1.2","license":"Apache-2.0"}`, "7.1"},
	"node":       {`[{"version":"v27.0.0-alpha.0.5.0","date":"2026-12-23","files":["src"],"lts":false,"security":false},` + "\n" + `{"version":"v26.4.0","date":"2026-12-01","files":["src"],"lts":"Krypton","security":false}]`, "26"},
	"postgresql": {"Tags: 19.0, 19, latest, 19.0-trixie, 19-trixie, trixie\nTags: 18.4, 18, 18.4-trixie\n", "19"},
	"git":        {"#!/bin/sh\n\nDEF_VER=v2.98.GIT\n", "2.98"},
	"coreutils":  {"* Noteworthy changes in release ?.? (????-??-??) [?]\n\n* Noteworthy changes in release 9.13 (2026-12-23) [stable]\n\n* Noteworthy changes in release 9.12 (2026-09-14) [stable]\n", "9.13"},
	"docker":     {"  latest_engine_api_version: \"1.57\"\n  docker_ce_version: \"29.10.2\"\n  docker_ce_version_prev: \"29.10.1\"\n", "29"},
	"owasp":      {"# Top10\n\n## OWASP Top 10 2025 - RELEASED\n\n## OWASP Top 10 2021 - SUPERSEDED\n", "2025"},
}

func todoBien() internet {
	red := internet{}
	for _, f := range Lista {
		red[f.url] = muestras[f.ID][0]
	}
	return red
}

func servicio(a Almacen, red internet, ahora *time.Time) *Servicio {
	s := NuevoServicio(a)
	s.Cliente.Transport = red
	s.Ahora = func() time.Time { return *ahora }
	return s
}

func TestCadaFuenteLeeSuVersion(t *testing.T) {
	ahora := time.Now()
	s := servicio(NuevaMemoria(), todoBien(), &ahora)
	if err := s.Revisar(context.Background()); err != nil {
		t.Fatal(err)
	}
	estados, _ := s.Estados(context.Background())
	for _, f := range Lista {
		e := estados[f.ID]
		if e.Hallada != muestras[f.ID][1] || e.Fallo != "" {
			t.Errorf("%s: %+v, esperaba %q", f.ID, e, muestras[f.ID][1])
		}
		if !strings.HasPrefix(f.url, "https://") || !strings.HasPrefix(f.Novedades, "https://") {
			t.Errorf("%s: las direcciones van por https", f.ID)
		}
	}
}

func probarAlmacen(t *testing.T, a Almacen) {
	ctx := context.Background()
	ahora := time.Date(2026, 12, 25, 6, 0, 0, 0, time.UTC)
	red := todoBien()
	git, _ := NuevoServicio(a).Buscar("git")
	s := servicio(a, red, &ahora)
	ver := func() Estado {
		t.Helper()
		e, err := s.Estados(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return e["git"]
	}
	revisar := func() {
		t.Helper()
		ahora = ahora.Add(time.Hour)
		if err := s.Revisar(ctx, "git"); err != nil {
			t.Fatal(err)
		}
	}

	// Si la primera vez no responde, no hay versión ni aviso.
	delete(red, git.url)
	revisar()
	if e := ver(); e.Fallo == "" || e.Hallada != "" || e.Pendiente() || !e.Leida.IsZero() {
		t.Errorf("primer fallo: %+v", e)
	}
	// La primera versión leída es el punto de partida.
	red[git.url] = "DEF_VER=v2.98.GIT\n"
	revisar()
	if e := ver(); e.Hallada != "2.98" || e.Pendiente() || e.Fallo != "" || !e.Leida.Equal(ahora) {
		t.Errorf("primera lectura: %+v", e)
	}
	// Una versión nueva avisa, y sigue avisando con la misma fecha hasta que se revise.
	red[git.url] = "DEF_VER=v2.99.0\n"
	revisar()
	salio := ahora
	revisar()
	if e := ver(); !e.Pendiente() || e.Vista != "2.98" || e.Hallada != "2.99" || !e.HalladaEn.Equal(salio) {
		t.Errorf("versión nueva: %+v", e)
	}
	// Un fallo no borra lo que se sabía.
	for cuerpo, dice := range map[string]string{"404": "(404)", "otra cosa": "ya no está"} {
		red[git.url] = cuerpo
		revisar()
		if e := ver(); !strings.Contains(e.Fallo, dice) || !e.Pendiente() || e.Hallada != "2.99" || e.Leida.Equal(ahora) {
			t.Errorf("fallo %q: %+v", cuerpo, e)
		}
	}
	// Solo se marca la versión que se vio en pantalla, y una vez.
	for _, c := range []struct {
		version string
		cambia  bool
	}{{"2.98", false}, {"2.99", true}, {"2.99", false}} {
		if ok, err := s.MarcarVista(ctx, "git", c.version); err != nil || ok != c.cambia {
			t.Errorf("marcar %s: %v %v", c.version, ok, err)
		}
	}
	if ver().Pendiente() {
		t.Error("tras revisarla ya no avisa")
	}
}

func TestMemoria(t *testing.T) { probarAlmacen(t, NuevaMemoria()) }

func TestPostgres(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("define TEST_DATABASE_URL para probar con PostgreSQL")
	}
	ctx := context.Background()
	pool, err := db.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if _, err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	borrar := func() {
		if _, err := pool.Exec(ctx, `DELETE FROM source_checks`); err != nil {
			t.Error(err)
		}
	}
	borrar()
	t.Cleanup(borrar)
	probarAlmacen(t, Postgres{Pool: pool})
}

func TestCuandoTocaRevisar(t *testing.T) {
	ahora := time.Date(2026, 12, 25, 6, 0, 0, 0, time.UTC)
	red := todoBien()
	git, _ := NuevoServicio(nil).Buscar("git")
	delete(red, git.url)
	s := servicio(NuevaMemoria(), red, &ahora)
	toca := func() []string {
		e, _ := s.Estados(context.Background())
		return s.vencidas(e)
	}
	if len(toca()) != len(Lista) {
		t.Error("la primera vez se revisan todas")
	}
	if err := s.Revisar(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(toca()) != 0 {
		t.Error("recién revisadas no toca ninguna")
	}
	ahora = ahora.Add(25 * time.Hour)
	if !slices.Equal(toca(), []string{"git"}) {
		t.Errorf("al día siguiente, solo la que falló: %v", toca())
	}
	ahora = ahora.Add(6 * 24 * time.Hour)
	if len(toca()) != len(Lista) {
		t.Error("a la semana, todas")
	}
}

func TestNoSigueAOtroSitio(t *testing.T) {
	s := NuevoServicio(NuevaMemoria())
	pedir := func(u string) *http.Request { r, _ := http.NewRequest(http.MethodGet, u, nil); return r }
	antes := []*http.Request{pedir("https://nodejs.org/dist/index.json")}
	for u, sigue := range map[string]bool{"https://nodejs.org/otra": true, "https://ejemplo.com/": false, "http://nodejs.org/": false, "https://127.0.0.1/": false} {
		if err := s.Cliente.CheckRedirect(pedir(u), antes); (err == nil) != sigue {
			t.Errorf("%s: %v", u, err)
		}
	}
	if err := s.Revisar(context.Background(), "otra"); !errors.Is(err, ErrDesconocida) {
		t.Errorf("fuente desconocida: %v", err)
	}
}

func TestVigilarSeDetiene(t *testing.T) {
	ctx, parar := context.WithCancel(context.Background())
	fin := make(chan struct{})
	go func() {
		NuevoServicio(NuevaMemoria()).Vigilar(ctx, slog.New(slog.NewTextHandler(io.Discard, nil)))
		close(fin)
	}()
	parar()
	select {
	case <-fin:
	case <-time.After(5 * time.Second):
		t.Fatal("Vigilar no termina al apagar el servidor")
	}
}
