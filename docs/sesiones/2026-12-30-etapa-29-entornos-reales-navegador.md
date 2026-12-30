# Nota de sesión · Etapa 29 (entornos reales en el navegador)

**Fecha:** 2026-12-30  
**Rama:** `docs/entornos-reales-navegador-etapa-29` → `develop`  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y notas de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`5d8d5ae`, que ya incluye los prototipos PR #168, PR #170 y PR #172).

## Qué se entregó

**Etapa 29 · `docs/diseno/29-entornos-reales-navegador/` (`3 HTML + 16 PNG`)**

Propone mejoras visuales sobre los prototipos reales integrados en `develop` (`entorno-linux-vm` Alpine 3.21 en v86 y `entorno-sql-pg` PostgreSQL 17 en PGlite), en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro:

1. **`1-linux-vm-real-pc.html` (PC `1440 px`, 6 PNG):**
   - Aviso superior de vista previa de administrador (`SoloAdmin: true`) con botón al simulador ligero (`linux-sim.js`), manteniendo legible la guía de 3 bloques a la izquierda.
   - Tarjeta de primera carga con `<progress>` nativo, porcentaje y desglose de descarga/caché/RAM (`3,8 de 5,6 MB`, `~0,13 s` desde caché, `~170 MB RAM`).
   - Pantalla de error recuperable (`role="alert"`) conservando el historial, con `<details>` de causas y botones `Reintentar arranque` y `Usar simulador ligero`.

2. **`2-sql-pg-y-admin-pc.html` (PC `1440 px`, 6 PNG):**
   - Consola PostgreSQL 17 (`PGlite 0.6.4`) con pestañas `Consulta` / `Tablas` / `Plan EXPLAIN`, 6 atajos SQL (`SELECT`, `WHERE`, `JOIN`, `UPDATE`, `CREATE TABLE`, `EXPLAIN`), botón al simulador ligero, error en español con detalle técnico de PostgreSQL en `<details>` y tabla de resultados accesible dentro de `.table-wrapper`.
   - Tarjeta de primera carga PGlite (`3,2 de 5,9 MB`, `~128 MB RAM`, `1,2–1,5 s PC · 6–10 s móvil`).
   - Vista `/admin` (`Motores reales en el navegador`) con indicadores en vivo y ficha técnica honesta de `entorno-linux-vm` y `entorno-sql-pg`.

3. **`3-entornos-reales-movil.html` (móvil `390 px`, 4 PNG):**
   - Pestañas `Reto` / `Práctica` para la terminal Linux real con fila desplazable de las **10 teclas táctiles** exactas (`Tab`, `Ctrl+C`, `↑`, `↓`, `←`, `→`, `|`, `~`, `/`, `-`), cada una `≥ 44 px`.
   - Consola móvil PostgreSQL 17 con `Consulta` / `Tablas` / `Plan EXPLAIN`, atajos SQL táctiles y tabla desplazable sin desborde.

**Limpieza incluida en la misma PR:**
- Eliminada la fila duplicada obsoleta de la Etapa 23 en `docs/diseno/README.md`.
- Añadida la nota de sesión pendiente de la Etapa 28 (`docs/sesiones/2026-12-26-etapa-28-guia-y-constancias.md`), que quedó sin subir cuando se unió la PR #159.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Linux real (`linux-vm`, PR #170 y PR #172):** mantener la escritura directa dentro de `xterm.js` sin añadir barra de texto inferior separada (solo usada en el HTML estático de maqueta); agregar el aviso de vista previa de administrador con botón al simulador ligero, la tarjeta de primera carga con `<progress>` nativo manteniendo visible la guía de la izquierda, la pantalla de error recuperable con `Reintentar arranque` y `Usar simulador ligero`, y subir las teclas táctiles de `40 px` a `≥ 44 px` en `linux-vm/entorno.css`.
- **PostgreSQL 17 real (`sql-pg`, PR #168):** conservar la semilla real de las 5 tablas de `academia_db` definida en `internal/web/static/entornos/sql-pg/motor-pg.js` y los estilos base de `bases-entorno.css`; agregar la tarjeta de primera carga con `<progress>` nativo y opción al simulador ligero, el botón rápido al simulador ligero desde la barra del aula, la tabla de resultados accesible dentro de `.table-wrapper` (`role="region" tabindex="0"` con `<caption>` y `<th scope="col">`) y el error en español con detalle técnico de PostgreSQL en un `<details>` desplegable.
- **Panel `/admin` (`Motores reales en el navegador`):** mostrar los indicadores y ficha técnica de `entorno-linux-vm` (`SoloAdmin: true`, `LIN-1` y `LIN-2`) y `entorno-sql-pg` (`SQL-1` a `SQL-8`, sin vista previa exclusiva de admin). Si `FLAGS` sigue gestionándose solo en variables de entorno del servidor, mostrar esta sección en solo lectura coherente con `admin.html`; si se habilita persistencia en base, activar los selectores de visibilidad de la maqueta.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG capturados (`device_scale_factor=2`), `0` errores de consola/página, `0 px` de desborde (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` controles `< 44 px` en móvil (incluidas las 10 teclas), barras `<progress>` nativas y tablas desplazables accesibles, fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio e interacciones OK.
- **Inspección visual directa:** revisadas las `16/16` capturas PNG tras ampliar los editores SQL para evitar recortes, alinear `pedidos`/`total_gastado`/`total`/`Filas` a la derecha, hacer coincidir `p.estado` en `SELECT`/`GROUP BY` y ajustar el ancho de la terminal móvil.
- **Integridad de `docs/diseno/README.md`:** `stage_png=451` (`top=444`), `comp_png=36`, `total_png=487`, `html=105`, `woffs_29=0`, `links=589`, `broken=0`, `orphans_13_29=0`, `forbidden=0`.
- **Smoke check Playwright en el repo (`docs/diseno/29-entornos-reales-navegador/fuente/`):** `3` HTML verificados con fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono` desde `../../../../internal/web/static/fonts/*.woff2`), `0` errores de consola/página y `0 px` de desborde.
- **`make check`:** salida `0` (`769/769` Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, SQL con PostgreSQL real `32` / arranque `5320 ms`, NoSQL `32`, Redis `24`, Neo4j `24`, Git `48`, Linux `68`, Linux real v86 `8` / lista `294 ms` / revisión `~497 ms`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `61` órdenes / `164` retos).
