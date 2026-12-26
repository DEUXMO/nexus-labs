# Nota de sesión · Etapa 24 (catálogo de Bases de datos)

**Fecha:** 2026-12-26  
**PR:** #149 (`docs/catalogo-bases-de-datos-etapa-24` → `develop`)  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y nota de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`22b1abe`, que ya incluye PR #147 y PR #148).

## Qué se entregó

**Etapa 24 · `docs/diseno/24-bases-de-datos-catalogo/` (`4 HTML + 22 PNG`)**

Lleva a `03 · Bases de datos` el mismo modelo por catálogo que `01 · Programación`, manteniendo **1 sola ruta principal** con **2 familias separadas** y **5 motores**:

1. **`1-ruta-bases-datos-pc.html` (PC `1440 px`, verificado en `1280 px`, 6 PNG):**
   - Selector Maestro–Detalle con dos `<fieldset>` separados: **Relacionales · SQL** (`PostgreSQL` recomendado y `MySQL`, compartiendo `SQL-1` a `SQL-8`) y **No relacionales · NoSQL** (`MongoDB` `8` niv., `Redis` `6` niv. y `Neo4j` `6` niv.).
   - Vista previa dinámica con herramienta dedicada, puerto, ejemplo de consulta real, 3 puntos clave y botón explícito de envío.

2. **`2-ruta-niveles-y-aula-dedicada-pc.html` (PC `1440 px`, verificado en `1280 px`, 6 PNG):**
   - Rutas activas por motor (`PostgreSQL` compartiendo `SQL-1..8` y `Redis` con `REDIS-1..6` propios) y enlace secundario hacia la otra familia.
   - Aulas dedicadas **sin mezclar pestañas de otros motores**: `PostgreSQL · pgAdmin 4` (`+ Nueva BD` con `<dialog>` nativo, `academia_db` protegida y `mi_tienda` propia) y `Redis · RedisInsight` (`Keyspace db0`, `STRING`/`HASH`/`LIST`/`ZSET` y `TTL`).

3. **`3-admin-y-cuenta-pc.html` (PC `1440 px`, verificado en `1280 px`, 5 PNG):**
   - `/admin` desplegable estilo Etapa 17 con `01 · Programación` plegada y `03 · Bases de datos` abierta mostrando los 2 subgrupos, confirmación inline para pausar `MySQL`, activación de `Neo4j` y regla de mínimo 1 activo.
   - `/cuenta` estilo Etapa 19 con bloque compacto de Programación y catálogo completo de motores de Bases de datos (`Neo4j` en pausa).

4. **`4-catalogo-bases-datos-movil.html` (móvil `390 px`, verificado en `360 px`, 5 PNG):**
   - Selector agrupado con `<details>` de ejemplo y barra inferior `sticky` (`padding-bottom: max(12px, env(safe-area-inset-bottom))`).
   - `/admin` desplegable y `/cuenta` en `390 px` con controles `≥ 44 px`.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Arquitectura de catálogo (1 ruta y 2 familias):** mantener `03 · Bases de datos` dentro de las 7 rutas de la portada y del radar; en **Relacionales · SQL** (`PostgreSQL` y `MySQL`), compartir los `8` niveles base (`SQL-1` a `SQL-8` más comandos multi-BD y `EXPLAIN` de la Etapa 23); en **No relacionales · NoSQL** (`MongoDB`, `Redis`, `Neo4j`), cada motor conserva su propia ruta (`NOSQL-1..8`, `REDIS-1..6`, `NEO-1..6`) y abre su aula dedicada sin pestañas cruzadas.
- **Seguridad y CSP estricto:** no usar `Function(...)`, `eval` ni handlers inline en simuladores ni plantillas Go; mantener ejemplos 100 % académicos generales.
- **Accesibilidad y patrones aplicados (Modern Web Guidance):** `<fieldset>`/`<legend>` con radios ocultos mediante `clip-path` y envío explícito sin auto-envío, `<details>` no exclusivos con marcador `::before` a la izquierda, `<dialog>` nativo (`showModal()`, `overscroll-behavior: contain`) y `<p role="status" aria-live="polite">`.

## Verificaciones reales ejecutadas

- **Integridad de `docs/diseno/README.md`:** `stage_png=371`, `comp_png=36`, `total_png=407`, `html=90`, `links=478`, `broken=0`, `orphans_13_24=0`, `forbidden=0`.
- **Playwright (auditoría + smoke check sobre los 4 HTML del repo):** `22/22` PNG capturados, `0` errores de consola/página, `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` objetivos táctiles `< 44 px`, fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio y flujos interactivos OK (`SMOKE CHECK OK: 4 HTML, 0 errores`).
- **Inspección visual directa:** `16` capturas revisadas y `5` re-inspeccionadas (`10`, `11`, `16`, `18`, `19`) tras corregir explorador/tabla SQL, alineación de tarjeta MongoDB en `Mi cuenta` y barra inferior `sticky` en móvil.
- **`make check`:** salida `0` (`769/769` comprobaciones de Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, NoSQL `32`, Git `48`, Linux `52`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `36` órdenes / `164` retos).
