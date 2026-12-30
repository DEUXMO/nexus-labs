# Sesión 2026-12-30 · Etapa 33 · Docker y Contenedores (maquetas aprobadas)

## Objetivo
Incorporar las maquetas aprobadas por el dueño (`DEUXMO`) para la modernización visual de **`06 · Docker y Contenedores`** (`entorno-docker`, `140 KB`, CSP estricto, 96 retos en `DOCK-1`..`DOCK-8`), con entrega únicamente de documentación y propuestas visuales (`docs/diseno/` y `docs/sesiones/`).

## Decisiones clave
- **Conservar `docker-sim.js` en RAM (`140 KB`, CSP estricto):** no es viable ejecutar un daemon `dockerd` real en el navegador con `v86` (32 bits sin red externa) ni `container2wasm` (imagen fija sin `docker build` ni `compose up` interactivos).
- **Aprovechar datos que el simulador ya calcula:** `sim.state()` ya expone `images[].layers[]` (`id`, `createdBy`, `size`), `sizeHuman`, `healthcheck`, `containers[]` (`state`, `exitCode`, `oomKilled`, `health`, `restartPolicy`, `ports[]`, `mounts[]`, `networks{}`, `compose`, `logs[]`), `networks[]` (`driver`, `subnet`, `internal`, `dns`, `containers[]`), `volumes[]` (`usedBy[]`, `size`) y `registry{}`; además de `DockerSim.lintDockerfile()` y `DockerSim.parseCompose()`.
- **Modal nativo «Hazlo con Docker real»:** `<dialog>` nativo con los mismos comandos copiables (`command="--copy"` + `[role="status"]`) para practicar en un equipo local.
- **Accesibilidad y móvil:** pestañas `role="tablist"` sin `aria-controls`, `<progress>` nativo, tablas dentro de `.table-wrapper[role="region"][tabindex="0"]`, tarjetas adaptables con Container Queries y controles táctiles `≥ 44×44 px` en `390 px` / `360 px`.

## Archivos añadidos y actualizados
- `docs/diseno/33-docker-y-contenedores/` (16 capturas PNG en modo oscuro y claro).
- `docs/diseno/33-docker-y-contenedores/fuente/` (`1-docker-terminal-y-topologia-pc.html`, `2-docker-dockerfile-y-capas-pc.html`, `3-docker-movil.html`, con `@font-face` apuntando a `../../../../internal/web/static/fonts/*.woff2`).
- `docs/diseno/README.md` (tablas, conteo verificado `451 PNG` / `105 HTML` y sección 33 con notas para Claude Code).
- `docs/sesiones/2026-12-30-etapa-33-docker-y-contenedores.md` (esta nota).

## Verificación realizada
- Ajuste previo de inspección visual: en la maqueta 2 (`est-img-lint-pesada`, capturas 9 y 10) se corrigió `5 capas · 0 en caché` a `4 capas · 0 en caché` para coincidir con las 4 capas desglosadas (`920 MB + 42 MB + 40 MB + 38 MB = 1.04 GB`).
- En los 3 HTML de `fuente/`: carga de `JetBrains Mono` y `Plus Jakarta Sans` desde `../../../../internal/web/static/fonts/`, `0` errores de consola/página, `0 px` de desbordamiento y `0` incidencias de glosario/backticks.
- Comprobación de enlaces de `docs/diseno/README.md`, ausencia de `.woff2` dentro de `docs/diseno/`, `.github/credenciales/revisar.sh` y `make check`.

## Sin tocar
- Ningún archivo de código Go, plantillas, JS de producción, `.github/`, `AGENTS.md` ni `CLAUDE.md`.
