# Sesión 2026-12-17 — P3 Ola 1: Curso y Taller Docker (`DOCK-1…8`)

## Qué se pidió

Ejecutar **P3 Ola 1** sobre la rama segura `feat/fase-3-entorno-docker` tras confirmar la fusión del PR #35 en `main`: migrar de forma determinista el curso de Docker (`DOCK-1…8`, 96 retos), construir el Taller Docker aislado bajo el sistema visual v2.5 (`Taller Sereno`), conectar `/rutas/docker` y `/aula/docker/...` con modo de panel propio, pasar auditoría de seguridad y abrir el «Pull Request» (solicitud de cambio) de **Alto riesgo** en GitHub.

## Qué se hizo

- **Curso y migración determinista (`internal/contenido/docker/indice.json`, `DOCK-1.json`…`DOCK-8.json`, `tests/entornos/docker/soluciones-DOCK-1..8.json`):**
  - Migrados los **96 retos** en **8 niveles** (`DOCK-1` a `DOCK-8`, preservando sus identificadores) y **3 partes** (`3+2+3`) con enfoque docente desde cero, sin mezcla de ciberseguridad.
- **Taller Docker v2.5 aislado (`internal/web/static/entornos/docker/`):**
  - `ficha.json`, `entorno.html`, `entorno.css`, `entorno.js`, `docker-sim.js`, `comprobar.js` y `vendor/js-yaml.min.js` funcionando dentro de `<iframe sandbox="allow-scripts">` con CSP `estricto` (sin `unsafe-eval`, sin `Vary: Host`, sin colores heredados de Visual Studio Code ni código en línea).
  - Terminal simulada en memoria, editor multi-archivo con analizador en vivo de `Dockerfile` y `compose.yml`, tabla de inspector de recursos (contenedores, imágenes, volúmenes, redes) y diálogo nativo `<dialog closedby="any">` para ver comandos reales de Docker en terminal local.
- **Aula en modo `panel_propio` e interruptor (`internal/flags/flags.go`, `internal/web/`):**
  - Activado el interruptor `entorno-docker` (`Flag` en rutas para bloquear acceso directo mientras esté apagado).
  - Añadido soporte `PanelPropio` en `entornos_registro.go`, `aula.go`, `aula.html`, `aula.css` y `aula.js` para cursos interactivos completos.
- **Remediaciones tras auditoría de seguridad e inspección visual:**
  - **Ocultación y desbloqueo de `comandos_reales` (`aula.go`, `aula.js`, `entorno.js`):** `escenarioParaAlumno` elimina `comandos_reales` en `GET /datos` mientras el reto no está completado (`Cache-Control: private, no-store`), devuelve `nil` si era la única clave y `POST /completado` desbloquea `comandos_reales` en vivo; el botón de copiar en el modal queda deshabilitado con el mensaje «Completa este reto primero» hasta superarlo.
  - **Limpieza de código muerto y guardrail (`comprobar.js`, `guardrails_test.go`, `unir-solo.sh`):** eliminadas constantes de prueba/solución heredadas de `DOCK-4…8`; añadido `TestSinSolucionesEnEntornos`; protegidas en `DELICADAS` (`scripts/unir-solo.sh`) y en `TestAutoMergeDelicatePathsCoverSecurity` las rutas `internal/flags/flags.go`, `internal/web/aula.go`, `internal/web/routes.go`, `internal/web/templates/aula.html` e `internal/web/static/js/aula.js`.
  - **Borradores cronológicos `v: 2`, generación y rutas seguras (`entorno.js`, `aula.js`, `docker-sim.js`):** formato `{ v: 2, events }` con coalescencia en ediciones seguidas, etiqueta `generacion` contra borradores atrasados, cancelación del temporizador al recargar, respaldo `ping`, normalización `./` + bloqueo de `__proto__`/`constructor`/`prototype` al crear archivos, y `Object.create(null)` + `hasOwnProperty` + filtro en `interpolateDeep` dentro de `docker-sim.js`.
  - **Corrección visual en capturas (`aula.html`, `aula.js`, `aula_test.go`, `smoke.mjs`):** al omitir el servidor un escenario vacío en `DOCK-1.1.1`, la lógica previa mostraba el aviso «El editor está vacío» encima del Taller Docker en `docker-escritorio.png` y `docker-movil.png`; se omitió `#aviso-vacio` en entornos con `panel_propio="si"` y se añadió comprobación automática en escritorio y móvil.
  - **Flujos automáticos y métricas (`ci.yml`, `metricas.yml`, `medir.mjs`, `probar.cjs`, `aula_test.go`, `smoke.mjs`):** arranque rápido con fallo explícito mostrando `server.log`, inclusión de `entorno-docker` y `/rutas/docker` en métricas, pruebas de prototipos y reproducción cronológica `v: 2` en `DOCK-4.3.3` sobre `entorno.js`.

## Probado (`[medido]` antes de abrir el Pull Request #36)

- **`make check`:** `go vet ./...`, los 9 paquetes de Go (incluidos los 13 guardrails), `677/677` comprobaciones de programación y `node tests/entornos/docker/probar.cjs` (**96 retos** iniciales rechazados, **96 soluciones** aprobadas, **135 trampas** rechazadas, **36 flujos reales** de `DOCK-6…8`, prueba `v: 2` en `DOCK-4.3.3` y seguridad de prototipos) aprobados.
- **`go test -race -count=1 ./internal/...`:** 9 paquetes aprobados sin condiciones de carrera.
- **Cobertura Go local (`./internal/...`):** `84.8%` total (`flags` `100.0%`, `contenido` `96.7%`, `web` `92.8%`).
- **`tests/ui/smoke.mjs` (`AULA=1 DOCKER=1 RECUPERAR=1`, Chrome):** todas las comprobaciones en escritorio y móvil aprobadas (ruta de Docker sin idioma previo, `#aviso-vacio` oculto, bloqueo y desbloqueo de comandos reales, protección XSS en terminal, comprobación de `DOCK-1.1.1`, análisis en vivo en `DOCK-4.1.1`, `0px` de desplazamiento horizontal y `0` errores de consola).
- **`tests/metricas/medir.mjs`:** `fuera_de_presupuesto: []`, `CLS: 0`, `accesibilidad: []` (`axe-core`), `ruta-docker` con LCP móvil `820 ms` / escritorio `136 ms` (`74 KB`), y `0` fallos en 400 peticiones paralelas por ruta.
- **Inspección visual de capturas:** revisados `docker-escritorio.png` y `docker-movil.png` regenerados sin avisos superpuestos.
- **Auditoría de seguridad (`code-security-reviewer`, ronda 2):** veredicto **APROBADO** (`0` hallazgos críticos, altos ni medios pendientes).

## Sin probar localmente

- Pruebas contra **PostgreSQL real** (`TEST_DATABASE_URL`), navegadores **Firefox** y **WebKit**, y construcción de la imagen Docker (se verifican en GitHub Actions al subir esta nota).
