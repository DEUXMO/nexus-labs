# Sesión 2026-12-21 — P3 Ola 3: Curso Bases de datos (Consola SQL y Explorador NoSQL)

## Qué se hizo

- Se agregaron los interruptores `entorno-sql` y `entorno-nosql` en `internal/flags/flags.go` (dueño `DEUXMO`, revisión `2027-06-30`) y se activó la ruta `datos` con 16 niveles en `internal/web/routes.go`.
- Se implementó el hallazgo defensivo **M1** de la auditoría anterior en `internal/web/aula.go`: tanto `handleAulaDatos` como `handleAulaCompletado` validan ahora `s.entornoURL(c.EntornoDe(reto))` y devuelven `503` si el interruptor del entorno específico del reto está apagado. Se actualizaron `TestPaginaRuta` y `TestInicioContinuar` para activar `entorno-programacion`, y se añadió `TestEntornosSQLYNoSQLYProteccionM1` en `internal/web/aula_test.go`.
- Se creó el curso **Bases de datos** en `internal/contenido/datos/` (`indice.json`, `SQL-1..8.json` y `NOSQL-1..8.json`): 2 partes, 16 niveles y **64 retos** explicados desde cero (`32` SQL + `32` NoSQL).
- Se construyó **Consola SQL v2.5** (`internal/web/static/entornos/sql/`): perfil CSP `estricto`, motor SQL puro en memoria (`sql-sim.js`, sin `eval` ni red) con tablas educativas, `SELECT`, `WHERE`, `ORDER BY`, `LIMIT/OFFSET`, `INSERT`, `UPDATE`, `DELETE`, `COUNT/SUM/AVG/GROUP BY/HAVING`, `INNER/LEFT JOIN`, `CREATE/ALTER TABLE`, `CREATE INDEX` y transacciones (`BEGIN/COMMIT/ROLLBACK`).
- Se construyó **Explorador NoSQL v2.5** (`internal/web/static/entornos/nosql/`): perfil CSP `estricto`, motor documental en memoria (`nosql-sim.js`) con parser descendente propio (sin `eval`) y sanitización recursiva con `Object.create(null)` contra contaminación de prototipos.
- Ambos entornos se diseñaron con altura cómoda de resultados en escritorio y móvil, `0 px` de scroll horizontal y barra de estado en una sola línea en móvil.
- Se agregaron pruebas deterministas (`tests/entornos/sql/probar.cjs` y `tests/entornos/nosql/probar.cjs`), pruebas Go (`TestCargarDatos`, `TestRutaDatosInterruptor`, `TestEntornosSQLYNoSQLYProteccionM1`), guardrail de colores VS Code, E2E `DATOS=1` en `tests/ui/smoke.mjs`, medición de `ruta-datos` en `tests/metricas/medir.mjs`, `Makefile`, `.github/workflows/ci.yml`, `.github/workflows/metricas.yml` y actualización de `docs/ENTORNOS.md`, `docs/README.md` y `docs/requerimientos/hoja-de-ruta.md`.

## Qué se probó localmente

- `gofmt -w internal/` y `node --check internal/web/static/entornos/sql/*.js internal/web/static/entornos/nosql/*.js`: sin errores.
- `make check` (`go vet`, guardrails, 677/677 programación, 96/96 Docker, 12/12 Web, 20/20 API, **32/32 SQL** y **32/32 NoSQL** con pruebas de prototipos): **100 % en verde**.
- `go test -race -count=1 ./internal/...`: **9/9 paquetes en verde**.
- Cobertura Go local (`-coverprofile`): **84,9 % total**.
- `tests/ui/smoke.mjs` (`AULA=1 DOCKER=1 WEB=1 DATOS=1 RECUPERAR=1`, `CHROME_PATH=/usr/bin/google-chrome`): tras corregir un desborde de `58px` en la tabla SQL móvil y compactar el editor móvil a `84px`, **todas las comprobaciones pasaron** (`padre=0px taller=0px`, `0` errores de consola, tabla SQL `293px` escritorio / `120px` móvil, visor JSON NoSQL `293px` escritorio / `120px` móvil).
- `tests/metricas/medir.mjs`: **fuera_de_presupuesto: []**, **CLS: 0**, **accesibilidad: []**, **fallos: 0** (incluida `ruta-datos`: móvil LCP 844 ms, 77 KB; escritorio LCP 128 ms, 77 KB).
- Revisión visual de las 4 capturas: `sql-escritorio.png`, `sql-movil.png`, `nosql-escritorio.png` y `nosql-movil.png`.

## Auditoría de seguridad independiente

- Veredicto de `code-security-reviewer` (solo lectura): **APROBADO** (0 críticos, 0 altos).
- Observaciones defensivas no bloqueantes para seguimiento en una mejora posterior:
  - **Medias (3):** reemplazar `RegExp` en `likeMatch()` por comparación iterativa y ajustar `mCmp` (`sql-sim.js`); añadir `MAX_DEPTH` y topes de tamaño/filas en `sql-sim.js` y `nosql-sim.js` con `try/catch` en `ejecutarUna()`; comprobar `MAX_INPUT` antes de `.replace()` en `nosql-sim.js`.
  - **Bajas (3):** usar `new Set` o comparación explícita en `CLAVES_BLOQUEADAS`; documentar acoplamiento de `entorno-sql`/`entorno-nosql`; validar tipos/regex `inputs.pr` en `metricas.yml` y `hasOwnProperty` en renderizado de celdas SQL.
  - **Informativas (3):** ajustar `tamano_aprox` en `ficha.json`, convenciones preexistentes de CI (`@v3..@v6`), y pequeños ajustes editoriales en títulos de `SQL-4.json` / nombre sugerido en `NOSQL-2.json`.

## Estado de publicación

- Clasificación del PR: **Alto riesgo** (toca `internal/flags/`, `internal/web/routes.go`, `internal/web/aula.go` y `.github/workflows/`). No se une solo; espera revisión y «Merge» manual de `DEUXMO`.
