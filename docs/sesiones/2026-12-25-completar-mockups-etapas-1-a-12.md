# Sesión 2026-12-25: Completar mockups de Etapa 10, comparativas e instrucciones de relevo para Claude

## Contexto y objetivo

El dueño pidió subir **todos los mockups** (etapas 1 a 12 completas más los de esta sesión), sumar las **comparaciones** realizadas frente a `operacion-fortaleza` y `cyberlab-academy`, y dejar **instrucciones claras de relevo** para que Claude (en web eligiendo `develop` y en el IDE tras `git pull`) sepa siempre qué vistas están vigentes, cuáles están pendientes y cuáles son historial.

Al auditar `origin/develop` (`626a4fa`, PR #73), las etapas **1 a 9, 11 y 12** ya estaban completas en `docs/diseno/` (incluidos los 6 PNGs de `8-entornos-herramientas-v2-5/`, idénticos byte a byte a los de esta sesión, y los 3 HTML interactivos + 6 vistas principales de la etapa 10). Faltaban los **10 PNG** restantes de la etapa 10, el índice maestro de las 12 etapas, las **4 comparaciones** con sus **36 capturas de referencia** y la regla explícita en `CLAUDE.md` y `AGENTS.md`.

## Qué cambió

- **3 vistas de escritorio restantes de la etapa 10** en `docs/diseno/10-academia-roles-y-lobbies-v2-5/`:
  - `7-Modulo-Git-Claro-v2-5.png` (`1280×698`)
  - `8-Modulo-Programacion-Aula-v2-5.png` (`1280×745`)
  - `9-Modulo-Ciberseguridad-Aula-v2-5.png` (`1280×824`)
- **7 capturas de verificación de la implementación de etapa 10 (PR #48)** en `docs/diseno/10-academia-roles-y-lobbies-v2-5/capturas-implementacion/`:
  - `1-Portada-Oscuro.png` (`1440×1604`)
  - `2-Inicio-Estudiante-Oscuro.png` (`1440×1793`)
  - `3-Inicio-Estudiante-Claro.png` (`1440×1793`)
  - `4-Inicio-Estudiante-Movil.png` (`390×3323`)
  - `5-Panel-Admin-Oscuro.png` (`1440×2532`)
  - `6-Panel-Admin-Claro.png` (`1440×2532`)
  - `7-Panel-Admin-Movil.png` (`390×5323`)
- **4 comparativas históricas y 36 capturas de referencia** en `docs/diseno/comparativas/`:
  - `comparativa_visual.md`, `comparativa_base_datos.md`, `comparativa_todos_los_modulos.md` y `entornos_herramientas_reales.md` (convertidas a Markdown estándar de GitHub sin bloques `carousel`, sin rutas locales absolutas y con aviso de referencia histórica de 2026-12-23).
  - `capturas/`: 36 PNG (`cyberlab_*` [5], `fortaleza_*` [17], `nexus_*` [14]); las 6 imágenes de entornos v2.5 enlazan directamente a `../8-entornos-herramientas-v2-5/` para no duplicarlas.
- **Conexión y relevo entre agentes**:
  - `docs/diseno/README.md`: bloque fijo **«Vistas vigentes y relevo entre agentes»** (Etapa 12 vigente, pendientes «En preparación», etapas 1–11 y `comparativas/` como historial), **«Índice completo de mockups (etapas 1 a 12)»** (`77 PNG` y `45 HTML`), enlaces de etapa 10 (`7`..`9`, 3 HTML en `fuente/` y 7 capturas) y sección **«Comparativas de referencia (2026-12-23)»**.
  - `CLAUDE.md`: nueva sección **«Vistas, mockups y relevo entre agentes»** (rama `develop` en web e IDE, leer el bloque vigente de `docs/diseno/README.md`, abrir `.png`/`.html` antes de editar y no mezclar etapas históricas ni comparativas).
  - `AGENTS.md`: paso 2 en **«1. Antes de cambiar algo»** para leer el bloque vigente de `docs/diseno/README.md` antes de modificar pantallas, textos visibles o mockups.

## Qué no se añadió a propósito

- No se añadieron capturas intermedias obsoletas (`entrega0_*`) ni `vistas_escritorio.md`, porque las 9 vistas finales de escritorio ya están en `docs/diseno/10-academia-roles-y-lobbies-v2-5/`.
- No se modificó ningún archivo de código ejecutable, plantilla, migración ni flujo de trabajo.

## Probado

- Validación con `file` de los 10 PNG de la etapa 10 y de las 36 capturas de `docs/diseno/comparativas/capturas/`: todos son PNG válidos y no vacíos.
- Comparación `cmp -s` de los 6 PNGs locales de `entornos_v2_5/` contra `docs/diseno/8-entornos-herramientas-v2-5/`: los 6 coinciden byte a byte.
- Verificación automática en Python sobre `docs/diseno/README.md`, `docs/diseno/comparativas/*.md`, `CLAUDE.md` y `AGENTS.md`: enlaces relativos existentes, `0` rutas `/home/antigravity`, `0` cercas `carousel`, `16/16` PNG de etapa 10 y `36/36` capturas de comparativas referenciados.
- `make fmt && go test -count=1 ./...` (incluye `internal/guardrails/...`) en verde.
- Escaneo de historial de commits con `.github/credenciales/revisar.sh` (gitleaks) tras el commit antes de hacer `git push`.

## Sin probar

- `make ui` completo en Chromium, Firefox y WebKit y verificación contra Neon en producción (no se modificó código ejecutable; la CI del PR ejecutará sus revisiones al tocar `CLAUDE.md`).
- La promoción hacia `main` queda pendiente hasta fusionar `develop → main`.
