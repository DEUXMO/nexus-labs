# Estado del proyecto

**Fase actual:** 1 (cuentas e inicio personal) en la rama `feat/fase-1-cuentas`. Fase 0 y métricas ya en `main`.

## Qué hay

- Servidor Go con portada (siete rutas en orden recomendado), página 404, `/healthz` y `/readyz`.
- Sistema visual v2: tokens de color con contraste medido, tema claro y oscuro, fuentes propias
  (Plus Jakarta Sans y JetBrains Mono, licencia OFL) servidas desde el propio sitio.
- PostgreSQL: migraciones `0001_base.sql` (usuarios, sesiones, progreso) y `0002_intentos_entrada.sql`
  (freno de intentos), aplicadas solas al arrancar.
- Cuentas: Crear cuenta, Entrar, Salir e Inicio personal (racha y XP). Contraseñas con argon2id, sesión en
  cookie `HttpOnly` (`__Host-` y `Secure` en producción), protección contra formularios de otras webs (CSRF)
  y bloqueo de 15 minutos tras 5 fallos seguidos para un mismo correo.
- Cabeceras de seguridad con CSP estricta (sin código en línea).
- Interruptores de funciones (`FLAGS`).
- CI: formato, vet, pruebas con PostgreSQL real, govulncheck, prueba de pantalla y construcción de la imagen.
- Despliegue a Cloud Run preparado; se activa al seguir [DESPLIEGUE.md](DESPLIEGUE.md).
- Skills completas: mapa de funciones ([FEATURE_MAP.md](FEATURE_MAP.md)), interruptores con dueño y fecha,
  clasificación de cada PR, escalera de confianza en `AGENTS.md` y enrutador `nexus-mode`.
- Métricas por PR, verificación tras publicar con vuelta atrás automática, vigilancia de `main` e informe semanal: [METRICAS.md](METRICAS.md).

## Pendiente

- Activar facturación (Blaze), crear la base en Neon y ejecutar `scripts/gcp-setup.sh`.
- Fase 1b: recuperar la contraseña (necesita enviar correos) y, quizá, entrar con Google.
- Fase 2: el aula (editor y retos `LOG-n`); al terminarla se enciende el interruptor `aula`.

## Estructura

```
cmd/server/            arranque, señales, apagado ordenado
internal/config/       variables de entorno
internal/cuentas/      contraseñas, sesiones, freno de intentos (PostgreSQL o memoria)
internal/db/           conexión y migraciones (migrations/*.sql)
internal/flags/        interruptores de funciones
internal/web/          rutas HTTP, plantillas, estáticos, seguridad
internal/guardrails/   reglas del proyecto comprobadas en cada cambio
tests/ui/              prueba de pantalla con Playwright
scripts/gcp-setup.sh   configuración única de Google Cloud
```
