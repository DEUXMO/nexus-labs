# Sesión 2026-12-17 — P2: Núcleo multi-entorno, ruta en 6 partes y UI Web v2.5

## Qué se pidió

Ejecutar **P2** sobre la rama segura `feat/fase-3-nucleo-y-ui-web` a partir de las maquetas aprobadas en **P1** (Web v2.5 y entornos Etapa 8), pasar una verificación independiente de QA y auditoría de seguridad, abrir el Pull Request de **Alto riesgo** mediante `auto-pr.yml` para avisar a GitHub Mobile y responder con alternativas de despliegue además de Render y Neon.

## Qué se hizo

- **Commit principal P2 (`c0e4c49`) y Pull Request #35** abierto por `app/github-actions` con revisión solicitada a `DEUXMO`, clasificado como **Alto riesgo**:
  - **Núcleo multi-entorno y perfiles CSP (`internal/web/entornos_registro.go`, `internal/web/entornos.go`, `internal/contenido/contenido.go`):** descubrimiento automático de entornos por `ficha.json`, validación de interruptor `entorno-<nombre>`, tres perfiles CSP (`estricto`, `worker-wasm` y `preview-web` con cierre seguro a `estricto`), contrato `postMessage` v2 (`estado` con fases `cargando`/`listo`/`error` y `capacidades`), y soporte completo para cursos sin elección de lenguaje (`"lenguajes": []`) incluyendo múltiples archivos en `inicial` sin `escenario` y valores por defecto en vista de aula.
  - **Sistema visual Web v2.5 «Taller Sereno» y ruta en 6 Partes (`app.css`, `aula.css`, `entorno.css`, `entorno.html`, `entorno.js`, `aula.js`, plantillas `layout.html`, `partes.html`, `inicio.html`, `ruta.html`, `aula.html`):** vista maestro-detalle y las **6 Partes** de Programación (`5+3+3+3+2+2` con resúmenes de una línea, manteniendo intactos los 18 IDs `LOG-1…18` y la regla `DOCK-n`), Taller NEXUS sin colores heredados de Visual Studio Code, explorador plegable, 4 estados obligatorios (cargando, editor vacío con restauración, error con reintento sin pérdida de código y éxito), contraste oscuro de controles ajustado a `#5e7393` (`3,23:1` sobre superficie elevada) y nodos móviles de `24×24 px` sin recorte horizontal.
  - **Guardrails y documentación (`internal/guardrails/guardrails_test.go`, `scripts/unir-solo.sh`, `docs/ENTORNOS.md`, `docs/FEATURE_MAP.md`, `docs/README.md`, `docs/diseno/README.md`):** protección de `entornos_registro.go` en `DELICADAS`, regla `TestSinColoresVSCodeHeredados`, detección de atributos inline sin comillas y exigencia de `sandbox="allow-scripts"` en cualquier `<iframe>` bajo `internal/web/static/entornos/`.
  - **Refuerzo de cobertura (`aula_test.go`, `contenido_test.go`, `ruta_test.go`):** añadidas pruebas unitarias para todas las ramas nuevas del núcleo multi-entorno (`cargarEntornos`, `tipoPorExtension`, respaldos de `construirVistaAula`, validación de contenido y estado `pronto` en `calcularPartes`) para superar holgadamente la base de `main` también con PostgreSQL real.
- **Alcance diferido explícitamente a `P3 Ola 5`:** de `docs/requerimientos/funcionales.md`, quedan para `P3 Ola 5` la barra superior de 4 destinos, el indicador «Parte actual» en `/inicio`, el selector de 3 temas en `/cuenta` y el diálogo modal (`<dialog>`) de Guía rápida en el aula.

## Probado (`[medido]` sobre la versión final)

- **`make check`:** `gofmt -l .`, `go vet ./...`, los 9 paquetes de Go (incluidos los 12 guardrails) y `677/677` comprobaciones de retos Python y JavaScript (`tests/entornos/programacion/probar.cjs`) aprobados.
- **`go test -race -count=1 ./internal/...`:** `9/9` paquetes aprobados sin condiciones de carrera.
- **Cobertura de Go (`./internal/...`):** `84.8%` local sin PostgreSQL frente a `82.5%` medido en `main` (`+2.3` puntos; `internal/contenido` `96.7%`, `internal/web` `93.1%`).
- **`tests/ui/smoke.mjs` (`PORT=3108 AULA=1 RECUPERAR=1`, Chromium):** `157/157` comprobaciones aprobadas en escritorio y móvil, temas claro y oscuro, con `0` errores de consola.
- **`tests/metricas/medir.mjs` (`PORT=3108`, Chromium):** `fuera_de_presupuesto: []`, `CLS = 0` en las 6 páginas, peso máximo `82 KB` (presupuesto `200 KB`), LCP móvil máximo `1032 ms` / escritorio máximo `140 ms`, `0` violaciones graves o críticas en `axe-core`, y servidor `p95 <= 14.8 ms` (`0` fallos).
- **Inspección visual de capturas:** revisados `aula-escritorio-reto.png` y `aula-movil-reto.png` regenerados tras el ajuste final móvil.
- **Auditoría de seguridad independiente (`code-security-reviewer`):** veredicto **APROBADO** con `0` hallazgos Críticos, Altos, Medios ni Bajos.

## Sin probar

- Pruebas contra **PostgreSQL real** (`TEST_DATABASE_URL` no configurada localmente) y navegadores **Firefox** y **WebKit** (se ejecutan automáticamente en GitHub Actions `ci.yml` → `otros-navegadores` tras subir esta nota de sesión).
