// Package config lee la configuración del servidor desde variables de entorno.
// Todo lo que cambia entre local, CI y producción entra por aquí, nunca escrito en el código.
package config

import (
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config reúne los valores que el servidor necesita para arrancar.
type Config struct {
	// Port es el puerto HTTP. Render (y otros servicios) lo entregan en la variable PORT.
	Port int
	// DatabaseURL es la conexión a PostgreSQL. Vacía = el servidor arranca sin base de datos
	// (útil para ver las pantallas en local); /readyz lo indica.
	DatabaseURL string
	// Env distingue "local" de "production". En producción se exige HTTPS (HSTS).
	Env string
	// Flags activa funciones nuevas sin desplegar código nuevo (ver internal/flags).
	Flags string
	// Version es el commit publicado (APP_VERSION o, en Render, RENDER_GIT_COMMIT). Vacía en local.
	// El despliegue la usa para saber cuándo ya está en línea la versión nueva.
	Version string

	// SitioURL es la dirección pública del sitio (https://...), sin barra final. Los enlaces de los
	// correos se arman con ella y nunca con la cabecera Host de la petición, que un atacante podría
	// cambiar para que el enlace apunte a una página falsa.
	SitioURL string
	// BrevoClave es la clave secreta de Brevo para enviar correos (variable BREVO_API_KEY).
	// Vacía: no se envían correos reales y «¿Olvidaste tu contraseña?» no aparece en producción.
	BrevoClave string
	// CorreoRemitente es el correo verificado en Brevo desde el que salen los mensajes.
	CorreoRemitente string
	// GoogleID y GoogleSecreto son las credenciales de «Continuar con Google» (GOOGLE_CLIENT_ID y
	// GOOGLE_CLIENT_SECRET, de Google Cloud). Vacías: el botón no aparece en producción.
	GoogleID, GoogleSecreto string
	// AdminEmails lista los correos (separados por comas en ADMIN_EMAILS) que pueden ser administradores.
	// El rol se recibe al usar el enlace de «¿Olvidaste tu contraseña?», que demuestra que el correo es suyo.
	AdminEmails []string
	// AdminDirectoCorreo y AdminDirectoAntesDe dan el rol al arrancar a UNA cuenta que ya existía antes
	// de esa fecha, sin pasar por el correo. Van siempre juntas: la fecha evita que quien se registre
	// después con ese correo reciba el rol.
	AdminDirectoCorreo  string
	AdminDirectoAntesDe time.Time
}

// Load lee las variables de entorno y valida lo mínimo.
func Load() (Config, error) {
	c := Config{
		Port:        3000,
		DatabaseURL: strings.TrimSpace(os.Getenv("DATABASE_URL")),
		Env:         strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV"))),
		Flags:       os.Getenv("FLAGS"),
		Version:     version(),

		SitioURL:        strings.TrimRight(strings.TrimSpace(os.Getenv("SITIO_URL")), "/"),
		BrevoClave:      strings.TrimSpace(os.Getenv("BREVO_API_KEY")),
		CorreoRemitente: strings.ToLower(strings.TrimSpace(os.Getenv("CORREO_REMITENTE"))),
		GoogleID:        strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
		GoogleSecreto:   strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_SECRET")),
		AdminEmails:     parseListaCorreos(os.Getenv("ADMIN_EMAILS")),
	}
	if c.Env == "" {
		c.Env = "local"
	}
	if c.Env != "local" && c.Env != "production" && c.Env != "test" {
		return c, fmt.Errorf("APP_ENV desconocido %q: usa local, test o production", c.Env)
	}
	if p := strings.TrimSpace(os.Getenv("PORT")); p != "" {
		n, err := strconv.Atoi(p)
		if err != nil || n < 1 || n > 65535 {
			return c, fmt.Errorf("PORT inválido %q", p)
		}
		c.Port = n
	}
	if c.Env == "production" && c.DatabaseURL == "" {
		return c, fmt.Errorf("en producción DATABASE_URL es obligatoria")
	}
	if c.SitioURL == "" && c.Env != "production" {
		c.SitioURL = fmt.Sprintf("http://localhost:%d", c.Port)
	}
	if c.SitioURL != "" {
		u, err := url.Parse(c.SitioURL)
		if err != nil || u.Host == "" || (u.Path != "" && u.Path != "/") || u.RawQuery != "" || u.User != nil ||
			(u.Scheme != "https" && !(u.Scheme == "http" && c.Env != "production")) {
			return c, fmt.Errorf("SITIO_URL inválida %q: debe ser solo la dirección, por ejemplo https://mi-sitio.onrender.com", c.SitioURL)
		}
	}
	if err := c.leerAdminDirecto(os.Getenv("ADMIN_DIRECTO_CORREO"), os.Getenv("ADMIN_DIRECTO_ANTES_DE")); err != nil {
		return c, err
	}
	if (c.GoogleID == "") != (c.GoogleSecreto == "") {
		return c, fmt.Errorf("GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET van juntas: falta una de las dos")
	}
	if c.GoogleID != "" && c.SitioURL == "" {
		return c, fmt.Errorf("con GOOGLE_CLIENT_ID hace falta SITIO_URL, por ejemplo https://mi-sitio.onrender.com")
	}
	// Brevo necesita las tres cosas a la vez; con una sola a medias el error se ve al arrancar.
	if c.BrevoClave != "" {
		switch {
		case c.CorreoRemitente == "" || !strings.Contains(c.CorreoRemitente, "@") || strings.ContainsAny(c.CorreoRemitente, " <>\r\n"):
			return c, fmt.Errorf("con BREVO_API_KEY hace falta CORREO_REMITENTE: el correo verificado en Brevo")
		case c.SitioURL == "":
			return c, fmt.Errorf("con BREVO_API_KEY hace falta SITIO_URL, por ejemplo https://mi-sitio.onrender.com")
		}
	}
	return c, nil
}

// leerAdminDirecto valida la pareja ADMIN_DIRECTO_CORREO + ADMIN_DIRECTO_ANTES_DE.
// Los errores no repiten el correo: quedan en los registros del servidor.
func (c *Config) leerAdminDirecto(correo, antesDe string) error {
	correo, antesDe = strings.ToLower(strings.TrimSpace(correo)), strings.TrimSpace(antesDe)
	if correo == "" && antesDe == "" {
		return nil
	}
	if correo == "" || antesDe == "" {
		return fmt.Errorf("ADMIN_DIRECTO_CORREO y ADMIN_DIRECTO_ANTES_DE van juntas: falta una de las dos")
	}
	if !strings.Contains(correo, "@") || strings.ContainsAny(correo, " ,;<>\r\n") {
		return fmt.Errorf("ADMIN_DIRECTO_CORREO debe ser un solo correo")
	}
	fecha, err := time.Parse(time.RFC3339, antesDe)
	if err != nil {
		return fmt.Errorf("ADMIN_DIRECTO_ANTES_DE inválida %q: usa fecha, hora y zona, por ejemplo 2026-12-25T02:15:00Z", antesDe)
	}
	c.AdminDirectoCorreo, c.AdminDirectoAntesDe = correo, fecha
	return nil
}

// version devuelve el commit publicado, solo si tiene forma de commit (hexadecimal, hasta 40),
// porque se envía en una cabecera de /healthz.
func version() string {
	for _, k := range []string{"APP_VERSION", "RENDER_GIT_COMMIT"} {
		v := strings.ToLower(strings.TrimSpace(os.Getenv(k)))
		if v == "" {
			continue
		}
		if len(v) > 40 || strings.Trim(v, "0123456789abcdef") != "" {
			return ""
		}
		return v
	}
	return ""
}

// Production indica si el servidor corre en producción.
func (c Config) Production() bool { return c.Env == "production" }

func parseListaCorreos(raw string) []string {
	var out []string
	vistos := map[string]bool{}
	for _, part := range strings.Split(raw, ",") {
		correo := strings.ToLower(strings.TrimSpace(part))
		if correo == "" || vistos[correo] {
			continue
		}
		vistos[correo] = true
		out = append(out, correo)
	}
	return out
}
