// Comando server arranca NEXUS LABS.
//
//	go run ./cmd/server            # sin base de datos (solo pantallas)
//	DATABASE_URL=postgres://... go run ./cmd/server
//	go run ./cmd/server -migrate   # aplica migraciones y termina
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/config"
	"github.com/DEUXMO/nexus-labs/internal/correo"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/db"
	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
	"github.com/DEUXMO/nexus-labs/internal/web"
)

func main() {
	if err := run(); err != nil {
		slog.Error("el servidor se detuvo", "err", err)
		os.Exit(1)
	}
}

func run() error {
	onlyMigrate := flag.Bool("migrate", false, "aplica las migraciones pendientes y termina")
	flag.Parse()

	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	slog.SetDefault(log)

	cfg, err := config.Load()
	if err != nil {
		return err
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var pinger web.Pinger
	var servicio *cuentas.Servicio
	var avance *progreso.Servicio
	if cfg.DatabaseURL != "" {
		pool, err := db.Open(ctx, cfg.DatabaseURL)
		if err != nil {
			return err
		}
		defer pool.Close()
		applied, err := db.Migrate(ctx, pool)
		if err != nil {
			return err
		}
		if len(applied) > 0 {
			log.Info("migraciones aplicadas", "nombres", applied)
		}
		pinger = pool
		servicio = cuentas.NuevoServicio(cuentas.Postgres{Pool: pool}).ConAdmins(cfg.AdminEmails)
		avance = progreso.NuevoServicio(progreso.Postgres{Pool: pool})
	} else {
		if *onlyMigrate {
			return errors.New("-migrate necesita DATABASE_URL")
		}
		servicio = cuentas.NuevoServicio(cuentas.NuevaMemoria()).ConAdmins(cfg.AdminEmails)
		log.Warn("arrancando sin base de datos: /readyz responderá 503 y las cuentas viven en memoria (se pierden al reiniciar)")
	}
	if *onlyMigrate {
		return nil
	}

	// Correos: Brevo si hay clave; si no, fuera de producción, un buzón de prueba en memoria.
	var enviador correo.Enviador
	var buzon *correo.Buzon
	switch {
	case cfg.BrevoClave != "":
		enviador = correo.Brevo{Clave: cfg.BrevoClave, Remitente: cfg.CorreoRemitente, NombreRemitente: "NEXUS LABS"}
	case !cfg.Production():
		buzon = &correo.Buzon{}
		enviador = buzon
		log.Warn("correos de prueba: se guardan en memoria y no se envían (define BREVO_API_KEY para enviarlos)")
	default:
		log.Info("sin BREVO_API_KEY: «¿Olvidaste tu contraseña?» queda oculto")
	}

	interruptores := flags.Parse(cfg.Flags)
	if len(cfg.AdminEmails) > 0 && (enviador == nil || cfg.SitioURL == "" || !interruptores.On("recuperar-clave")) {
		log.Warn("ADMIN_EMAILS no puede dar el rol administrador: hace falta «¿Olvidaste tu contraseña?» (interruptor recuperar-clave, BREVO_API_KEY y SITIO_URL)")
	}

	site, err := web.New(web.Options{
		Logger:     log,
		DB:         pinger,
		Cuentas:    servicio,
		Progreso:   avance,
		Flags:      interruptores,
		Production: cfg.Production(),
		Version:    cfg.Version,
		Correo:     enviador,
		Buzon:      buzon,
		SitioURL:   cfg.SitioURL,
	})
	if err != nil {
		return err
	}

	srv := &http.Server{
		Addr:              fmt.Sprintf(":%d", cfg.Port),
		Handler:           site.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      120 * time.Second, // Python del aula pesa ~6 MB: en un móvil lento tarda
		IdleTimeout:       60 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		log.Info("servidor escuchando", "url", fmt.Sprintf("http://localhost:%d", cfg.Port), "entorno", cfg.Env)
		errCh <- srv.ListenAndServe()
	}()

	select {
	case err := <-errCh:
		if !errors.Is(err, http.ErrServerClosed) {
			return err
		}
	case <-ctx.Done():
		log.Info("apagando: se terminan las peticiones en curso")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return srv.Shutdown(shutdownCtx)
	}
	return nil
}
