# Nota de sesión · Etapa 30 (entorno de programación IDE)

**Fecha:** 2026-12-30  
**Rama:** `docs/entorno-programacion-ide-etapa-30` → `develop` (PR #184)  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y notas de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`5d8d5ae`). La Etapa 29 permanece abierta en la PR #183 pendiente de unión.

## Qué se entregó

**Etapa 30 · `docs/diseno/30-entorno-programacion-ide/` (`3 HTML + 16 PNG`)**

Unifica visualmente el entorno de `internal/web/static/entornos/programacion/` (10 lenguajes: `4` motores reales en el navegador —Python 3.14 Pyodide `314.0.8`, JavaScript, TypeScript `6.0.3` y Lua 5.4 Wasmoon— y `6` intérpretes/compiladores propios verificados), en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro:

1. **`1-ide-programacion-pc.html` (PC `1440 px`, 6 PNG):**
   - Vista multi-archivo (`main.py` / `utilidades.py` / `datos.json`), barra de acciones (`Copiar código`, `Ordenar sangría`, `Restaurar inicio`) y pestañas `Pruebas del reto (4/4)` / `Salida` / `Variables`.
   - Estado de error en línea 7 (`NameError`) con traza desplegable en `<details>` y pruebas `2/4`.
   - Tarjeta de primera carga de Pyodide `314.0.8` con `<progress>` nativo (`72 %`, `4,5 de 6,3 MB`).

2. **`2-ide-motores-y-dialogo-pc.html` (PC `1440 px`, 6 PNG):**
   - Ensamblador RISC-V `RV32IM` con inspector `Registros y pila`.
   - TypeScript `6.0.3` con diagnóstico `TS2322` en línea y pestañas `Pruebas` / `Salida` / `Tipos`.
   - Diálogo modal nativo `<dialog>` para confirmar la restauración de la plantilla mostrando el archivo activo (`programa.s` o `pedido.ts`).

3. **`3-ide-programacion-movil.html` (móvil `390 px`, 4 PNG):**
   - Pestañas `Reto` / `Código`, archivos desplazables y 7 teclas táctiles rápidas de Python (`(`, `)`, `"`, `:`, `=`, `#`, `⇥`), cada una `≥ 44 px`.
   - Vista apilada de error en línea 7 y resultados de `Pruebas` / `Salida` / `Variables` preservando la sangría real de Python.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Conservar los 10 lenguajes y sus motores actuales:** mantener `internal/web/static/entornos/programacion/` (`py`, `js`, `cob`, `asm`, `c`, `lua`, `pro`, `for`, `ftn`, `ts`). Activar el explorador multi-archivo únicamente en retos que definan varios archivos.
- **Accesibilidad y patrones web:** usar barra `role="toolbar"` con `role="group"` y aviso externo `role="status"`, pestañas `role="tablist"` en una sola fila sin `aria-controls`, `<progress>` nativo sin texto interno ni `tabindex` para la carga de Pyodide, `<details>` para trazas técnicas, tablas dentro de `.table-wrapper` (`role="region" tabindex="0"` con `<caption>` y `<th scope="col">`), y `<dialog>` nativo con `showModal()`, `autofocus` en `Cancelar`, sin `role="dialog"` ni `aria-modal`.
- **Inspectores por lenguaje y móvil:** mostrar `Registros y pila` para `asm` RISC-V `RV32IM`, pestaña `Tipos` con errores en línea para `ts` `6.0.3`, barras de símbolos adaptadas al lenguaje y mantener las teclas táctiles `≥ 44 px` en móvil preservando la indentación de Python.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG capturados (`device_scale_factor=2`), `0` errores de consola/página, `0 px` de desborde (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` controles `< 44 px` en móvil (incluidas las 7 teclas rápidas), fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio e interacciones OK.
- **Inspección visual directa:** revisadas las `16/16` capturas PNG tras apilar la cabecera `NIVEL-5` en `30_1`, dividir el retorno de ejemplo en 3 líneas, cerrar `resumen()` en línea 4 de `pedido.ts` con sincronización dinámica de `#dlg-archivo` en `30_2`, y preservar el espaciado de sangría en `30_3`.
- **Integridad de `docs/diseno/README.md`:** `stage_png=451`, `comp_png=36`, `total_png=487`, `html=105`, `woffs_30=0`, `links=590`, `broken=0`, `orphans_30=0`, `forbidden=0`.
- **Smoke check Playwright en el repo (`docs/diseno/30-entorno-programacion-ide/fuente/`):** `3` HTML verificados con fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono` desde `../../../../internal/web/static/fonts/*.woff2`), `0` errores de consola/página y `0 px` de desborde (`1440`/`1280` y `390`/`360`).
- **`make check`:** salida `0` (`769/769` Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, SQL con PostgreSQL real `32` / arranque `5575 ms`, NoSQL `32`, Redis `24`, Neo4j `24`, Git `48`, Linux `68`, Linux real v86 `8` / lista `296 ms` / revisión `~572 ms`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `61` órdenes / `164` retos).
