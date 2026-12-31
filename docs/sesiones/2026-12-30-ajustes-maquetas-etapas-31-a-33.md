# Relevo 2026-12-30 · Ajustes de maquetas (Etapas 31 a 33)

Correcciones visuales y técnicas sobre las maquetas aprobadas de las Etapas **31**, **32** y **33** siguiendo las observaciones de Claude Code en [2026-12-30-union-etapas-29-a-33.md](2026-12-30-union-etapas-29-a-33.md) y la limpieza de notas obsoletas en [README.md](../diseno/README.md). Solo modifica `docs/diseno/` y `docs/sesiones/`.

## Ajustes realizados

1. **Etapa 33 · `06 · Docker y Contenedores` (`compose.yml` válido también en Docker real):**
   - En [1-docker-terminal-y-topologia-pc.html](../diseno/33-docker-y-contenedores/fuente/1-docker-terminal-y-topologia-pc.html) y [3-docker-movil.html](../diseno/33-docker-y-contenedores/fuente/3-docker-movil.html), `db` (`postgres:16-alpine`) añade `environment` con `POSTGRES_DB`, `POSTGRES_USER` y `POSTGRES_PASSWORD` referenciando variables del entorno (`${DB_NAME}`, `${DB_USER}`, `${DB_PASSWORD}`), y tanto `cache` como `db` incluyen su bloque `healthcheck` (`redis-cli ping` y `pg_isready`, `interval: 10s`) para que `healthy` sea real.
   - En `.env` de la maqueta PC se añade `DB_PASSWORD=ejemplo_local` con el aviso `# Cambiar antes de usar Docker real`.
   - Se actualiza la barra de validación a `3 servicios · 2 healthcheck · 1 volumen` y se amplía ligeramente la altura de `.code-pane` para mostrar el `compose.yml` completo sin recortes.
2. **Etapa 32 · `02 · Web: frontend y backend` (sin tiempos en `ms` inventados):**
   - En [1-web-practica-fullstack-pc.html](../diseno/32-desarrollo-web-y-api/fuente/1-web-practica-fullstack-pc.html) se elimina la columna `Tiempo` de la tabla de Red y los campos `ms` de las filas simuladas.
   - En [2-api-cliente-rest-pc.html](../diseno/32-desarrollo-web-y-api/fuente/2-api-cliente-rest-pc.html) se sustituye el tiempo fijo por la etiqueta `Motor local`, conservando el estado HTTP y el peso real calculado en bytes.
   - En [3-web-y-api-movil.html](../diseno/32-desarrollo-web-y-api/fuente/3-web-y-api-movil.html) se reemplazan los milisegundos de la insignia de respuesta por `Local`.
3. **Etapa 31 · `04 · Git y GitHub` (aviso de memoria en móvil):**
   - En [3-git-vm-y-github-movil.html](../diseno/31-git-real-vm-y-github/fuente/3-git-vm-y-github-movil.html) se añade un aviso sobrio de consumo (`~185 MB`) recomendando `Ligero (60 KB)` en teléfonos sencillos.
4. **Limpieza del índice `docs/diseno/README.md`:**
   - Se retiran las notas obsoletas «pendiente de unión en PR #183 / #184» en las filas de las Etapas 30 y 31, y se dejan explícitos los ajustes en las notas para Claude Code de las Etapas 31, 32 y 33.

## Verificación

- Auditorías Playwright re-ejecutadas para Etapas 31, 32 y 33 (`16/16 PNG` cada una, `0` errores de consola/página, `0` fallos MWG, `0` fallos de contraste WCAG AA, `0` controles `< 44 px` en móvil y `0 px` de desbordamiento).
- Conteo en `docs/diseno/`: `531 PNG` y `120 HTML`, `0` fuentes `.woff2`, `0` enlaces rotos y `0` incidencias de glosario.
- `.github/credenciales/revisar.sh` sin hallazgos tras añadir el marcador de ejemplo `DB_PASSWORD=ejemplo_local`.
