# Estado del proyecto

**Fase actual:** 0 unida a `main` (PR #1). Métricas en la rama `ci/metricas`.

## Qué hay

- Servidor Go con portada (siete rutas en orden recomendado), página 404, `/healthz` y `/readyz`.
- Sistema visual v2: tokens de color con contraste medido, tema claro y oscuro, fuentes propias
  (Plus Jakarta Sans y JetBrains Mono, licencia OFL) servidas desde el propio sitio.
- PostgreSQL: migración `0001_base.sql` (usuarios, sesiones, progreso), aplicada sola al arrancar.
- Cabeceras de seguridad con CSP estricta (sin código en línea).
- Interruptores de funciones (`FLAGS`).
- CI: formato, vet, pruebas con PostgreSQL real, govulncheck, prueba de pantalla y construcción de la imagen.
- Despliegue a Cloud Run preparado; se activa al seguir [DESPLIEGUE.md](DESPLIEGUE.md).
- Skills completas: mapa de funciones ([FEATURE_MAP.md](FEATURE_MAP.md)), interruptores con dueño y fecha,
  clasificación de cada PR, escalera de confianza en `AGENTS.md` y enrutador `nexus-mode`.
- Métricas por PR, verificación tras publicar con vuelta atrás automática, vigilancia de `main` e informe semanal: [METRICAS.md](METRICAS.md).

## Pendiente

- Activar facturación (Blaze), crear la base en Neon y ejecutar `scripts/gcp-setup.sh`.
- Fase 1: cuentas e Inicio personal.

## Estructura

```
cmd/server/            arranque, señales, apagado ordenado
internal/config/       variables de entorno
internal/db/           conexión y migraciones (migrations/*.sql)
internal/flags/        interruptores de funciones
internal/web/          rutas HTTP, plantillas, estáticos, seguridad
internal/guardrails/   reglas del proyecto comprobadas en cada cambio
tests/ui/              prueba de pantalla con Playwright
scripts/gcp-setup.sh   configuración única de Google Cloud
```
