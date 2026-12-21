# Sesión 2026-12-21 — P3 Ola 2: Curso y entornos Taller Web y Cliente de API

## Qué se hizo

- Se habilitaron los interruptores (`flags`) `entorno-web` y `entorno-api` en `internal/flags/flags.go` (dueño `DEUXMO`, revisión `2027-06-30`) y se activó la ruta `web` con 8 niveles en `internal/web/routes.go`.
- Se creó el contenido del curso **Web (Frontend y Backend API)** en `internal/contenido/web/` (`indice.json` y `WEB-1.json` a `WEB-8.json`): 2 partes, 8 niveles y **32 retos** (`WEB-1..3` con `entorno: "web"` y `WEB-4..8` con `entorno: "api"`).
- Se implementó **Taller Web v2.5** (`internal/web/static/entornos/web/`): editor HTML/CSS/JS con doble caja aislada (`<iframe id="visor-previo" sandbox="allow-scripts">`), documento HTML inyectado vía `srcdoc` (compatible con WebKit bajo `frame-ancestors 'self'`), subrecursos CSS y JS en URLs `data:` autocontenidas y comprobación determinista sin código en línea ni colores heredados de VS Code.
- Se ajustó `cspPerfilPreviewWeb` en `internal/web/entornos_registro.go` a `script-src 'self' data:; style-src 'self' data:;` manteniendo `connect-src 'none'`, `worker-src 'none'`, `frame-src blob:`, `child-src blob:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'self'` y cero `unsafe-inline` / `unsafe-eval`.
  - **Motivo técnico:** `entorno.html` corre con `sandbox="allow-scripts"` (origen opaco `null`), por lo que Chromium bloqueaba cargar subrecursos `blob:null/<uuid>` desde el sub-iframe aislado (`Not allowed to load local resource`). Con `data:` los subrecursos funcionan sin relajar `unsafe-inline` ni abrir la red.
- Se implementó **Cliente de API v2.5** (`internal/web/static/entornos/api/`): perfil `estricto`, simulador HTTP en memoria (`api-sim.js`) protegido con `Object.create(null)` y sin `eval`, `fetch` ni red externa.
- Se añadieron pruebas deterministas (`tests/entornos/web/`, `tests/entornos/api/`), pruebas de Go y guardrails (`internal/guardrails/guardrails_test.go`, `internal/contenido/contenido_test.go`, `internal/web/aula_test.go`, `internal/web/ruta_test.go`), pruebas de pantalla (`tests/ui/smoke.mjs`), métricas (`tests/metricas/medir.mjs`), `Makefile`, `.github/workflows/ci.yml` y `.github/workflows/metricas.yml`.
- Se actualizaron `docs/ENTORNOS.md`, `docs/README.md` y `docs/requerimientos/hoja-de-ruta.md`.

## Qué se probó localmente

- `gofmt -w internal/` y `node --check internal/web/static/entornos/web/entorno.js`: sin errores.
- `make check` (`go vet`, 9 paquetes de Go incluyendo guardrails, 677/677 pruebas de programación, 96/96 Docker, 12/12 Web y 20/20 API): **100 % en verde**.
- `go test -race -count=1 ./internal/...`: **9/9 paquetes en verde**.
- Cobertura Go local (`go test -coverprofile`): **84,9 % total** (`flags` 100,0 %, `web` 92,9 %, `contenido` 96,7 %).
- `tests/ui/smoke.mjs` con `CHROME_PATH=/usr/bin/google-chrome`, `AULA=1 DOCKER=1 WEB=1 RECUPERAR=1`: **todas las comprobaciones pasaron**, incluidos `web-escritorio`, `web-movil`, `api-escritorio` y `api-movil` con **0 errores de consola** y **0 px de scroll horizontal**.
- `tests/metricas/medir.mjs`: **fuera_de_presupuesto: []**, **CLS: 0**, **accesibilidad: []**, **fallos: 0**, incluyendo `ruta-web` (móvil: LCP 876 ms, 73 KB; escritorio: LCP 136 ms, 73 KB).
- Inspección visual de capturas: `web-escritorio.png`, `web-movil.png`, `api-escritorio.png` y `api-movil.png` (la vista previa aplica estilos CSS reales en la caja doble).

## Auditoría de seguridad independiente

- Veredicto de `code-security-reviewer` (solo lectura): **APROBADO** (0 críticos, 0 altos).
- Observaciones defensivas para seguimiento en PRs posteriores (no bloqueantes):
  - **Media (`M1`):** validar el interruptor específico del entorno (`entorno-api`) en `handleAulaDatos` y `handleAulaCompletado` para que `WEB-4..8` no respondan si `entorno-web` está encendido y `entorno-api` está apagado.
  - **Bajas (`B1..B5`):** validar `Number.isFinite` y no-negativo en `precio`/`stock` (`api-sim.js`), exigir `typeof === 'string'` en `esClaveSegura` y usar `Object.create(null)` en `copiarArchivosPlano` (`web/entorno.js`), acotar tamaño de borradores/URLs `data:` y de entrada en `comprobar.js`, y fijar acciones de terceros por SHA completo en workflows.
  - **Informativas (`I1..I4`):** guardrail adicional sobre `static/entornos/web/*.js`, comparación exacta de tokens didácticos en `api-sim.js`, sanitización recursiva si el simulador crece y manejo visual de `SyntaxError` en `app.js` del alumno.

## Estado de publicación

- Clasificación del PR: **Alto riesgo** (toca `internal/flags/`, `internal/web/routes.go`, `internal/web/entornos_registro.go` y `.github/workflows/`). No se une solo (`unir-solo.yml`); espera revisión y «Merge» manual de `DEUXMO`.
- Queda pendiente en la próxima ola de P3 continuar con el siguiente curso/entorno de la hoja de ruta y abordar `M1`/`B1..B5` si se prioriza el endurecimiento.
