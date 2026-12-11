// Package config lee la configuración del servidor desde variables de entorno.
// Todo lo que cambia entre local, CI y producción entra por aquí, nunca escrito en el código.
package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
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
}

// Load lee las variables de entorno y valida lo mínimo.
func Load() (Config, error) {
	c := Config{
		Port:        3000,
		DatabaseURL: strings.TrimSpace(os.Getenv("DATABASE_URL")),
		Env:         strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV"))),
		Flags:       os.Getenv("FLAGS"),
		Version:     version(),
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
	return c, nil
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
