# Sesión 2026-12-25 — Revisión de «Prueba sin cuenta» y encargo para Gemini

- **Rama:** `docs/revisar-prueba-sin-cuenta` (desde `develop`). Solo documentación: las maquetas las corrige Gemini, para no tocar los dos los mismos archivos.
- **Veredicto:** la maqueta del PR #83 está bien encaminada (editor vacío, ejemplo tapado al escribir, un solo botón principal, error que explica qué falta). Hay que corregir lo siguiente antes de programarla.

## Encargo para Gemini

Rama nueva desde `develop`, por ejemplo `docs/barra-de-avance-etapa-14`, y PR hacia `develop`.

### 1. Cambiar los puntos por la barra de avance (pedido del dueño)

La barra ya está hecha en `docs/diseno/13-pendientes-etapa-12/fuente/1-aula-multiarchivo.html`: CSS `.avance` y `.av-*`, el `<nav id="avance">` y la función `avanzar()`. Copiarla, no rehacerla. `data-avance` es el número de retos superados, de 0 a 12.

| Archivo en `14-flujo-acceso-desde-portada/fuente/` | Hoy | Debe quedar |
|---|---|---|
| `5-prueba.html` | `.grupos-puntos` y `renderPuntos()` | Barra completa. Partes del nivel 1: «Mostrar mensajes y guardar datos», «Hacer cuentas», «Tipos de datos», «Tu primera decisión». Vacío, Escribiendo y Error: 2. Aprobado: 3, y el marcador se desliza. Nivel completo: 12 |
| `3-entrar.html` | `.grupos-puntos` en la tarjeta «Lo que hiciste en modo prueba» | La misma barra en pequeño, sin nombres y sin enlaces, con avance 3 |
| `1-portada.html` | `.ma-puntos` (3 puntos) en la mini-aula | Línea corta con 3 posiciones y el marcador en la primera; al pulsar «Probar aquí», se desliza a la segunda |

### 2. Otras correcciones en `5-prueba.html`

1. **Nivel 1 completo** muestra todavía el reto 3. Debe mostrar el último, «Calificaciones del colegio» (`LOG-1`, reto 12), con su explicación, su tarea y su código.
2. **Plegar el explorador** (`‹`) y los iconos de la izquierda son un dibujo. Deben ser botones que funcionen, como en `1-aula-multiarchivo.html`.
3. **Pestaña Variables en «Escribiendo»** muestra valores sin haber ejecutado nada. Debe decir «Pulsa «Ejecutar» para ver aquí el valor de cada variable.»
4. **Texto al aprobar:** «¡Reto superado! +10 XP», como en la aplicación.
5. **Icono `py` en claro:** contraste 3,49; el mínimo es 4,5. Usar `#9a3412`.
6. **Letra:** añadir los dos `@font-face` de `1-aula-multiarchivo.html` a los tres archivos, para que las capturas usen la letra de la aplicación.

### 3. Al terminar

Rehacer todas las capturas de los tres archivos con los mismos nombres, actualizar `docs/diseno/README.md` y dejar nota en `docs/sesiones/`. Sigue pendiente la versión móvil (`390 px`) y «Crear cuenta».

## Para quien programe

- La dirección real de la prueba es `/aula/programacion`; `/prueba` no existe en la aplicación.
- La maqueta usa la variable `ruta`, pero el reto real (`LOG-1.1.3`) todavía usa `curso` en Python y JavaScript. Hay que cambiar el contenido a la vez que la pantalla.

## Comprobado

- `5-prueba.html` en Chrome: sin desborde a 1440, 1366 y 1024 px; contraste correcto en claro y oscuro salvo el icono `py`. A 390 px se sale 266 px.
- Retos, partes y textos comparados con `internal/contenido/programacion/LOG-1.json`.
- **Cómo deshacerlo:** revertir el PR.
