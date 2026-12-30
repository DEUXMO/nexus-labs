# Sesión 2026-12-30 · Etapa 34 · Ciberseguridad (maquetas aprobadas)

## Objetivo
Incorporar las maquetas aprobadas por el dueño (`DEUXMO`) para **`07 · Ciberseguridad`**, cerrando la modernización visual de las 7 rutas de NEXUS LABS. Solo se añaden documentos y propuestas visuales en `docs/diseno/` y `docs/sesiones/`.

## Decisiones clave (enfoque híbrido)
- **Reutilizar `linux-vm` (Alpine 3.21 real en `v86` + `xterm.js`):** en `SEG-3`, `SEG-11` y `SEG-19` para análisis forense de registros, permisos de solo lectura (`0444`), huella `sha256sum` y revisión de binarios SUID en sistema de archivos real.
- **Reutilizar `programacion` (Python 3.12 real en Pyodide):** en `SEG-20` (alineado con el PR abierto `#181`) para scripts defensivos de detección y alertas `alertas.json`.
- **Conservar `seguridad` (`seguridad-sim.js`, CSP estricto, 64 retos RFC 5737):** una VM de 32 bits sin red externa no levanta DMZ + red interna + IAM + Wi-Fi; por eso se complementa con mapa SVG de frontera RoE, bloqueo fuera de alcance (`8.8.8.8`), Kill Chain de 4 pasos, estado de cortafuegos UFW, visor de evidencias (`auth.log`, `scope.txt`, `notas_roe.md`, `defensa.txt`), calculadora visual CVSS 3.1 (`calcCvssSimple()`) y reporte Purple Team copiable.
- **Accesibilidad y móvil:** pestañas `role="tablist"` sin `aria-controls` con subrayado por borde (`::after`), `<details>` sin encabezados dentro de `<summary>`, `<progress>` nativo, botones de copia con `command="--copy"` y hermano `[role="status"]`, tablas en `.table-wrapper[role="region"][tabindex="0"]` y controles táctiles `≥ 44×44 px` en `390 px` / `360 px`.

## Archivos añadidos y actualizados
- `docs/diseno/34-ciberseguridad/` (16 capturas PNG en modo oscuro y claro).
- `docs/diseno/34-ciberseguridad/fuente/` (`1-seguridad-consola-soc-pc.html`, `2-seguridad-vm-y-reporte-pc.html`, `3-seguridad-movil.html`, con `@font-face` apuntando a `../../../../internal/web/static/fonts/*.woff2`).
- `docs/diseno/README.md` (tablas, conteo verificado `451 PNG` / `105 HTML` y sección 34 con notas para Claude Code).
- `docs/sesiones/2026-12-30-etapa-34-ciberseguridad.md` (esta nota).

## Verificación realizada
- Ajuste previo tras inspección visual: en la maqueta 1 (`est-seg-evidencias-logs`, capturas 5 y 6) se sincronizó la etiqueta del mapa SVG a `8080 abierto` (ámbar) para coincidir con el estado del cortafuegos lateral.
- Smoke check Playwright sobre los 3 HTML de `fuente/`: fuentes locales cargadas (`JetBrains Mono` y `Plus Jakarta Sans`), `0` errores de consola/página, `0 px` de desbordamiento.
- Enlaces de `docs/diseno/README.md`, ausencia de `.woff2` en `docs/diseno/`, glosario estricto, `.github/credenciales/revisar.sh` y `make check`.

## Sin tocar
- Ningún archivo de código Go, plantillas, JS de producción, `.github/`, `scripts/`, `AGENTS.md` ni `CLAUDE.md`.
