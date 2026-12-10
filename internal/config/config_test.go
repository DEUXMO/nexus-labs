package config

import "testing"

func TestLoadDefaults(t *testing.T) {
	t.Setenv("PORT", "")
	t.Setenv("APP_ENV", "")
	t.Setenv("DATABASE_URL", "")
	c, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if c.Port != 3000 || c.Env != "local" {
		t.Fatalf("valores por defecto inesperados: %+v", c)
	}
}

func TestLoadRejectsBadPort(t *testing.T) {
	t.Setenv("PORT", "abc")
	if _, err := Load(); err == nil {
		t.Fatal("PORT=abc debería fallar")
	}
}

func TestProductionNeedsDatabase(t *testing.T) {
	t.Setenv("PORT", "8080")
	t.Setenv("APP_ENV", "production")
	t.Setenv("DATABASE_URL", "")
	if _, err := Load(); err == nil {
		t.Fatal("producción sin DATABASE_URL debería fallar")
	}
}
