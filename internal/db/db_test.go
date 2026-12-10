package db

import (
	"context"
	"os"
	"regexp"
	"strings"
	"testing"
)

func TestMigrationNames(t *testing.T) {
	names, err := Migrations()
	if err != nil {
		t.Fatal(err)
	}
	if len(names) == 0 {
		t.Fatal("no hay migraciones")
	}
	re := regexp.MustCompile(`^\d{4}_[a-z0-9_]+\.sql$`)
	for _, n := range names {
		if !re.MatchString(n) {
			t.Errorf("nombre de migración inválido %q (usa 0002_descripcion.sql)", n)
		}
	}
}

// TestMigrateTwice necesita una base real: se ejecuta solo si TEST_DATABASE_URL existe
// (en CI siempre; en local con `make db-test`).
func TestMigrateTwice(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL no definida")
	}
	ctx := context.Background()
	// Esquema propio y vacío: las pruebas de otros paquetes migran a la vez la misma base, y sin
	// esto esta prueba a veces encontraba las tablas ya hechas (y la cobertura variaba entre ejecuciones).
	const esquema = "prueba_migraciones"
	admin, err := Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(admin.Close) // se cierra después de borrar el esquema (orden inverso)
	limpiar := func() {
		if _, err := admin.Exec(ctx, `DROP SCHEMA IF EXISTS `+esquema+` CASCADE`); err != nil {
			t.Fatal(err)
		}
	}
	limpiar()
	t.Cleanup(limpiar)
	if _, err := admin.Exec(ctx, `CREATE SCHEMA `+esquema); err != nil {
		t.Fatal(err)
	}
	sep := "?"
	if strings.Contains(url, "?") {
		sep = "&"
	}
	pool, err := Open(ctx, url+sep+"search_path="+esquema)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	applied, err := Migrate(ctx, pool)
	if err != nil {
		t.Fatal(err)
	}
	if names, _ := Migrations(); len(applied) != len(names) {
		t.Fatalf("en un esquema vacío deben aplicarse todas las migraciones: %v", applied)
	}
	again, err := Migrate(ctx, pool)
	if err != nil {
		t.Fatal(err)
	}
	if len(again) != 0 {
		t.Fatalf("la segunda vez no debería aplicar nada, aplicó %v", again)
	}
	var n int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM information_schema.tables WHERE table_schema = $1 AND table_name IN ('users','sessions','progress')`, esquema).Scan(&n); err != nil {
		t.Fatal(err)
	}
	if n != 3 {
		t.Fatalf("esperaba 3 tablas, hay %d", n)
	}
}
