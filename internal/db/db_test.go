package db

import (
	"context"
	"os"
	"regexp"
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
	pool, err := Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if _, err := Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	again, err := Migrate(ctx, pool)
	if err != nil {
		t.Fatal(err)
	}
	if len(again) != 0 {
		t.Fatalf("la segunda vez no debería aplicar nada, aplicó %v", again)
	}
	var n int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM information_schema.tables WHERE table_name IN ('users','sessions','progress')`).Scan(&n); err != nil {
		t.Fatal(err)
	}
	if n != 3 {
		t.Fatalf("esperaba 3 tablas, hay %d", n)
	}
}
