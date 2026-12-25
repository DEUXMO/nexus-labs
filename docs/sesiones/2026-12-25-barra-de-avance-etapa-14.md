# Sesión 2026-12-25 — Barra de avance deslizante y ajustes de Etapa 14

- **Rama:** `docs/barra-de-avance-etapa-14` (desde `develop` en `ac4abd9`, ya con el PR #95). Solo maquetas y documentación en `docs/diseno/` y `docs/sesiones/`; no cambia código Go, plantillas, `AGENTS.md` ni `CLAUDE.md`.
- **Encargo atendido:** [2026-12-25-revision-prueba-sin-cuenta.md](2026-12-25-revision-prueba-sin-cuenta.md) (PR #87), ampliado por coherencia a `6-crear-cuenta.html`.

## Qué cambió

### 1. Barra de avance deslizante (copiada de `1-aula-multiarchivo.html`)
- **`5-prueba.html`:** barra completa con los 4 nombres reales de `internal/contenido/programacion/LOG-1.json` («Mostrar mensajes y guardar datos», «Hacer cuentas», «Tipos de datos», «Tu primera decisión») y `avanzar()`: vacío/escribiendo/error en `2`, aprobado en `3` y nivel completo en `12`.
- **`3-entrar.html`:** barra compacta `.avance-mini` sin nombres ni enlaces, con `data-avance="3"`.
- **`6-crear-cuenta.html`:** barra compacta `.avance-mini` sin nombres ni enlaces en ambas tarjetas (`data-avance="3"` y `data-avance="12"`).
- **`1-portada.html`:** línea corta de 3 posiciones (`#ma-avance`) en la mini-aula; arranca en la primera posición, al pulsar «Probar aquí» se desliza a la segunda (`data-avance="1"`) y al cambiar de lenguaje vuelve a la primera.

### 2. Seis correcciones en `5-prueba.html` (y `@font-face` en los cuatro archivos)
1. **Nivel 1 completo** muestra ahora el reto 12 real (`LOG-1.4.3`, «Calificaciones del colegio») con su explicación, ejemplo, tarea, pista y solución `if/elif/else` con `nota = 85`, además de `Aprobado` en Terminal y `nota | número | 85` en Variables.
2. **Explorador y riela interactivos:** `<button id="btn-plegar-exp">‹</button>` y los 3 botones de `.riela` (`#btn-riela-exp`, `#btn-riela-buscar`, `#btn-riela-run`) son reales y funcionales.
3. **Pestaña `Variables` en `Escribiendo`:** muestra `Pulsa «Ejecutar» para ver aquí el valor de cada variable.` mientras no se haya ejecutado.
4. **Texto al aprobar:** `✓ ¡Reto superado! +10 XP` (y `✓ ¡Reto superado!` en la mini-aula de portada).
5. **Contraste del icono `py` en claro:** color `#9a3412` (contraste medido `6,02:1`, por encima del mínimo `4,5:1`).
6. **Tipografía local:** añadidos los dos `@font-face` de `1-aula-multiarchivo.html` (`Plus Jakarta Sans` y `JetBrains Mono`) a `1-portada.html`, `3-entrar.html`, `5-prueba.html` y `6-crear-cuenta.html`.

### 3. Capturas e índice
- Regenerados los **30 PNG** de `1-portada.html` (6), `3-entrar.html` (6), `5-prueba.html` (10) y `6-crear-cuenta.html` (8) en `docs/diseno/14-flujo-acceso-desde-portada/` conservando exactamente los mismos nombres.
- Conteos intactos: Etapa 14 = `43 PNG` / `6 HTML`; etapas 1 a 14 = **`133 PNG` / `55 HTML`**.
- Actualizado `docs/diseno/README.md` (quitando el aviso de bloqueo en la tabla de relevo).

## Comprobado
- Fuentes locales cargadas vía `file://` en Chrome (`Plus Jakarta Sans` en los 4 archivos; `JetBrains Mono` en `1-portada` y `5-prueba`).
- `0 px` de desborde horizontal en los 4 archivos a `1440`, `1366` y `1024 px`.
- `0` errores de consola y `0` `pageerror`.
- Contraste `.ico-py` en claro: `6,02:1`.
- Plegar explorador (`#btn-plegar-exp` y `#btn-riela-exp`), mensaje exacto de `Variables` en `Escribiendo`, `¡Reto superado! +10 XP` en `Aprobado`, reto 12 «Calificaciones del colegio» en `Nivel 1 completo` y deslizamiento de `#ma-avance` en portada verificados por script.
- Inspección visual de las capturas regeneradas (detectados y corregidos dos detalles: espera de transición al cambiar de tema en `8-entrar-oscuro-error.png` y aire extra entre los nombres de parte en `5-prueba.html`).
- Verificación de integridad de `docs/diseno/` (`133 PNG`, `55 HTML`, `0` enlaces rotos, `0` huérfanos en etapas 13 y 14), `.github/credenciales/revisar.sh` y `make fmt && go test -count=1 ./...`.

## Pendiente y cómo deshacerlo
- **Sin probar:** versión móvil (`390 px`, sigue pendiente de diseño) y pruebas de pantalla Go (`Pantallas`, porque no cambia código de la aplicación).
- **Cómo deshacerlo:** revertir este PR.
