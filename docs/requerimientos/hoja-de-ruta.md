# Hoja de ruta y priorización de tareas

## 1. Estrategia de ejecución

1. **Web escritorio (`1440 px`) primero → Móvil (`390 px`) después:** primero validamos el diseño visual v2.5 y la experiencia de taller en escritorio (manteniendo siempre en verde las pruebas actuales de móvil para no romper nada), y una vez consolidado el escritorio ejecutamos la pasada específica de refinamiento móvil (`dvh`, botones táctiles `44×44 px`, barra inferior limpia y botón de tema visible en aula móvil).
2. **Ramas seguras (`rama` → `develop` → `main`):** todo trabajo nuevo sale desde `develop` y se integra primero en `develop` para evitar conflictos en `main`. Nunca se hace push directo a `main`, solo el PR `develop` → `main` publica en Render cuando el dueño lo decide, y nunca se edita `DEUXMO/operacion-fortaleza` mientras siga atendiendo en producción.
3. **Flujo obligatorio de Pull Requests:** cada rama terminada se sube y se abre hacia `develop` mediante el flujo automático (`auto-pr.yml`, con `-f base=main` solo para el PR final `develop` → `main`) para que el dueño reciba la alerta como revisor en **GitHub Mobile**, se completa su ficha en español sencillo con vistas previas cuando haya diseño visual, y se acompaña de su nota de sesión en `docs/sesiones/`.

---

## 2. Priorización ordenada (`P0` → `P5`)

