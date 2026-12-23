# Sesión 2026-12-23 — Sincronización de `develop` con `main`

- **Rama:** `ci/sincronizar-develop-con-main` (creada desde `origin/develop`)
- **Base del PR:** `develop` (**Alto riesgo** — toca `.github/workflows/{ci,metricas}.yml`, `scripts/unir-solo.sh`, `internal/guardrails/guardrails_test.go`, `internal/flags/flags.go`, `internal/web/routes.go` y migración `0005_roles.sql` procedente de `main`)
- **Motivo:** al revisar las ramas se detectó que `develop` ya existía con **PR #40** (Bases de datos SQL/NoSQL + protección M1) y **PR #42** (flujo `rama → develop → main`), mientras que `main` avanzó con **PR #43/#44** (Ciberseguridad v2.5) y **PR #45** (Entrega 0: 2 roles, `/inicio`, `/admin` y marco unificado, ya unido en `3474c42`).

## Qué se integró

1. **Merge de `origin/main` (`3474c42`) sobre `origin/develop` (`ad125b3`):**
   - Conflictos resueltos conservando ambos lados en `.github/workflows/ci.yml`, `.github/workflows/metricas.yml`, `Makefile`, `docs/README.md` y `docs/requerimientos/hoja-de-ruta.md`.
   - `ci.yml` conserva `branches: [main, develop]`, `cancel-in-progress` protegido en ambas ramas y activa los **9 entornos** (`programacion`, `docker`, `web`, `api`, `sql`, `nosql`, `git`, `linux`, `seguridad`) en Chrome, Firefox y WebKit.
   - `metricas.yml` activa todos los interruptores de los 7 módulos y `tests/metricas/medir.mjs` mide tanto `ruta-datos` como `ruta-seguridad`.
   - `internal/guardrails/guardrails_test.go` conserva `0005_roles.sql`, `internal/web/admin.go`, los CSS de `sql`, `nosql` y `seguridad`, y `TestFlujoDevelopSeguro`.
   - `scripts/unir-solo.sh` conserva `internal/web/admin\.go` en `DELICADAS` y el flujo `develop` (`SOLO_AVISAR=true`, `BASE`, bloqueo de despliegue cuando `BASE != main`), y ahora dispara automáticamente `promover-develop.yml` al unir un PR en `develop`.
   - Nuevo `.github/workflows/promover-develop.yml` (y `workflow_dispatch` en `ci.yml`): al pasar la CI en `develop`, abre o actualiza automáticamente el PR `develop → main`, dispara CI/Métricas si faltan y avisa al dueño en GitHub Mobile para un único clic manual de **Merge** (sin auto-merge a producción).
   - `TestFlujoDevelopSeguro` ampliado para blindar `promover-develop.yml` (sin auto-merge) y su disparo desde `unir-solo.sh`.
2. **Coherencia del marco `panel_propio` y `smoke.mjs` con las 7 rutas activas:**
   - `internal/web/static/entornos/sql/entorno.js` y `nosql/entorno.js`: `CAPACIDADES.ejecutar = false` para ocultar el botón exterior duplicado `Ejecutar` (manteniendo `#btn-reset-db`).
   - `tests/ui/smoke.mjs`: comprueba `#ejecutar` exterior oculto en Consola SQL y Explorador NoSQL, y actualiza la comprobación de «Próximamente» para que cuando `DATOS=1` y `SEGURIDAD=1` estén activos confirme que las 7 rutas están abiertas.

## Qué se probó localmente

- Sin marcadores de conflicto y `bash -n scripts/unir-solo.sh`: OK.
- `make fmt && make check`: **EXIT 0** — **9 suites de entornos** OK (`programacion 677/677`, `docker 96`, `web 12`, `api 20`, `sql 32`, `nosql 32`, `git 36`, `linux 40`, `seguridad 64`).
- `go test -count=1 -race ./...`: **EXIT 0** en todos los paquetes (incluidos `TestFlujoDevelopSeguro`, `TestEntornosSQLYNoSQLYProteccionM1`, `TestAdminAccesoYRoles` y `TestAdminEstadosDBYErrores`).
- Cobertura de `./internal/...` contra **PostgreSQL 16 temporal** (eliminado al terminar): **`92.1 %`**.
- Playwright/Chrome (`1440×900` oscuro, todos los interruptores encendidos): `0` errores, `0px` de desborde en `/inicio`, `/admin` (**`7 de 7` módulos disponibles**), `/rutas/datos`, `/rutas/seguridad`, `SQL-1.1.1` (`#ejecutar` exterior oculto) y `NOSQL-1.1.1` (`#ejecutar` exterior oculto). Puerto `3106` libre y binario temporal eliminado.

## Sin probar localmente

- `make ui` completo en Chromium/Firefox/WebKit y `make metricas` (se ejecutan en la CI del PR).
- Despliegue real en Render (no se despliega desde `develop`; ocurrirá tras el siguiente PR `develop → main`).

## Siguiente paso

- Una vez en verde, **Merge** («unir») manual de este PR hacia **`develop`**.
- Después, abrir un único PR **`develop` → `main`** para publicar Bases de datos (`SQL` + `NoSQL`) y activar definitivamente el flujo `rama → develop → main` en producción (Render).
