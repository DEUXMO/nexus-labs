# Nota de sesión · Etapa 26 (entrar con Google)

**Fecha:** 2026-12-26  
**Rama:** `docs/entrar-con-google-etapa-26` → `develop`  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y nota de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`5e45a0a`, que ya incluye PR #153 y PR #154).

## Qué se entregó

**Etapa 26 · `docs/diseno/26-entrar-con-google/` (`3 HTML + 16 PNG`)**

Cubre el flujo opcional de **Entrar con Google** en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro:

1. **`1-acceso-google-pc.html` (PC `1440 px`, 8 PNG):**
   - `/entrar` con botón neutro **`Continuar con Google`** (icono SVG inline sin scripts externos) y formulario clásico como único botón principal `--senal`.
   - `/crear-cuenta` conservando los `3` retos de la prueba sin cuenta (`Python 3`), aclarando que puede añadirse una contraseña luego en `Mi cuenta`.
   - Pantalla de vinculación segura (`/auth/google/vincular`) cuando el correo verificado ya existe con contraseña local: pide la contraseña actual una sola vez y explica el motivo en la columna izquierda.
   - Estado de error o cancelación recuperable (`role="alert"`) con botón `Reintentar con Google` y formulario de correo operativo.

2. **`2-cuenta-y-admin-google-pc.html` (PC `1440 px`, 4 PNG):**
   - `Mi cuenta` centrado con bloque **`Métodos de acceso`**, estado de Google y contraseña local, protección anti-bloqueo al simular cuenta solo Google, y diálogo nativo `<dialog>` (`showModal()`) al desvincular Google.
   - `/admin` bajo el interruptor `oauth-google` (`Encendido`/`Apagado`), 3 KPIs (`24`, `41`, `0`), tabla anónima por iniciales (`AR`, `LV`, `SP`, `DM`) y lista de configuración en Render (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `/auth/google/callback`, PKCE + `state`).

3. **`3-acceso-google-movil.html` (móvil `390 px`, 4 PNG):**
   - Formulario arriba para que el teclado virtual no tape el botón principal, y estado de cuenta solo Google con protección anti-bloqueo y `<dialog>` nativo de desvinculación; todos los controles táctiles `≥ 44 px`.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Interruptor `oauth-google` y respaldo local:** leer `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` únicamente desde variables de entorno cifradas en Render, aplicar OpenID Connect con PKCE y `state`, y mantener siempre operativo el acceso con correo y contraseña (apagar `oauth-google` solo oculta el botón sin cerrar sesiones abiertas).
- **Seguridad anti-secuestro y anti-bloqueo:** pedir la contraseña local actual una sola vez al vincular una cuenta existente; en `/cuenta`, impedir desvincular Google si no existe contraseña local activa y confirmar la desvinculación mediante `<dialog>` nativo.
- **Accesibilidad y patrones aplicados (Modern Web Guidance):** `<form>` nativo con `<label for>`, `autocomplete` semántico (`username`, `name`, `current-password`, `new-password`), `inputmode="email"`, `spellcheck="false"`, `enterkeyhint`, toggle `Mostrar`/`Ocultar` clave, errores dinámicos con `aria-invalid`/`aria-describedby`/`role="alert"`, y controles táctiles `≥ 44 px` en móvil.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG capturados, `0` errores de consola/página, `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` controles `< 44 px` en móvil, fuentes locales cargadas (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio y flujos interactivos OK.
- **Inspección visual directa:** revisadas capturas clave (`1`, `2`, `3`, `5`, `6`, `7`, `9`, `10`, `11`, `12`, `13`, `14`, `15`, `16`) tras ajustar la columna izquierda en vinculación y centrar `Mi cuenta` en PC.
- **Integridad de `docs/diseno/README.md`:** `stage_png=403`, `comp_png=36`, `total_png=439`, `html=96`, `links=523`, `broken=0`, `orphans_13_26=0`, `forbidden=0`.
- **Smoke check Playwright en el repo (`docs/diseno/26-entrar-con-google/fuente/`):** `3` HTML verificados con fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono`), `0` errores de consola/página y `0 px` de desborde.
- **`make check`:** salida `0` (`769/769` Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, NoSQL `32`, Git `48`, Linux `52`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `36` órdenes / `164` retos).
