# Sesión 2026-12-25 — Escala de lenguajes en PC de Etapa 19 (`1440 px`)

- **Rama:** `docs/escala-lenguajes-pc-etapa-19` (creada desde `docs/flujo-acceso-movil-etapa-18` tras sincronizar el PR #120 con `develop`). El dueño aprobó subir las maquetas de la Etapa 19 y pidió corregir el conflicto del PR #120.
- **PR:** #124 hacia `develop` *(unir primero el PR #120 y después el PR #124 sin conflictos)*.
- **Qué cambia:**
  - Se añaden **3 maquetas HTML interactivas** y **22 capturas PNG (`1440 px`, claro y oscuro)** en `docs/diseno/19-escala-lenguajes-pc/`:
    - `1-portada-pc.html` (`1`–`6`): Portada (`/`) en 2 niveles (*Base compartida · 19 niveles* y *Niveles propios · 12 retos*) con rejilla `:has()` sin tarjetas huérfanas (`5` en 1 fila, `8` en `4×2`), Programación con `19 niveles / 6 partes` reales (`indice.json`), Web con `9 niveles` (PR #116), mini-aula deslizante y cero «30 segundos».
    - `2-empezar-pc.html` (`7`–`14`): `/empezar` Maestro–Detalle que cabe entero en `900 px` con 7 y 10 lenguajes (`0 px` de scroll vertical), radio nativo oculto solo visualmente, selección por `box-shadow: inset` sin salto de tamaño y vista previa viva con un solo botón principal.
    - `3-cuenta-pc.html` (`15`–`22`): `/cuenta` (`main` a `740 px`) con selector agrupado (*Base compartida* + *Niveles propios* en `2×2` vía `:has()` cuando quedan 4 activos), aviso ámbar de lenguaje pausado ocultando el desactivado (reglas de Etapa 17) y retorno rápido a `Python`.
  - Se actualiza `docs/diseno/README.md` añadiendo la Etapa 19 en la tabla de relevo, en el índice (`275` PNG de etapas `+ 36` en `comparativas/` = `311` PNG, `73` HTML) y en la sección `## 19. Escala de lenguajes en PC (1440 px)`.
- **Qué no cambia:** ningún archivo de código Go, plantillas, `AGENTS.md` ni `CLAUDE.md`.
- **Verificaciones:**
  - `docs/diseno/`: `275` PNG de etapas (`+36` en `comparativas/` = `311`), `73` HTML, `349` enlaces verificados (`0` rotos, `0` huérfanos en etapas 13–19, `0` rutas locales o términos prohibidos).
  - Playwright sobre los 3 HTML finales: `Plus Jakarta Sans` y `JetBrains Mono` cargadas desde `../../../../internal/web/static/fonts/`, `0` errores de consola o página, `0 px` de desbordamiento en `1440 px` y `1280 px`, `2-empezar-pc.html` en `900 px` exactos (`≤ 900 px`) tanto con 7 como con 10 lenguajes.
  - Contraste WCAG AA (`≥ 5.53:1` en claro, `≥ 7.72:1` en oscuro) y glosario limpio (`0` `área`, `curso` fuera de «En curso», `taller`, `módulo`, `NEXUS Code`, `docente` ni `30 segundos`).
  - `make check` en verde (código `0`, con `769/769` comprobaciones de Programación, `16` retos de Web y todos los entornos OK).
- **Cómo deshacerlo:** revertir el PR #124. No hay migraciones ni cambios de código en ejecución.
