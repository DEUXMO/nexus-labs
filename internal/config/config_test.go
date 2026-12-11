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

func TestVersion(t *testing.T) {
	cases := []struct{ app, render, want string }{
		{"", "", ""},
		{"", "3F2a9c1", "3f2a9c1"},
		{"abc123", "def456", "abc123"},
		{"", "no es un commit", ""},
		{"", "a\r\nX-Otra: 1", ""},
	}
	for _, c := range cases {
		t.Setenv("APP_VERSION", c.app)
		t.Setenv("RENDER_GIT_COMMIT", c.render)
		if got := version(); got != c.want {
			t.Errorf("APP_VERSION=%q RENDER_GIT_COMMIT=%q: versión %q, esperaba %q", c.app, c.render, got, c.want)
		}
	}
}
