# Sesión 2026-12-23 — Entrega 0: 2 roles, Lobbies y marco unificado

- **Rama:** `feat/fase-4-base-roles-y-lobbies`
- **PR:** [#45](https://github.com/DEUXMO/nexus-labs/pull/45) (**Alto riesgo** — toca `internal/db/migrations/0005_roles.sql`, cuentas/roles, `internal/web/admin.go`, `internal/guardrails/guardrails_test.go` y `scripts/unir-solo.sh`)
- **Estado:** Pendiente de revisión, CI en verde y «Merge» (unión) manual del dueño en GitHub.

## Qué se construyó

1. **Etapa 10 en `docs/diseno/10-academia-roles-y-lobbies-v2-5/`** (y referencia en `docs/diseno/README.md`):
   - 6 capturas aprobadas de escritorio (Lobby del Estudiante, Lobby del Administrador e interior de módulo Git en v2.5) junto con sus 3 fuentes HTML.
2. **Base de roles (`estudiante` y `administrador`):**
   - Migración append-only `internal/db/migrations/0005_roles.sql` (`users.role`, valor por defecto `'estudiante'`, `CHECK` cerrado a los 2 roles).
   - Variable `ADMIN_EMAILS` en `internal/config` (cableada en `cmd/server/main.go` tanto para PostgreSQL como para memoria local).
   - Métodos `ListarUsuarios` y `CambiarRol` (con `FOR UPDATE` en PostgreSQL y mutex en memoria) y protección `ErrUltimoAdmin` en `internal/cuentas`.
3. **Lobby del Estudiante (`/inicio`), cabecera y `/cuenta`:**
   - Contador de retos en singular/plural (`1 reto` / `N retos`) dentro del marcador.
   - Barras `<progress class="ruta-progreso">` con avance real por ruta.
   - Enlace condicional `Panel admin` en `layout.html` solo para administradores y fila `Rol` en `cuenta.html`.
4. **Panel de Administración (`/admin`):**
   - Nuevos `internal/web/admin.go`, `admin_test.go`, `templates/admin.html` y `templates/prohibido.html` (`403` para estudiantes, `303 /entrar` sin sesión).
   - Tarjetas de estado, tabla real de módulos, tabla `FLAGS` en solo lectura (con `white-space: nowrap` en nombres de interruptores y fechas de revisión), gestión de roles con CSRF y bandeja de actualizaciones preparada para el motor semanal multi-fuente.
5. **Limpieza del marco compartido `panel_propio`:**
   - En `aula.html`: pestaña renombrada a «Entrega del reto», `{{.Version}}` movido a `#estado-guardado` y barra `.ide-estado` oculta cuando `PanelPropio` es verdadero.
   - En los 6 entornos (`web`, `api`, `git`, `linux`, `docker` y `seguridad`): `CAPACIDADES.ejecutar = false` para ocultar el botón exterior `#ejecutar` duplicado.
   - Eliminado el `#btn-reset` interno duplicado en `git` y `linux` (se mantiene en `seguridad` porque lo exige `smoke.mjs` hasta su próxima revisión).
   - Colores de contenedor y `cssBase` adaptados al tema claro/oscuro en `web/entorno.{css,js}`.
6. **Guardrails, pruebas y documentación:**
   - `0005_roles.sql` e `internal/web/admin.go` añadidos a `internal/guardrails/guardrails_test.go` y `scripts/unir-solo.sh`.
   - Actualizados `internal/web/aula_test.go`, `tests/ui/smoke.mjs` (comprobación de `#ejecutar` oculto y bloque `ADMIN=1` con re-inicio de sesión entre vistas), `docs/FEATURE_MAP.md` y `docs/README.md`.

## Qué se probó localmente

- `make fmt && make check` (tras los micro-pulidos finales): **EXIT 0** (`gofmt`, `go vet`, tests Go + guardrails y 7 suites de entornos: Programación `677/677`, Docker `96`, Web `12`, API `20`, Git `36`, Linux `40`, Seguridad `64`).
- `go test -count=1 -race ./...`: **EXIT 0** en todos los paquetes (`config`, `contenido`, `correo`, `cuentas`, `db`, `flags`, `guardrails`, `progreso`, `web`).
- `TEST_DATABASE_URL=... go test -count=1 -coverprofile=... ./internal/...` contra PostgreSQL 16 real (`postgres:16` temporal, eliminado tras la prueba): **EXIT 0**, cobertura total **`92.0 %`** (supera el `91.8 %` de `main`; `admin.go` y `calcularProgresoRutas` al `100 %`).
- Ajuste tras la primera corrida de CI en `#45`: en `tests/ui/smoke.mjs` la aserción de bloqueo RoE ahora comprueba `bloqueado` y `rango autorizado` (texto real de `seguridad-sim.js`), y se ampliaron las pruebas de `/admin`, `calcularProgresoRutas`, roles y `ADMIN_EMAILS`. Re-verificado con `make fmt && make check && go test -count=1 -race ./...` (**EXIT 0**).
- Verificación visual y funcional con Playwright/Chrome (`1440×900` oscuro/claro y `390×844` móvil): `0` errores de consola/página, `0px` de desborde horizontal en escritorio y móvil; capturas revisadas visualmente (`entrega0_inicio_oscuro.png`, `entrega0_inicio_claro.png`, `entrega0_admin_oscuro.png`, `entrega0_admin_claro.png`, `entrega0_admin_movil.png`, `entrega0_web_claro.png`, `entrega0_git_oscuro.png`, `entrega0_seg_claro.png`). Puerto `3105` liberado y binario temporal eliminado.

## Qué queda sin probar localmente

- `make ui` en Chromium/Firefox/WebKit (sin `node_modules` en este entorno; se ejecuta en la CI de GitHub Actions).
- `make metricas` (se ejecuta en la CI del PR).
- Despliegue real en Render con `ADMIN_EMAILS` y correos reales por Brevo.

## Siguiente paso recomendado

- Tras el **Merge** manual de `#45` por `DEUXMO` y configurar `ADMIN_EMAILS` en Render, abordar **Entrega 1: `03 · Bases de Datos`** (único módulo aún marcado como «Próximamente»), empezando por su propuesta visual v2.5 en escritorio con las 2 caras y los 5 entornos reales de `operacion-fortaleza` (PostgreSQL, MySQL, MongoDB, Redis y Neo4j).
