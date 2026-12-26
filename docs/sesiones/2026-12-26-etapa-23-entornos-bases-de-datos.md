# Nota de sesión · Etapa 23 (entornos completos de Bases de Datos)

**Fecha:** 2026-12-26  
**PR:** #147 (`docs/entornos-bases-de-datos-etapa-23` → `develop`)  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y nota de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`9ec91b4`).

## Qué se entregó

**Etapa 23 · `docs/diseno/23-bases-de-datos-entornos/` (`4 HTML + 24 PNG`)**

Recupera la experiencia de herramientas reales de `operacion-fortaleza` con la limpieza visual **Taller Sereno v2.5** y enfoque académico general desde cero, incorporando creación y cambio entre múltiples bases de datos en SQL y NoSQL:

1. **`1-sql-entorno-pc.html` (PC `1440 px`, verificado en `1280 px`, 8 PNG):**
   - Selector en un clic `PostgreSQL · pgAdmin 4` (`:5432`) ↔ `MySQL · Workbench` (`:3306`).
   - Explorador lateral (`252 px`) con `academia_db` (`Protegida`) y `mi_tienda` (`Propia`) sin columnas recortadas.
   - Modal nativo `<dialog>` `+ Nueva BD` con vista previa del comando SQL equivalente en vivo.
   - Pestañas `Consulta`, `Estructura (DDL)` y `Plan EXPLAIN` (`Seq Scan` frente a `Index Scan` B-Tree).

2. **`2-nosql-entorno-pc.html` (PC `1440 px`, verificado en `1280 px`, 8 PNG):**
   - `MongoDB Compass`: multi-BD con `use`, `show dbs`, `db.createCollection` y modal `<dialog>` `+ Nueva BD`.
   - `RedisInsight`: `db0`/`db1`, tipos `STRING`/`HASH`/`ZSET`/`LIST` y `TTL`.
   - `Neo4j Browser`: grafo SVG académico (`:Estudiante` / `:Ruta` / `:Proyecto`) y tabla `Filas Cypher devueltas`.

3. **`3-sql-entorno-movil.html` (móvil `390 px`, verificado en `360 px`, 4 PNG):**
   - Selector `PostgreSQL | MySQL`, barra `BD activa` con `+ Nueva BD` (`<dialog>`), sub-pestañas `Consulta | Bases (2) | EXPLAIN`, chips rápidos (`≥ 44 px`) y tabla desplazable sin recorte.

4. **`4-nosql-entorno-movil.html` (móvil `390 px`, verificado en `360 px`, 4 PNG):**
   - Selector `MongoDB | Redis | Neo4j`, barra `+ Nueva BD` en MongoDB, grafo SVG legible (`max-width: 348px`) con etiquetas `CURSA` y `DOMINA` simétricas y tabla Cypher desplazable.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Seguridad y CSP estricto:** no copiar `Function(...)` ni handlers inline de `operacion-fortaleza`. Implementar los comandos multi-BD dentro de los simuladores seguros de `internal/web/static/entornos/sql/sql-sim.js` y `internal/web/static/entornos/nosql/nosql-sim.js`, manteniendo el perfil CSP `estricto`:
  - **SQL:** añadir `CREATE DATABASE [IF NOT EXISTS]`, `USE` / `\c`, `SHOW DATABASES` / `\l`, `DROP DATABASE` (protegiendo la BD base del reto) y `EXPLAIN` (sin romper `SQL-1..8`).
  - **NoSQL:** añadir `use <bd>`, `show dbs`, `db.createCollection()`, `drop()` y selector de motores para **Redis** (`SET`/`GET`/`TTL`/`HGETALL`) y **Neo4j** (subconjunto seguro de `MATCH ... RETURN` con grafo SVG).
- **Separación pedagógica:** mantener ejemplos académicos generales (`alumnos`, `asignaturas`, `inscripciones`, `notas`, `tienda_db`, `mi_catalogo`, `:Estudiante` / `:Ruta` / `:Proyecto`) en la ruta de Bases de datos; reservar escenarios de ataque y defensa para Ciberseguridad.
- **Accesibilidad y patrones aplicados (Modern Web Guidance):** `<dialog>` nativo con `showModal()` (sin `role="dialog"` ni `aria-modal` redundantes) y `overscroll-behavior: contain` en el modal y su fondo, `<details>` no exclusivos con marcador `::before` a la izquierda, `role="toolbar"` con `aria-pressed` solo en selectores excluyentes de motor, `<p role="status">` fuera de la barra y `min-width: 0` en hijos de grid con desplazamiento horizontal.

## Verificaciones reales ejecutadas

- **Integridad de `docs/diseno/README.md`:** `stage_png=349`, `comp_png=36`, `total_png=385`, `html=86`, `links=449`, `broken=0`, `orphans_13_23=0`, `forbidden=0`.
- **Playwright (auditoría + smoke check sobre los 4 HTML del repo):** `24` PNG capturados, `0` errores de consola/página, `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA (incluyendo `<dialog>` y nodos SVG de Neo4j), `0` objetivos táctiles `< 44 px`, fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio y los 4 flujos interactivos OK. Smoke check final: `SMOKE CHECK OK: 4 HTML, 0 errores`.
- **Inspección visual directa:** 14 PNG revisados y 5 re-inspeccionados (`5`, `13`, `15`, `17`, `23`) tras corregir textos guía de `EXPLAIN`/`Redis`/`Neo4j`, `min-width: 0` en `UTF8` móvil y la etiqueta simétrica `DOMINA` en Neo4j móvil.
- **`make check`:** salida `0` (`769/769` comprobaciones de Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, NoSQL `32`, Git `48`, Linux `52`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `36` órdenes / `164` retos).
