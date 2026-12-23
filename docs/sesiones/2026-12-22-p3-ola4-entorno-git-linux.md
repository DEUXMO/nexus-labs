# Sesión 2026-12-22 — P3 Ola 4: Cursos y entornos Git y Linux v2.5

- **Rama:** `feat/fase-3-entorno-git-linux`
- **PR:** [#41](https://github.com/DEUXMO/nexus-labs/pull/41) (**Alto riesgo** — toca `internal/flags/flags.go`, `internal/web/routes.go`, `internal/guardrails/guardrails_test.go` y `.github/workflows/{ci,metricas}.yml`)
- **Estado:** Pendiente de revisión y «Merge» manual del dueño en GitHub Mobile.

## Qué se construyó

1. **Curso Git (`GIT-1…9`, 36 retos en 3 partes)** y **Taller Git v2.5** (`internal/web/static/entornos/git/`):
   - Simulador puro en memoria (`git-sim.js`), `perfil_csp: "estricto"`, `panel_propio: true`, interruptor `entorno-git`.
   - 36 validadores deterministas en `comprobar.js` y suite `tests/entornos/git/probar.cjs`.
2. **Curso Linux (`LIN-1…10`, 40 retos en 3 partes)** y **Terminal Linux v2.5** (`internal/web/static/entornos/linux/`):
   - Sistema de archivos y shell simulados en memoria (`linux-sim.js`), `perfil_csp: "estricto"`, `panel_propio: true`, interruptor `entorno-linux`.
   - 40 validadores deterministas en `comprobar.js` y suite `tests/entornos/linux/probar.cjs`.
3. **Integración y guardrails:**
   - Nuevos interruptores `entorno-git` y `entorno-linux` en `internal/flags/flags.go` (dueño `DEUXMO`, revisión `2027-06-30`).
   - Rutas actualizadas en `internal/web/routes.go` (`git`: 9 niveles; `linux`: 10 niveles).
   - Pruebas Go nuevas (`TestCargarGitYLinux`, `TestRutasGitYLinuxInterruptor`, `TestEntornosGitYLinux`).
   - Nuevos guardrails en `internal/guardrails/guardrails_test.go`: inclusión en `TestSinColoresVSCodeHeredados` y nuevo `TestEntornosEstrictosSinFuncionesPeligrosas`.
   - Pruebas E2E `GITLINUX=1` en `tests/ui/smoke.mjs` (y ruta «Próximamente» apuntando a `/rutas/seguridad`), `ruta-git` y `ruta-linux` en `tests/metricas/medir.mjs`, y actualización de `Makefile`, `.github/workflows/ci.yml`, `.github/workflows/metricas.yml` y docs.

## Auditoría de seguridad (`code-security-reviewer`)

- **Primera pasada:** `CAMBIOS REQUERIDOS` (0 Crítico, 0 Alto, 3 Medio, 5 Bajo).
- **Correcciones aplicadas:**
  - Cuotas `MAX_NODES = 512`, `MAX_FILE_SIZE = 65536` y `MAX_OUTPUT = 65536` en `linux-sim.js` (además de bloqueo de `cp /`, `mv /` y copias/movimientos autorreferentes) y `MAX_OUTPUT = 65536` en `git-sim.js`.
  - Sustitución de regex de `echo >` en `git-sim.js` por análisis lineal sin retroceso.
  - Contrato `postMessage` de `salida.error` corregido en ambos entornos a `{ linea, mensaje, original }` (o `null`).
  - `git-sim.js` ahora devuelve `ok: false` real cuando un comando falla.
  - Correcciones de bordes en `mv notas.txt .`, `head`/`tail -n 0`, `curl` (`JSON.stringify`), `rebase`, `restore`, `cfg.conflicts` y `cfg.head`.
  - Endurecimiento de `comprobar.js`, `entorno.js`, `maxlength="65536"` en ambos `<textarea>`, prevención de doble ejecución al comprobar, guardrail `TestEntornosEstrictosSinFuncionesPeligrosas` y pruebas negativas en `probar.cjs` y `smoke.mjs`.
- **Re-auditoría:** **`APROBADO`** (0 Crítico, 0 Alto, 0 Medio pendientes; nota residual Bajo preexistente sobre SHA-pinning en workflows).

## Qué se probó localmente

- `node --check internal/web/static/entornos/git/*.js internal/web/static/entornos/linux/*.js`: OK.
- `make check` (`gofmt`, `go vet`, `go test`, 6 suites `entornos`: Programación 677/677, Docker 96, Web 12, API 20, Git 36, Linux 40 + pruebas negativas de seguridad): OK.
- `go test -race -count=1 ./internal/...`: OK.
- Cobertura local (sin PostgreSQL): `84.9%`.
- `CHROME_PATH=/usr/bin/google-chrome AULA=1 DOCKER=1 WEB=1 GITLINUX=1 RECUPERAR=1 node tests/ui/smoke.mjs`: OK (`0px` desborde horizontal, salida Git `283px` escritorio / `120px` móvil, salida Linux `283px` escritorio / `121px` móvil, XSS bloqueado, error `postMessage` no vacío y `0` errores de consola).
- `medir.mjs`: `fuera_de_presupuesto: []` (`ruta-git` LCP `872ms` móvil / `144ms` escritorio, CLS `0`, `74 KB`; `ruta-linux` LCP `916ms` móvil / `124ms` escritorio, CLS `0`, `74 KB`).
- Revisión visual de `git-escritorio.png`, `git-movil.png`, `linux-escritorio.png` y `linux-movil.png`: correctas.

## Qué queda pendiente

- Esperar el «Merge» (unir cambios) manual de `DEUXMO` en el PR #40 (Ola 3) y en este PR #41 (Ola 4).
- Resolver posibles conflictos menores al unir si PR #40 entra primero (`flags.go`, `routes.go`, `Makefile`, `ci.yml`, `metricas.yml`, `medir.mjs`, `smoke.mjs`, `guardrails_test.go`, `docs/*`).
- Siguiente paso: **P3 — Ola 5** (Ciberseguridad Blue/Red/Purple).
