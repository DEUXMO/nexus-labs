# Nota de sesión · Etapa 25 (migración opcional de progreso · Fase 5)

**Fecha:** 2026-12-26  
**Rama:** `docs/migracion-progreso-fase5-etapa-25` → `develop`  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y nota de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`e7d8804`, que ya incluye PR #149 y PR #151).

## Qué se entregó

**Etapa 25 · `docs/diseno/25-migracion-progreso/` (`3 HTML + 16 PNG`)**

Cierra la propuesta visual de la **Fase 5** (corte y migración opcional de avances desde la versión anterior) en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro:

1. **`1-migracion-cuenta-pc.html` (PC `1440 px`, 8 PNG):**
   - Flujo en `/cuenta` en 4 estados: carga o pegado de respaldo JSON (con selector de archivo en español y ayuda desplegable `<details>`), vista previa aditiva antes de aplicar (`+22 retos`, `3 conservados`, `+220 XP`), estado de error accesible en JSON inválido e importación completada sin sobrescribir logros previos.
   - Sin pedir la contraseña anterior; reimportación idempotente que omite retos ya registrados sin duplicar XP.

2. **`2-aviso-inicio-y-admin-corte-pc.html` (PC `1440 px`, 4 PNG):**
   - Franja superior compacta y no bloqueante (`< 64 px`) en `/inicio` con botón `Traer mi avance` y `Ocultar aviso` instantáneo, manteniendo intactos «Sigue donde lo dejaste» (`LOG-14`) y las 7 rutas.
   - Vista de control de corte en `/admin` bajo el interruptor `migracion-v1` (`Encendido`/`Apagado`), 3 KPIs (`18`, `342`, `0`), tabla de migraciones recientes solo por iniciales (`AR`, `LV`, `SP`, `DM`), lista de verificación de retiro controlado y botón `Retirar versión anterior` bloqueado hasta marcar la casilla de confirmación.

3. **`3-migracion-movil.html` (móvil `390 px`, 4 PNG):**
   - Vista previa y confirmación de importación en una sola columna, ayuda desplegable `<details>` y botones táctiles `≥ 44 px`.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Importación opcional e idempotente (`migracion-v1`):** aceptar respaldo JSON con `LOG-n` y `DOCK-n` sin pedir contraseña antigua, mostrar vista previa antes de aplicar y sumar únicamente retos nuevos sin duplicar XP ni sobrescribir progreso previo.
- **Accesibilidad y patrones aplicados (Modern Web Guidance):** selector de archivo con etiquetas en español (`Elegir archivo JSON` / `Ningún archivo seleccionado`), ayuda secundaria plegada en `<details>`, validación accesible (`aria-invalid` inicial `"false"` sincronizado a `"true"` + `aria-describedby` dinámico y foco al campo inválido), una sola región `role="status" aria-live="polite"`, y franja compacta descartable (`< 64 px`) en `/inicio`.
- **Seguridad y privacidad en `/admin`:** mantener el botón de retiro protegido por confirmación explícita y mostrar solo iniciales en la tabla de migraciones recientes.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG capturados, `0` errores de consola/página, `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` controles `< 44 px` en móvil, fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio y flujos interactivos OK.
- **Inspección visual directa:** revisadas capturas clave (`1`, `2`, `3`, `5`, `7`, `9`, `10`, `11`, `12`, `13`, `14`, `15`, `16`) y re-inspeccionadas tras pasar el selector de archivo nativo a español.
- **Integridad de `docs/diseno/README.md`:** `stage_png=387`, `comp_png=36`, `total_png=423`, `html=93`, `links=500`, `broken=0`, `orphans_13_25=0`, `forbidden=0` (tras cambiar `áreas táctiles` por `controles táctiles` en la sección 25).
- **Smoke check Playwright en el repo (`docs/diseno/25-migracion-progreso/fuente/`):** `3` HTML verificados con fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono`), `0` errores de consola/página y `0 px` de desborde.
- **`make check`:** salida `0` (`769/769` Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, NoSQL `32`, Git `48`, Linux `52`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `36` órdenes / `164` retos).
