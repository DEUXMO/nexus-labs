package portafolio

import (
	"context"
	"errors"
	"os"
	"slices"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/db"
)

func probarAlmacen(t *testing.T, a Almacen, uno, otro string) {
	t.Helper()
	ctx := context.Background()
	s := NuevoServicio(a)
	bien := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	p, err := s.DeUsuario(ctx, uno)
	bien(err)
	if p != Nuevo(uno) || p.Publico {
		t.Fatalf("empieza privado y sin guardar: %+v", p)
	}
	bien(s.Privado(ctx, uno)) // sin portafolio no hace nada

	se := func(alias string, si bool) {
		t.Helper()
		got, err := s.Publico(ctx, alias)
		if si && (err != nil || got.UsuarioID != uno) || !si && !errors.Is(err, ErrNoExiste) {
			t.Errorf("Publico(%q) = %+v, %v; se ve=%v", alias, got, err, si)
		}
	}
	p.Alias, p.Titular, p.Racha = "prueba-camila", "Backend y Linux", false
	bien(s.Guardar(ctx, p))
	se("prueba-camila", false) // guardado sin publicar
	p.Publico = true
	bien(s.Guardar(ctx, p))
	se("prueba-camila", true)
	se("Prueba-Camila", true)
	se("prueba-nadie", false)
	se("../admin", false)
	guardado, err := s.DeUsuario(ctx, uno)
	bien(err)
	if guardado.Titular != "Backend y Linux" || guardado.Racha || !guardado.Radar || guardado.Cambiado.IsZero() {
		t.Errorf("no guardó lo que se eligió: %+v", guardado)
	}

	q := Nuevo(otro)
	q.Alias = "prueba-camila"
	if err := s.Guardar(ctx, q); !errors.Is(err, ErrAliasUsado) {
		t.Errorf("un alias es de un solo alumno: %v", err)
	}
	libres, err := s.Sugerir(ctx, "prueba-camila")
	bien(err)
	if len(libres) != 2 || libres[0] != "prueba-camila-dev" {
		t.Errorf("sugerencias: %v", libres)
	}
	q.Alias = libres[0]
	bien(s.Guardar(ctx, q))
	if libres, err = s.Sugerir(ctx, "prueba-camila"); err != nil || slices.Contains(libres, "prueba-camila-dev") {
		t.Errorf("sugiere uno ocupado: %v %v", libres, err)
	}

	// Ocultarlo manda sobre lo que haga el alumno, y se puede deshacer.
	if _, err := a.Ocultar(ctx, "prueba-camila", true); err != nil {
		t.Fatal(err)
	}
	se("prueba-camila", false)
	p.Alias, p.Oculto = "prueba-cambio", false
	bien(s.Guardar(ctx, p))
	se("prueba-cambio", false)
	todos, err := a.Listar(ctx)
	bien(err)
	if i := slices.IndexFunc(todos, func(x Portafolio) bool { return x.UsuarioID == uno }); i < 0 || !todos[i].Oculto {
		t.Errorf("el panel no lo lista como oculto: %+v", todos)
	}
	if slices.ContainsFunc(todos, func(x Portafolio) bool { return x.UsuarioID == otro }) {
		t.Error("el panel lista uno privado")
	}
	if _, err := a.Ocultar(ctx, "prueba-cambio", false); err != nil {
		t.Fatal(err)
	}
	se("prueba-cambio", true)
	bien(s.Privado(ctx, uno))
	se("prueba-cambio", false)
	if _, err := a.Ocultar(ctx, "prueba-nadie", true); !errors.Is(err, ErrNoExiste) {
		t.Errorf("ocultar uno que no existe: %v", err)
	}
}

func TestMemoria(t *testing.T) { probarAlmacen(t, NuevaMemoria(), "u1", "u2") }

func TestPostgres(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL sin definir: la CI ejecuta esta prueba con PostgreSQL real")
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
	var ids [2]string
	for i, correo := range []string{"portafolio-uno@academia.local", "portafolio-dos@academia.local"} {
		if _, err := pool.Exec(ctx, `DELETE FROM users WHERE email = $1`, correo); err != nil {
			t.Fatal(err)
		}
		if err := pool.QueryRow(ctx, `INSERT INTO users (email, display_name, password_hash) VALUES ($1, 'Prueba', 'x') RETURNING id::text`, correo).Scan(&ids[i]); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _, _ = pool.Exec(ctx, `DELETE FROM users WHERE email = $1`, correo) })
	}
	probarAlmacen(t, Postgres{Pool: pool}, ids[0], ids[1])
}

func TestValidar(t *testing.T) {
	for alias, vale := range map[string]bool{
		"camila-r": true, " Camila-R ": true, "abc": true, strings.Repeat("a", 30): true,
		"ab": false, strings.Repeat("a", 31): false, "-abc": false, "abc-": false, "camila r": false, "ñandú": false, "a/b": false, "": false,
		"admin": false, "Soporte": false, "nexus-labs": false,
	} {
		p := Portafolio{Alias: alias}
		if e := p.Validar(); (e["alias"] == "") != vale {
			t.Errorf("alias %q: %v", alias, e)
		}
	}
	for titular, vale := range map[string]bool{
		"": true, "  Backend   y Linux ": true, strings.Repeat("ñ", 80): true,
		strings.Repeat("a", 81): false, "escríbeme a yo@correo.com": false, "mira https://x.com": false,
	} {
		p := Portafolio{Alias: "abc", Titular: titular}
		if e := p.Validar(); (e["titular"] == "") != vale {
			t.Errorf("titular %q: %v", titular, e)
		}
	}
}