| Prioridad | Rama / Estado | Qué entrega | Clasificación y pausa |
|---|---|---|---|
| **P0** *(Hecho · PR #31 unido)* | `seguridad/blindar-unir-solo-y-guardrails` | Corrección de rutas delicadas en `unir-solo.sh`, guardrails de `allow-same-origin` / `e.origin` / secretos / inline, `SITIO_URL` en `entornos.go`, documentación sincronizada | **Alto riesgo** *(unido en `main`)* |
| **Fix alertas** *(Hecho · PR #32 unido)* | `fix/notificaciones-github-mobile` | Apertura vía robot con revisor `DEUXMO`, mención `@DEUXMO` en avisos pendientes, ramas `seguridad/` y `ci/` en modo solo-aviso, y protección de `docs/diseno/` | **Alto riesgo** *(unido en `main`)* |
| **P1** *(Hecho · PR #33 y #34 unidos)* | `docs/diseno-v2-5-reestructura` | Carpeta `docs/requerimientos/` + **6 maquetas Web v2.5** + **6 maquetas de Entornos v2.5** | **Propuesta visual** *(unido en `main`)* |
| **P2** *(Hecho · PR #35 unido)* | `feat/fase-3-nucleo-y-ui-web` | Aplicación del diseño Web v2.5 en CSS/plantillas, corrección de contraste `--borde-control`, generalización multi-entorno de `contenido.go`, `entornos_registro.go` y `aula.js` (`postMessage` v2), manteniendo los 216 retos intactos | **Alto riesgo** *(unido en `main`)* |
| **P3 — Ola 1** *(Hecho · PR #36 unido)* | `feat/fase-3-entorno-docker` | Primer entorno migrado: `docker-sim.js` adaptado en caja aislada v2.5 (`panel_propio: true`, CSP `estricto`) + `DOCK-1…8` (96 retos, 3 partes `3+2+3`) + 96 pruebas deterministas + pruebas E2E en 3 navegadores detrás de `entorno-docker` | **Alto riesgo** *(unido en `main`)* |
| **P3 — Ola 2** *(Hecho · PR #38 y #39 unidos)* | `feat/fase-3-entorno-web` | Curso Web (`WEB-1…8`, 32 retos en 2 partes) con **Taller Web** (`srcdoc` + `data:`, CSP `preview-web`) y **Cliente de API** en memoria (CSP `estricto`) + ajuste visual móvil/escritorio | **Alto riesgo** *(unido en `main`)* |
| **P3 — Ola 3** *(Hecho en `develop` · PR #40)* | `feat/fase-3-entorno-datos` | Curso Bases de datos (`SQL-1…8` y `NOSQL-1…8`, 64 retos en 2 partes) con **Consola SQL** y **Explorador NoSQL** en memoria (CSP `estricto`) + protección `M1` en `/datos` y `/completado` detrás de `entorno-sql` y `entorno-nosql` | **Alto riesgo** *(entra a `main` con `develop → main`)* |
| **P3 — Ola 4** *(Hecho · PR #41 unido)* | `feat/fase-3-entorno-git-linux` | Cursos **Git** (`GIT-1…9`, 36 retos) y **Linux** (`LIN-1…10`, 40 retos) con **Taller Git** y **Terminal Linux** en memoria (CSP `estricto`, `panel_propio: true`) + guardrail de entornos estrictos | **Alto riesgo** *(unido en `main`)* |
| **P3 — Ola 5** *(Hecho · PR #43 y #44 unidos)* | `feat/fase-3-entorno-seguridad` | Ciberseguridad (`SEG-1…16`, 64 retos incl. Red Team CTF `T17…T27`, diseño Etapa 9) | **Alto riesgo** *(unido en `main`)* |
| **Entrega 0** *(Hecho · PR #45 unido)* | `feat/fase-4-base-roles-y-lobbies` | 2 roles (`estudiante`/`administrador`, `0005_roles.sql`), `/inicio` con progreso real, `/admin`, Etapa 10 y limpieza de botones duplicados en `panel_propio` | **Alto riesgo** *(unido en `main`)* |
| **Guía Rápida + Radar** | Siguiente rama | Guía rápida de referencia, Radar de progreso y motor semanal multi-fuente | Cambio visible *(con flag)* |
| **P4 — Pasada Móvil** | `feat/fase-3-pulido-movil` | Refinamiento dedicado a `390 px` en todas las pantallas y entornos migrados (tema en aula móvil, `dvh`, `scroll-padding-bottom`, barra inferior) | Propuesta móvil + Cambio visible |
| **P5 — Corte** | `feat/fase-5-migracion-progreso` | Migración opcional de cuentas y progreso desde `operacion-fortaleza` (traduciendo `LOG-n` y `DOCK-n`), verificación en Render + Neon y retiro controlado de v1 | **Alto riesgo** |

---

## 3. Equipo permanente y separación estricta de responsabilidades (`dev-team-orchestrator`)

Para evitar conflictos al trabajar en paralelo y garantizar que quien escribe el código no es quien lo aprueba:

- **Coordinador:** gestiona ramas, PRs, documentación maestro, `internal/flags/flags.go` y `internal/web/routes.go`.
- **Diseñador UI/UX (`ui-ux-designer`):** dueño exclusivo de `docs/diseno/**`; entrega maquetas y tokens WCAG antes de programar.
- **Backend (`backend-dev`):** dueño exclusivo de `internal/contenido/**`, `internal/progreso/**`, migraciones nuevas `000N_*.sql` y handlers Go en `internal/web/*.go`.
- **Frontend (`frontend-dev`):** dueño exclusivo de `internal/web/templates/*.html`, `internal/web/static/css/*.css`, `internal/web/static/js/*.js` y `internal/web/static/entornos/<nombre>/**`.
- **QA (`qa-tester`):** dueño de `tests/entornos/**`, `tests/ui/**` y `internal/guardrails/guardrails_test.go`; verifica pruebas dobles, navegadores y presupuesto.
- **Revisor de Seguridad (`code-security-reviewer`):** auditoría independiente en solo lectura antes de cada PR sensible.
- **DevOps (`devops-cicd`):** flujos en `.github/workflows/`, `Dockerfile`, `render.yaml` y `scripts/*.sh`.

## 4. Cuándo pediremos tu confirmación

1. **Al presentar las maquetas de `P1` (y luego las de Móvil en `P4`):** para recibir tu «sí» visual antes de tocar código de pantallas.
2. **En Pull Requests de Alto riesgo o zonas delicadas:** para que pulses **Merge** en GitHub Mobile tras ver todas las pruebas en verde.
3. **Al encender un interruptor o publicar en Render / Neon.**
