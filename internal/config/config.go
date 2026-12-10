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
	// Port es el puerto HTTP. Cloud Run lo entrega en la variable PORT.
	Port int
	// DatabaseURL es la conexión a PostgreSQL. Vacía = el servidor arranca sin base de datos
	// (útil para ver las pantallas en local); /readyz lo indica.
	DatabaseURL string
	// Env distingue "local" de "production". En producción se exige HTTPS (HSTS).
	Env string
	// Flags activa funciones nuevas sin desplegar código nuevo (ver internal/flags).
	Flags string
}

// Load lee las variables de entorno y valida lo mínimo.
func Load() (Config, error) {
	c := Config{
		Port:        3000,
		DatabaseURL: strings.TrimSpace(os.Getenv("DATABASE_URL")),
		Env:         strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV"))),
		Flags:       os.Getenv("FLAGS"),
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

// Production indica si el servidor corre en producción.
func (c Config) Production() bool { return c.Env == "production" }
