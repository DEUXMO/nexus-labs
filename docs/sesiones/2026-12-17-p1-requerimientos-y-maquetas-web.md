# Sesión 2026-12-17 — P1: Requerimientos por carpetas y maquetas Web v2.5

## Qué se pidió

Tras abrir el PR #32 de notificaciones en GitHub Mobile, se pidió avanzar de inmediato con **P1**:
1. Subir a GitHub la documentación completa de requerimientos funcionales, arquitectura y hoja de ruta organizada por carpetas y manteniendo actualizados los `README`.
2. Presentar las maquetas visuales de **Web escritorio (`1440×900`) primero** (dejando el refinamiento de Móvil para una fase posterior), manteniendo intactos los 18 niveles y 216 retos de Programación (`LOG-1…18` en Python y JavaScript).

## Qué se hizo

- **Carpeta `docs/requerimientos/` (100 % en español sencillo):**
  - `README.md`: índice maestro y estado del proyecto.
  - `funcionales.md`: requerimientos por pantalla, inventario y brecha de los 7 cursos desde `operacion-fortaleza`, y 7 criterios binarios de aceptación.
  - `arquitectura-y-seguridad.md`: ingeniería inversa comparativa, por qué Go SSR + cajas aisladas en vez de SPA, explicación paso a paso de las 4 barreras de aislamiento (código de alumno, Docker y laboratorio Red Team en `192.0.2.0/24`), perfiles de seguridad y mensajes `postMessage` v2.
  - `hoja-de-ruta.md`: priorización `P0` → `P5` (Web primero → Móvil después), responsabilidades del equipo sin conflictos y las 3 pausas humanas.
- **Maquetas Web escritorio v2.5 · «Taller Sereno» (`docs/diseno/7-reestructura-visual/`):**
  - 6 fuentes HTML autocontenidas usando las tipografías locales oficiales (`Plus Jakarta Sans` y `JetBrains Mono` sin ligaduras) y 6 capturas PNG `1440×900` renderizadas con Chrome/Playwright:
    1. `1-Sistema-v2-5.png`: tokens oscuro y claro, nuevo `--borde-control` (`3,61:1` / `4,76:1`), sintaxis propia, escala 1,25, nodos y colores de las 7 rutas.
    2. `2-Inicio-v2-5.png`: cabecera de 4 destinos, racha/XP alineados, foco Parte 1 de 6 con nodos adaptables, 2 accesos serenos y 7 rutas.
    3. `3-Ruta-Partes-v2-5.png`: vista maestra-detalle de `/rutas/programacion` por Partes + niveles con descripción de 1 línea y selector Python/JavaScript.
    4. `4-Aula-Taller-NEXUS.png`: nuevo Molde Universal «Taller NEXUS» (`LOG-1.1.1`) sin clon gris de Visual Studio Code ni 220 px de barra lateral decorativa; nodos circulares de paso, guía en 3 bloques, botón «Ocultar la explicación», editor `#090F1B` y salida clara.
    5. `5-Aula-Estados-v2-5.png`: los 4 estados obligatorios (`Cargando`, `Vacío` con «Restaurar código inicial», `Error con recuperación` + fallo de guardado con «Reintentar» sin perder código, y `Éxito` con `+10 XP` y «Siguiente reto →»).
    6. `6-Guia-Rapida-y-Docker.png`: Guía Rápida (`<dialog>`) abierta sobre el Aula sin perder código, y el mismo Molde Universal alojando Docker (`DOCK-1`).
- **Actualización de guías:** actualizados `README.md`, `docs/README.md` y `docs/diseno/README.md`.
- **Apertura vía robot (`auto-pr.yml`):** PR #33 creado por `app/github-actions` con revisión solicitada a `DEUXMO` y vistas previas directas de las 6 maquetas en su descripción.

## Probado

- **Renderizado e inspección visual de los 6 PNG (`1440×900`):** verificado con Playwright + Chrome local que cargaron `Plus Jakarta Sans` y `JetBrains Mono` reales, sin desbordamientos (`scrollWidth = 1440`, `scrollHeight = 900`), y revisadas una a una las 6 capturas PNG tras el refinamiento (cero recortes, cero solapamientos).
- **`make check`:** formato, `go vet ./...`, los 9 paquetes de `go test -count=1 ./...` (incluidos guardrails de secretos, plantillas y aislamiento) y `677/677` comprobaciones de retos Python y JavaScript en verde.

## Sin probar

- La implementación real en CSS/HTML (`app.css`, `aula.css`, `templates/*.html`) y la prueba de pantalla (`make ui` / `make metricas`): corresponden a **P2** una vez que el dueño apruebe visualmente estas maquetas de **P1**.
