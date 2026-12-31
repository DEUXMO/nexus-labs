package constancias

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/db"
)

func probarAlmacen(t *testing.T, a Almacen, usuario, otro string) {
	t.Helper()
	ctx := context.Background()
	s := NuevoServicio(a)
	bien := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	prog := Constancia{UsuarioID: usuario, Curso: "programacion", Pista: "base", Lenguaje: "py", Niveles: 19, Retos: 228}
	bien(s.Emitir(ctx, prog, "PROG"))
	prog.Niveles = 20
	bien(s.Emitir(ctx, prog, "PROG")) // repetirla no cambia nada
	bien(s.Emitir(ctx, Constancia{UsuarioID: usuario, Curso: "programacion", Pista: "cob", Lenguaje: "cob", Niveles: 8, Retos: 96}, "PROG"))
	bien(s.Emitir(ctx, Constancia{UsuarioID: otro, Curso: "git", Pista: "base", Niveles: 10, Retos: 48}, "GIT"))

	suyas, err := s.DeUsuario(ctx, usuario)
	bien(err)
	if len(suyas) != 2 || suyas[0].Niveles != 19 || suyas[0].Pista != "base" || suyas[1].Pista != "cob" {
		t.Fatalf("guarda una por pista y conserva la primera: %+v", suyas)
	}
	c := suyas[0]
	if !formaFolio.MatchString(c.Folio) || !strings.HasPrefix(c.Folio, "NL-"+c.Emitida.UTC().Format("2006")+"-PROG-") {
		t.Errorf("folio %q", c.Folio)
	}

	visible := func(folio string, si bool) {
		t.Helper()
		got, err := s.Publica(ctx, folio)
		if si && (err != nil || got.UsuarioID != usuario) || !si && !errors.Is(err, ErrNoExiste) {
			t.Errorf("Publica(%q) = %+v, %v; visible=%v", folio, got, err, si)
		}
	}
	visible(c.Folio, false) // de entrada son privadas
	bien(s.Compartir(ctx, usuario, true))
	visible(c.Folio, true)
	visible(" "+strings.ToLower(c.Folio)+" ", true)
	visible("NL-2026-PROG-0000-0000", false)
	visible("cualquier cosa", false)
	if si, err := s.Compartidas(ctx, otro); si || err != nil {
		t.Errorf("compartir las suyas no comparte las de otro: %v %v", si, err)
	}
	bien(s.Compartir(ctx, usuario, false))
	visible(c.Folio, false)

	c.UsuarioID, c.Curso = otro, "linux"
	if err := a.Emitir(ctx, c); !errors.Is(err, ErrFolioUsado) {
		t.Errorf("un folio repetido se rechaza: %v", err)
	}
}

func TestMemoria(t *testing.T) { probarAlmacen(t, NuevaMemoria(), "u1", "u2") }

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
		_, _ = pool.Exec(ctx, `DELETE FROM users WHERE email IN ('constancia1@prueba.local', 'constancia2@prueba.local')`)
	}
	borrar()
	t.Cleanup(borrar)
	var ids [2]string
	for i, correo := range []string{"constancia1@prueba.local", "constancia2@prueba.local"} {
		if err := pool.QueryRow(ctx,
			`INSERT INTO users (email, display_name, password_hash) VALUES ($1, 'Prueba', 'x') RETURNING id::text`,
			correo).Scan(&ids[i]); err != nil {
			t.Fatal(err)
		}
	}
	probarAlmacen(t, Postgres{Pool: pool}, ids[0], ids[1])
}

func TestFoliosAlAzar(t *testing.T) {
	vistos := map[string]bool{}
	for range 2000 {
		f := nuevoFolio("GIT", 2026)
		if vistos[f] || !formaFolio.MatchString(f) {
			t.Fatalf("folio repetido o mal formado: %s", f)
		}
		vistos[f] = true
	}
}
