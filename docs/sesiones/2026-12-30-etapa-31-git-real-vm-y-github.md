# Nota de sesión · Etapa 31 (Git real en VM Alpine y vista tipo GitHub interna)

**Fecha:** 2026-12-30  
**Rama:** `docs/git-real-vm-y-github-etapa-31` → `develop` (PR #185)  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y notas de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`5d8d5ae`). Las Etapas 29 y 30 permanecen abiertas en las PR #183 y #184 pendientes de unión.

## Qué se entregó

**Etapa 31 · `docs/diseno/31-git-real-vm-y-github/` (`3 HTML + 16 PNG`)**

Propone la evolución real de `04 · Git y GitHub` (`entorno-git-vm`, inicialmente solo para cuentas de administrador) reutilizando la base **Alpine 3.21 + v86 0.5.530 + xterm.js 6.0.0** de `internal/web/static/entornos/linux-vm/` con Git 2.47 y un remoto *bare* local `/srv/remotos/equipo/tienda.git` sin internet, en PC (`1440 px`, verificado en `1280 px`) y móvil (`390 px`, verificado en `360 px`), en tema oscuro y claro:

1. **`1-git-vm-terminal-y-remoto-pc.html` (PC `1440 px`, 6 PNG):**
   - Guía de `GIT-9.1.1` con botón `Copiar`, terminal Linux + Git 2.47 conectada al remoto *bare* `/srv/remotos/equipo/tienda.git` y grafo SVG sincronizado vía `ttyS1` (`nexus-agente`).
   - Tarjeta de primera carga con `<progress>` nativo (`69 %`, `5,4 de 7,8 MB`, `~0,18 s` desde caché, `~185 MB` RAM estimada) y pantalla de error recuperable con retorno al simulador ligero (`60 KB`).

2. **`2-git-github-interno-pr-pc.html` (PC `1440 px`, 6 PNG):**
   - Vista remota interna tipo GitHub (sin cuentas ni marcas externas) para `PR #14` (`feat/carrito → main`), pestañas `Archivos cambiados (2)` / `Conversación (2)` / `Commits (2)` y diffs unificados desplegables en `<details>`.
   - Escenario real de conflicto `GIT-10.3.2` (`precios.js` y `README.md` en `PR #15`) con botón de fusión bloqueado accesible (`aria-disabled="true"`).
   - Diálogo modal nativo `<dialog>` para elegir entre `git merge --no-ff` o `Squash` mostrando el comando real.

3. **`3-git-vm-y-github-movil.html` (móvil `390 px`, 4 PNG):**
   - Pestañas `Reto` / `Terminal` / `Remoto PR`, fila táctil con 8 teclas rápidas (`Tab`, `Ctrl+C`, `↑`, `git status`, `git add .`, `git commit`, `git push`, `git log`) de `≥ 44×44 px`, diff desplazable accesible y `<dialog>` nativo de fusión.

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **Interruptor y vuelta atrás:** proponer `entorno-git-vm` inicialmente solo para cuentas de administrador (igual que `entorno-linux-vm`), conservando siempre el botón de 1 clic hacia el simulador ligero `git-sim.js` (`~60 KB`) sin perder avance.
- **VM y remoto *bare* 100 % locales:** reutilizar `v86 0.5.530`, Alpine 3.21 y `xterm.js 6.0.0` en una instantánea dedicada `imagen-git-1.0.0/estado.zst` (`~7,8 MB` primera carga, `~0,18 s` desde caché, VM fija de `96 MB`) con Git 2.47 y un repositorio *bare* en `/srv/remotos/equipo/tienda.git` configurado como `origin`. Leer ramas, commits, diffs y conflictos por `ttyS1` (`nexus-agente`), sin red externa ni cuentas de terceros.
- **Accesibilidad y patrones web:** usar pestañas `role="tablist"` en una sola fila sin `aria-controls`, `<progress>` nativo sin texto interno ni `tabindex`, `<details>` para diffs sin encabezados dentro de `<summary>`, botón copiar con `command="--copy"` + `commandfor` y aviso `role="status"` externo (con fallback `click` y `\u00A0`), tablas dentro de `.table-wrapper` (`role="region" tabindex="0"` con `<caption>` y `<th scope="col">`), `<dialog>` nativo con `showModal()`, `autofocus` en `Cancelar`, sin `role="dialog"` ni `aria-modal`, y las 8 teclas táctiles `≥ 44 px` en móvil.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG capturados (`device_scale_factor=2`), `0` errores de consola/página, `0 px` de desborde (`1440`/`1280` PC y `390`/`360` móvil), `0` incidencias de contraste WCAG AA, `0` controles `< 44 px` en móvil (incluidas las 8 teclas rápidas), `0` incidencias de accesibilidad MWG, fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono`), glosario limpio e interacciones OK.
- **Inspección visual directa:** revisadas las `16/16` capturas PNG tras alinear los 3 nodos del grafo SVG con cada commit en `31_1`, condensar `Canal interno` en una sola línea, separar verde/rojo en `ARCHIVOS TOCADOS` y alinear encabezados numéricos en `31_2`, ajustar la tabla diff móvil a `10.5 px` con `font-variant-ligatures: none` y ordenar el subtítulo de `PR #14` en `31_3`.
- **Integridad de `docs/diseno/README.md`:** `stage_png=451`, `comp_png=36`, `total_png=487`, `html=105`, `woffs_31=0`, `links=590`, `broken=0`, `orphans_31=0`, `forbidden=0`.
- **Smoke check Playwright en el repo (`docs/diseno/31-git-real-vm-y-github/fuente/`):** `3` HTML verificados cargando `Plus Jakarta Sans` y `JetBrains Mono` desde `../../../../internal/web/static/fonts/*.woff2`, `0` errores de consola/página y `0 px` de desborde (`1440`/`1280` y `390`/`360`).
- **`make check`:** salida `0` (`769/769` Programación; Docker `96`, Web `28` / `145` casos, API `20`, SQL `32`, SQL con PostgreSQL real `32` / arranque `5276 ms`, NoSQL `32`, Redis `24`, Neo4j `24`, Git `48`, Linux `68`, Linux real v86 `8` / lista `307 ms` / revisión `~492 ms`, Seguridad `64`, COBOL `96`, Ensamblador `72`, C `96`, Lua `96`, Prolog `96`, Forth `96`, Fortran `96`, TypeScript `96` y Marco `61` órdenes / `164` retos).
