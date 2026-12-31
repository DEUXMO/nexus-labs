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

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/config"
	"github.com/DEUXMO/nexus-labs/internal/constancias"
	"github.com/DEUXMO/nexus-labs/internal/correo"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/db"
	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/fuentes"
	"github.com/DEUXMO/nexus-labs/internal/google"
	"github.com/DEUXMO/nexus-labs/internal/portafolio"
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
	var visibles *ajustes.Servicio
	var oficiales *fuentes.Servicio
	var emitidas *constancias.Servicio
	var portafolios *portafolio.Servicio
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
		visibles = ajustes.NuevoServicio(ajustes.Postgres{Pool: pool})
		oficiales = fuentes.NuevoServicio(fuentes.Postgres{Pool: pool})
		emitidas = constancias.NuevoServicio(constancias.Postgres{Pool: pool})
		portafolios = portafolio.NuevoServicio(portafolio.Postgres{Pool: pool})
		if err := visibles.Cargar(ctx); err != nil {
			log.Error("no se pudo leer qué rutas y lenguajes están activos; se reintenta en unos segundos", "err", err)
		}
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

	if cfg.AdminDirectoCorreo != "" {
		darAdminDirecto(ctx, log, servicio, cfg)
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

	var conGoogle google.Proveedor
	switch {
	case cfg.GoogleID != "":
		conGoogle = google.Cliente{ID: cfg.GoogleID, Secreto: cfg.GoogleSecreto}
	case !cfg.Production():
		conGoogle = &google.Prueba{}
	}

	interruptores := flags.Parse(cfg.Flags)
	if len(cfg.AdminEmails) > 0 && (enviador == nil || cfg.SitioURL == "" || !interruptores.On("recuperar-clave")) {
		log.Warn("ADMIN_EMAILS no puede dar el rol administrador: hace falta «¿Olvidaste tu contraseña?» (interruptor recuperar-clave, BREVO_API_KEY y SITIO_URL)")
	}

	site, err := web.New(web.Options{
		Logger:      log,
		DB:          pinger,
		Cuentas:     servicio,
		Progreso:    avance,
		Ajustes:     visibles,
		Fuentes:     oficiales,
		Constancias: emitidas, Portafolios: portafolios,
		Flags:      interruptores,
		Production: cfg.Production(),
		Version:    cfg.Version,
		Correo:     enviador,
		Buzon:      buzon,
		SitioURL:   cfg.SitioURL,
		Google:     conGoogle,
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

	// Sin base no se guardaría nada, y en local o en las pruebas basta con el botón del panel.
	if oficiales != nil && cfg.Production() {
		go oficiales.Vigilar(ctx, log)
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

// darAdminDirecto aplica ADMIN_DIRECTO_CORREO. Nada de esto impide arrancar: si no se puede dar el rol,
// queda un aviso. El correo no se escribe en los registros.
func darAdminDirecto(ctx context.Context, log *slog.Logger, s *cuentas.Servicio, cfg config.Config) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	cambio, err := s.DarAdminDirecto(ctx, cfg.AdminDirectoCorreo, cfg.AdminDirectoAntesDe)
	switch {
	case errors.Is(err, cuentas.ErrUsuarioNoExiste):
		log.Warn("ADMIN_DIRECTO_CORREO: no hay ninguna cuenta con ese correo; no se dio el rol")
	case errors.Is(err, cuentas.ErrCuentaPosterior):
		log.Warn("ADMIN_DIRECTO_CORREO: la cuenta se creó después de ADMIN_DIRECTO_ANTES_DE; no se dio el rol")
	case errors.Is(err, cuentas.ErrLimiteFuturo):
		log.Warn("ADMIN_DIRECTO_ANTES_DE todavía no ha pasado; no se dio el rol. Usa una fecha y hora ya pasadas")
	case err != nil:
		log.Error("ADMIN_DIRECTO_CORREO: no se pudo dar el rol", "err", err)
	case cambio:
		log.Info("ADMIN_DIRECTO_CORREO: la cuenta ya es administradora; puedes quitar las dos variables")
	default:
		log.Info("ADMIN_DIRECTO_CORREO: la cuenta ya era administradora; no hubo cambios")
	}
}
