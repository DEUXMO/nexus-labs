# Nota de sesión · Etapa 27 (niveles en orden con candado)

**Fecha:** 2026-12-26  
**Rama:** `docs/niveles-en-orden-con-candado-etapa-27` → `develop`  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y nota de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`150cb17`, que ya incluye PR #155, PR #156 y PR #157).

## Qué se entregó

**Etapa 27 · `docs/diseno/27-niveles-con-candado/` (`3 HTML + 16 PNG`)**

Cubre la propuesta de **Niveles en orden con candado** (progresión guiada) en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro:

1. **`1-ruta-niveles-candado-pc.html` (PC `1440 px`, 8 PNG):**
   - Mapa de `Ruta` en `Parte 1` con `Nivel 1` completado, `Nivel 2` actual y `Nivel 3` (`LOG-3`) bloqueado con botón enfocable `Ver requisito` que abre un `<dialog>` nativo.
   - `Parte 2` futura bloqueada con aviso superior y retorno directo al `Nivel 2`.
   - Pantalla de protección ante acceso directo (`/aula/programacion/LOG-3`) indicando cuántos retos faltan (`5 de 12`, faltan `7`).
   - Confirmación de desbloqueo (`Candado abierto`, `Nivel 2 completado (+120 XP)` y `Abrir Nivel 3 →`).

2. **`2-admin-progresion-pc.html` (PC `1440 px`, 4 PNG):**
   - Panel `/admin` con el interruptor global `progresion-guiada` (`Encendido`/`Apagado`), tabla interactiva de las 7 rutas recalculando `5 de 7` y bloque de reglas garantizadas (`Nivel 1` siempre abierto, niveles completados nunca bloqueados y administradores con paso libre).
   - Vista de supervisión dentro de la ruta en modo administrador con `Ver como estudiante` y `Abrir como admin →`.

3. **`3-niveles-candado-movil.html` (móvil `390 px`, 4 PNG):**
   - Tarjetas apiladas con barra de avance `<progress>`, pestañas `Parte 1 · Actual` y `Parte 2 · Bloqueada`, diálogo nativo de requisito y pantalla dedicada de enlace directo protegido; todos los controles táctiles `≥ 44 px`.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Interruptor `progresion-guiada`:** controlar la progresión guiada de forma global y por ruta; apagar el interruptor debe ser instantáneo sin afectar ningún avance guardado.
- **Reglas garantizadas y validación en servidor:** mantener siempre abierto el `Nivel 1` (prueba sin cuenta), nunca bloquear niveles ya completados y permitir a administradores abrir cualquier nivel. Comprobar el requisito tanto en `calcularRuta` (`ruta.go`) como en `handleAulaReto` (`aula.go`).
- **Accesibilidad y móvil:** botones bloqueados con `aria-disabled="true"` y `aria-describedby` (enfocables por teclado para abrir el `<dialog>` de requisito), `<progress>` para avance, `role="list"`, región única `role="status"` y controles táctiles `≥ 44 px`.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG capturados, `0` errores de consola/página, `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` controles `< 44 px` en móvil, fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio y flujos interactivos OK (`aria-disabled`, `<dialog>`, cambio de parte, `progresion-guiada`, `Ver como estudiante`).
- **Inspección visual directa:** revisadas las `16/16` capturas PNG en tema oscuro y claro.
- **Integridad de `docs/diseno/README.md`:** `stage_png=419`, `comp_png=36`, `total_png=455`, `html=99`, `woffs_27=0`, `links=544`, `broken=0`, `orphans_13_27=0`, `forbidden=0`.
- **Smoke check Playwright en el repo (`docs/diseno/27-niveles-con-candado/fuente/`):** `3` HTML verificados con fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono`), `0` errores de consola/página y `0 px` de desborde.
- **`make check`:** salida `0` (`769/769` Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, NoSQL `32`, Git `48`, Linux `52`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `36` órdenes / `164` retos).
