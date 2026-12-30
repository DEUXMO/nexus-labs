# Nota de sesión · Etapa 28 (guía rápida `/guia` y constancia de ruta)

**Fecha:** 2026-12-26  
**Rama:** `docs/guia-rapida-y-constancias-etapa-28` → `develop`  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y nota de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`fdb3abf`, que ya incluye PR #158 de Etapa 27).

## Qué se entregó

**Etapa 28 · `docs/diseno/28-guia-y-constancias/` (`3 HTML + 16 PNG`)**

Cubre la página dedicada **`/guia`** y las **constancias de ruta** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro:

1. **`1-guia-rapida-pc.html` (PC `1440 px`, 6 PNG):**
   - Vista `/guia` con buscador `<input type="search">` con `<label>`, filtros por las 7 rutas reales y los 10 lenguajes de `Programación` (`Python`, `JavaScript`, `COBOL`, `Ensamblador`, `C`, `Lua`, `Prolog`, `Forth`, `Fortran`, `TypeScript`), fichas reales de `internal/web/guias.go` y único botón principal `--senal`.
   - Estado filtrado a `04 · Git` con confirmación limpia de copiado (`✓ Copiar` + globo `Copiado`) y bloque `<details>` nativo abierto (`Cómo abrir esta guía dentro del aula`).
   - Estado vacío recuperable buscando `kubernetes`, con sugerencias clicables (`print`, `SELECT`, `git switch`, `docker ps`) y botón `Limpiar búsqueda`.

2. **`2-constancia-ruta-pc.html` (PC `1440 px`, 6 PNG):**
   - Vista `/constancias/programacion` con diploma sobrio e isotipo SVG inline, folio único `NL-2026-PROG-0482` en una sola línea, enlace verificable copiable y reglas `@media print`.
   - Sección **`Mis constancias`** centrada en `/cuenta` con 2 constancias obtenidas (`01 · Programación`, `04 · Git`), 2 rutas en progreso con `<progress>` (`02 · Web y API`, `06 · Docker`) y control de privacidad (`Enlace verificable` ↔ `Solo para mí`) alineado a la derecha.
   - Vista `/constancias/docker` para rutas aún incompletas con barra de progreso y acceso directo para continuar.

3. **`3-guia-y-constancia-movil.html` (móvil `390 px`, 4 PNG):**
   - Buscador, selector de ruta/lenguaje y fichas apiladas con botón `Copiar` en flujo (sin tapar el código).
   - Constancia móvil con métricas en grilla `2×2`, enlace verificable completo en una sola línea y botones de ancho completo; todos los controles táctiles `≥ 44 px`.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Reutilizar `guiasRapidas` y `guia-y-constancias`:** servir `/guia` directamente desde `internal/web/guias.go` sin duplicar listas de comandos; mantener `/guia` y las constancias detrás del interruptor `guia-y-constancias`.
- **Botón copiar y bloques desplegables accesibles:** usar Invoker Commands (`command="--copy"` + `commandfor`) con fallback `click`, globo `role="status"` vacío fuera del botón (sin deshabilitarlo durante el mensaje y con `\u00A0` en repeticiones), y `<details>` nativo para la ayuda desplegable.
- **Constancias imprimibles y privadas:** aplicar `@media print` ocultando cabecera y controles, permitir alternar entre `Enlace verificable` y `Solo para mí` en `/cuenta` sin exponer jamás el correo en el enlace público, y respetar controles táctiles `≥ 44 px` en móvil.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG capturados, `0` errores de consola/página, `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` controles `< 44 px` en móvil, fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio y flujos interactivos OK (búsqueda, cambio de ruta/lenguaje, botón copiar, `<details>`, privacidad y limpiar búsqueda).
- **Inspección visual directa:** revisadas las `16/16` capturas PNG tras ajustar el folio en una sola línea en PC, alinear el botón de privacidad a la derecha en `Mi cuenta` y ajustar el enlace verificable móvil para evitar cortes de palabra.
- **Integridad de `docs/diseno/README.md`:** `stage_png=435`, `comp_png=36`, `total_png=471`, `html=102`, `woffs_28=0`, `links=565`, `broken=0`, `orphans_13_28=0`, `forbidden=0`.
- **Smoke check Playwright en el repo (`docs/diseno/28-guia-y-constancias/fuente/`):** `3` HTML verificados con fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono`), `0` errores de consola/página y `0 px` de desborde.
- **`make check`:** salida `0` (`769/769` Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, NoSQL `32`, Git `48`, Linux `52`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `36` órdenes / `164` retos).
