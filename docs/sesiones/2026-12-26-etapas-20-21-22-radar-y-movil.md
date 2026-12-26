# Nota de sesión · Etapas 20, 21 y 22 (radar y pasada móvil)

**Fecha:** 2026-12-26  
**PR:** #146 (`docs/radar-y-pasada-movil-etapas-20-22` → `develop`)  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y nota de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`0af787d`).

## Qué se entregó

1. **Etapa 20 · `docs/diseno/20-radar-progreso/` (`2 HTML + 12 PNG`)**
   - Radar heptagonal de progreso (Fase 4, detrás del interruptor `radar` de `internal/flags/flags.go`) sobre las **7 rutas reales (90 niveles)**.
   - PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`) en tema oscuro y claro.
   - 3 escenarios: `En curso (39/90)`, `Día 1 (0/90)` y `Completo (90/90)`.
   - Gráfica **SVG inline (`< 4 KB`)** sin librerías externas, vértices enfocables por teclado y pestañas `Resumen` / `Tabla accesible`.
   - Ajuste visual aplicado tras inspección: etiquetas de anillos (`25 %`–`100 %`) desplazadas `+15 px` del eje superior para no chocar con el aro de foco de `Programación`.

2. **Etapa 21 · `docs/diseno/21-estudiante-movil/` (`3 HTML + 18 PNG`)**
   - `/rutas/<slug>` móvil: fila horizontal de Partes con `scroll-snap-type` y `min-width: 0` en el grid padre, tarjetas reales (`LOG-4`, `LOG-19`, `LOG-16`, `LOG-9`, `WEB-10 «Proyecto final: la tienda completa»`) y vista `Próximamente`.
   - `/cuenta` móvil: copy fiel a `cuenta.html`, los **10 lenguajes reales** de `internal/web/lenguaje.go` (`PY`, `JS`, `CB`, `AS`, `C`, `LU`, `PL`, `FO` Forth, `FT` Fortran, `TS` TypeScript), rejilla simétrica `2×4` para los 8 propios, aviso ámbar de `COBOL` pausado, edición de nombre y `Mostrar/Ocultar` contraseña (`≥ 44 px`).
   - `404` y `500` móviles: fieles a `notfound.html` y `fallo.html`, centrados en `100dvh`.

3. **Etapa 22 · `docs/diseno/22-aulas-movil/` (`4 HTML + 20 PNG`)**
   - Las otras 6 aulas (`panel_propio: true`) en `390 px` bajo el marco unificado de `aula.html`:
     - `Práctica web` (`WEB-10`) y `Cliente de API` (`WEB-5`, respuesta JSON multilínea para lectura completa sin recorte), más pestaña `Reto` con `<dialog>` de `Guía rápida`.
     - `Consola SQL` (`SQL-4`) y `Explorador NoSQL` (`NOSQL-3`).
     - `Práctica de Git` (`GIT-10`) y `Terminal Linux` (`LIN-11`).
     - `Práctica de Docker` (`DOCK-6`, diálogo `Docker real`) y `Laboratorio de Seguridad` (`SEG-12`, `Red aislada RFC 5737`, `Guía del paso` y `Kill Chain (2/4)`).
   - Barra inferior fija con `padding-bottom: max(10px, env(safe-area-inset-bottom))` y `scroll-padding-bottom` en `html`.

## Relevo para Claude Code

- Cada carpeta (`20-radar-progreso/`, `21-estudiante-movil/`, `22-aulas-movil/`) puede implementarse en un PR independiente.
- No renderizar `.maqueta-bar` (solo sirve para cambiar estados en las maquetas).
- Para la **Etapa 20**, mantener el bloque tras el interruptor `radar` y confirmar que el LCP del inicio no suba más de `200 ms`.
- En **`/rutas/<slug>` móvil**, conservar `min-width: 0` en el hijo de grid que contiene la barra horizontal de Partes para evitar desbordamientos en `360 px`.
- En **`21/3` (`404`/`500`)**, solo hace falta cargar `Plus Jakarta Sans`.
- Respetar los nombres oficiales de `ficha.json` y los códigos de `internal/web/lenguaje.go` (`FO`, `FT`).

## Verificaciones reales ejecutadas

- **Integridad de `docs/diseno/README.md`:** `stage_png=325`, `comp_png=36`, `total_png=361`, `html=82`, `links=419`, `broken=0`, `orphans_13_22=0`, `forbidden=0`.
- **Playwright (auditoría + smoke check sobre los 9 HTML finales del repo):** `50` PNG capturados, `0` errores de consola/página, `0 px` de desbordamiento (`1440`/`1280` y `390`/`360`), `0` incidencias de contraste WCAG AA, `0` objetivos táctiles `< 44 px`, glosario limpio e interacciones OK.
- **Inspección visual directa:** 20 PNG representativos revisados; corregidos la etiqueta `100%` en PC (`20/5`), el JSON multilínea de API (`22/4`), el `min-width: 0` en `21/1` y escapes de código en `22/1`.
- **`make check`:** salida `0` (`769/769` comprobaciones de Programación y verificación completa de Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, NoSQL `32`, Git `48`, Linux `52`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `36` órdenes / `164` retos).
