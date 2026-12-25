# Sesión 2026-12-25: Completar mockups de Etapa 10 e índice de etapas 1 a 12

## Contexto y objetivo

El dueño pidió subir **todos los mockups** (etapas 1 a 12 completas más los de esta sesión) al repositorio `DEUXMO/nexus-labs` mediante PR hacia `develop`.

Al auditar `origin/develop` (`626a4fa`, PR #73), las etapas **1 a 9, 11 y 12** ya estaban completas en `docs/diseno/` (incluidos los 6 PNGs de `8-entornos-herramientas-v2-5/`, idénticos byte a byte a los de esta sesión, y los 3 HTML interactivos + 6 vistas principales de la etapa 10). Faltaban por subir **10 archivos PNG** de la etapa 10 y el índice unificado de las 12 etapas en `docs/diseno/README.md`.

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
- **`docs/diseno/README.md`**:
  - Nuevo **«Índice completo de mockups (etapas 1 a 12)»** con conteos reales verificados en disco (**77 PNG** y **45 HTML**) y enlaces directos a cada carpeta.
  - En la sección **10**, filas nuevas para las vistas `7`..`9`, enlaces a las 3 fuentes HTML de `fuente/` y subtabla con las 7 capturas de verificación de `capturas-implementacion/`.

## Qué no se añadió a propósito

- No se copiaron capturas de otros repositorios (`operacion-fortaleza`, `cyberlab-academy`) ni capturas intermedias obsoletas (`entrega0_*`, `nexus_*`) para mantener `docs/diseno/` limpio y exclusivo de NEXUS LABS.
- No se modificó ningún archivo de código ejecutable, plantilla, migración ni flujo de trabajo.

## Probado

- Validación con `file` de los 10 PNG copiados: todos son imágenes PNG válidas y no vacías.
- Comparación `cmp -s` de los 6 PNGs de entornos v2.5 locales contra `docs/diseno/8-entornos-herramientas-v2-5/`: los 6 coinciden byte a byte.
- Verificación automática en Python de todos los enlaces relativos Markdown de `docs/diseno/README.md` y cobertura de todos los PNG de `docs/diseno/10-academia-roles-y-lobbies-v2-5/` (sin enlaces rotos).
- `go test -count=1 ./internal/guardrails/...` en verde.
- Escaneo de historial de commits con `.github/credenciales/revisar.sh` (gitleaks) tras el commit antes de subir la rama.

## Sin probar

- La CI de código y pantallas (`.github/workflows/ci.yml`) omite `docs/diseno/**` y `docs/sesiones/**` mediante `paths-ignore`, porque este PR solo añade documentación e imágenes.
- La promoción hacia `main` (si se desea tener estos 10 PNGs y el índice también en `main`) queda pendiente hasta fusionar `develop → main`.
