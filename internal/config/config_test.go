package config

import (
	"strings"
	"testing"
)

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

func TestCorreoYSitio(t *testing.T) {
	limpiar := func() {
		for _, k := range []string{"SITIO_URL", "BREVO_API_KEY", "CORREO_REMITENTE", "APP_ENV", "DATABASE_URL", "PORT"} {
			t.Setenv(k, "")
		}
	}
	limpiar()
	c, err := Load()
	if err != nil || c.SitioURL != "http://localhost:3000" || c.BrevoClave != "" {
		t.Fatalf("en local, SITIO_URL por defecto apunta a localhost: %+v %v", c, err)
	}

	limpiar()
	t.Setenv("APP_ENV", "production")
	t.Setenv("DATABASE_URL", "postgres://x")
	t.Setenv("SITIO_URL", "https://nexus.onrender.com/")
	t.Setenv("BREVO_API_KEY", "xkeysib-prueba")
	t.Setenv("CORREO_REMITENTE", " Hola@Correo.com ")
	c, err = Load()
	if err != nil || c.SitioURL != "https://nexus.onrender.com" || c.CorreoRemitente != "hola@correo.com" {
		t.Fatalf("producción completa: %+v %v", c, err)
	}

	for nombre, malo := range map[string]string{
		"http en producción": "http://nexus.onrender.com",
		"con ruta":           "https://nexus.onrender.com/otra",
		"con consulta":       "https://nexus.onrender.com?a=1",
		"sin dirección":      "nexus.onrender.com",
	} {
		t.Setenv("SITIO_URL", malo)
		if _, err := Load(); err == nil {
			t.Errorf("SITIO_URL %s (%q) debe rechazarse", nombre, malo)
		}
	}
	t.Setenv("SITIO_URL", "https://nexus.onrender.com")
	t.Setenv("CORREO_REMITENTE", "")
	if _, err := Load(); err == nil {
		t.Error("BREVO_API_KEY sin CORREO_REMITENTE debe fallar al arrancar")
	}
	t.Setenv("CORREO_REMITENTE", "hola@correo.com")
	t.Setenv("SITIO_URL", "")
	if _, err := Load(); err == nil {
		t.Error("BREVO_API_KEY sin SITIO_URL debe fallar en producción")
	}
}

func TestAdminEmails(t *testing.T) {
	t.Setenv("APP_ENV", "local")
	t.Setenv("PORT", "3000")
	t.Setenv("DATABASE_URL", "")
	t.Setenv("BREVO_API_KEY", "")
	t.Setenv("ADMIN_EMAILS", " , Admin@Ejemplo.com ,  , otro@ejemplo.com , admin@ejemplo.com ")
	c, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"admin@ejemplo.com", "otro@ejemplo.com"}
	if len(c.AdminEmails) != len(want) || c.AdminEmails[0] != want[0] || c.AdminEmails[1] != want[1] {
		t.Fatalf("AdminEmails = %v, esperaba %v", c.AdminEmails, want)
	}
}

func TestAdminDirecto(t *testing.T) {
	for _, k := range []string{"SITIO_URL", "BREVO_API_KEY", "CORREO_REMITENTE", "APP_ENV", "DATABASE_URL", "PORT"} {
		t.Setenv(k, "")
	}
	for _, c := range []struct {
		nombre, correo, antes string
		vale                  bool
	}{
		{"sin definir", "", "", true},
		{"completa", " Duena@Correo.com ", " 2026-12-25T02:15:00Z ", true},
		{"con zona", "duena@correo.com", "2026-12-24T21:15:00-05:00", true},
		{"sin fecha", "duena@correo.com", "", false},
		{"sin correo", "", "2026-12-25T02:15:00Z", false},
		{"fecha sin hora", "duena@correo.com", "2026-12-25", false},
		{"fecha sin zona", "duena@correo.com", "2026-12-25T02:15:00", false},
		{"dos correos", "a@correo.com,b@correo.com", "2026-12-25T02:15:00Z", false},
		{"no es un correo", "DEUX", "2026-12-25T02:15:00Z", false},
	} {
		t.Setenv("ADMIN_DIRECTO_CORREO", c.correo)
		t.Setenv("ADMIN_DIRECTO_ANTES_DE", c.antes)
		cfg, err := Load()
		if (err == nil) != c.vale {
			t.Errorf("%s: error inesperado: %v", c.nombre, err)
			continue
		}
		if err != nil && c.correo != "" && strings.Contains(err.Error(), c.correo) {
			t.Errorf("%s: el error no debe mostrar el correo: %v", c.nombre, err)
		}
		if c.vale && c.correo != "" {
			if cfg.AdminDirectoCorreo != "duena@correo.com" || cfg.AdminDirectoAntesDe.UTC().Format("2006-01-02T15:04") != "2026-12-25T02:15" {
				t.Errorf("%s: %q %v", c.nombre, cfg.AdminDirectoCorreo, cfg.AdminDirectoAntesDe)
			}
		}
	}
}
