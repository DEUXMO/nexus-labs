# Nota de sesión · Etapa 32 (Desarrollo Web y APIs: Práctica web + Cliente de API)

**Fecha:** 2026-12-30  
**Rama:** `docs/desarrollo-web-y-api-etapa-32` → `develop` (PR #186)  
**Rol:** Antigravity (solo maquetas visuales en `docs/diseno/` y notas de sesión; sin cambios en código Go, plantillas ni `AGENTS.md`/`CLAUDE.md`).  
**Base:** `origin/develop` (`5d8d5ae`). Las Etapas 29, 30 y 31 permanecen abiertas en las PR #183, #184 y #185 pendientes de unión.

## Qué se aprobó y entregó

**Etapa 32 · `docs/diseno/32-desarrollo-web-y-api/` (`3 HTML + 16 PNG`)**

Tras investigar la implementación real de `02 · Web: frontend y backend` (`48` retos en `WEB-1`..`WEB-10`) y referentes actuales de editores web y clientes REST locales (DevTools, CodePen, Hoppscotch y Bruno), se diseñó la renovación visual y de ergonomía sin sustituir los motores ligeros ya existentes:

1. **`1-web-practica-fullstack-pc.html` (PC `1440 px`, 6 PNG):**
   - Editor multiarchivo con numeración de líneas para los 4 archivos reales de `WEB-10` (`index.html`, `styles.css`, `servidor.js`, `app.js`), barra de acciones (`Copiar código`, `Formatear`, `Restaurar`).
   - Barra de vista previa con conmutador `Escritorio` / `Móvil 390 px` (clave para `WEB-10.1.3 · La tienda en el celular`) y tema claro/oscuro independiente del lienzo (`color-scheme` + fondo explícito).
   - Bandeja inferior integrada **Consola y Red** (`Red`, `Consola`, `Pruebas`) que separa los errores JS del DOM de la vista previa y muestra cada `fetch()` interceptado entre `app.js` y `servidor.js`, más error resaltado en línea 14 de `servidor.js` (`WEB-10.3.3`).

2. **`2-api-cliente-rest-pc.html` (PC `1440 px`, 6 PNG):**
   - Columna izquierda colapsable **Colección de rutas** con 14 operaciones agrupadas a partir de `api-sim.js` (`Productos`, `Pagos y tareas`, `Seguridad y errores`, `Salud y métricas`).
   - Barra HTTP con selector de método (`appearance: base-select` y respaldo nativo), presets rápidos de rol (`Sin token` / `Usuario` / `Admin` para contrastar `401`, `403` y `200`), cuota `5 req/min` con resaltado de recuperación en `429`.
   - Panel de respuesta con pestañas `Cuerpo JSON`, `Cabeceras` y `cURL` copiable, más ficha pedagógica automática para `201 Created`, `422 RFC 9457` y `429 Too Many Requests`.

3. **`3-web-y-api-movil.html` (móvil `390 px`, 4 PNG):**
   - Práctica web táctil con pestañas de 1 fila (`Reto` | `Código` | `Vista previa`), cuadrícula **2×2 de archivos** (los 4 visibles sin recorte en `390` y `360 px`) y barra táctil de símbolos web (`<`, `>`, `/`, `{`, `}`, `;`).
   - Cliente de API móvil con selector de método, URL, presets de rol, cuota, pestañas `JSON` / `Cabeceras` / `cURL` y todos los controles `≥ 44×44 px`.

## Investigación y decisiones de arquitectura

- **Mantener el doble sandbox `preview-web` (`25 KB`):** `internal/web/static/entornos/web/` ya ejecuta HTML/CSS/JS reales en `<iframe sandbox="allow-scripts" srcdoc="...">` con doble CSP interna, `WebBucles.proteger` e intercepción de `window.fetch` hacia `servidor.js`. No conviene añadir WebContainers ni una VM Node pesada.
- **Mantener `ApiSim` (`22 KB`, CSP `estricto`):** cubre de forma local y sin red externa las 12 rutas reales de `WEB-4`..`WEB-8` (idempotencia, trabajos `202`, HMAC, RFC 9457 `422`, auditoría `admin` y límite de ritmo).

## Relevo para Claude Code

- **No renderizar `.maqueta-bar`:** solo alterna estados dentro de la maqueta.
- **`entornos/web/` (`entorno-web`):** conservar el doble sandbox `srcdoc` + `WebBucles.proteger` + intercepción de `fetch()` hacia `servidor.js`; añadir numeración de líneas, barra de vista previa (`Escritorio` / `Móvil 390 px` + fondo independiente comunicado al `srcdoc` mediante `postMessage`/clase), bandeja **Consola y Red** y pestañas sin `aria-controls`.
- **`entornos/api/` (`entorno-api`):** conservar `ApiSim`; añadir colección colapsable de rutas, presets `Sin token` / `Usuario` / `Admin`, `<select>` estilizado con `@supports (appearance: base-select)` y respaldo nativo, pestañas `Cuerpo JSON` / `Cabeceras` / `cURL` con `command="--copy"` y hermano `role="status"`, y ficha explicativa para `201`, `422 RFC 9457` y `429`.
- **Móvil y accesibilidad:** cuadrícula 2×2 de archivos, controles táctiles `≥ 44×44 px`, `font-variant-ligatures: none` en monoespaciado, `<summary>` sin encabezados internos y toda tabla dentro de `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`.

## Verificaciones reales ejecutadas

- **Playwright (auditoría de origen):** `16/16` PNG (`device_scale_factor=2`), `0` errores de consola/página, `0 px` de desborde (`1440`/`1280` PC y `390`/`360` móvil), `0` fallos de contraste WCAG AA (incluyendo `.preview-canvas`), `0` controles `< 44 px` en móvil, `0` incidencias MWG, `0` incidencias de glosario, fuentes locales (`JetBrains Mono`, `Plus Jakarta Sans`) e interacción `3/3` correcta.
- **Inspección visual directa:** revisadas las `16/16` PNG tras ampliar el editor de `app.js` en `32_1`, reflejar el botón `+ Agregar` a ancho completo en la vista previa `390 px`, marcar criterio #2 en rojo durante `est-web-error`, sincronizar `aria-current` en la colección lateral y resaltar `Reiniciar ventana` en `429` en `32_2`, y pasar las pestañas de archivo a cuadrícula 2×2 en `32_3`.
- **Integridad de `docs/diseno/README.md`, smoke check Playwright en el repo y `make check`:** ejecutados al preparar este PR (ver resultados en el cuerpo del PR).
