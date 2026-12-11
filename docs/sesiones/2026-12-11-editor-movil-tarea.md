# Sesión 2026-12-11 — Más sitio para el editor en el teléfono

## Qué se pidió

Al revisar el aula publicada, en el teléfono la pestaña «Código» dedicaba casi media pantalla al título y a la
tarea, y la terminal no se veía sin bajar. El dueño vio una maqueta con dos opciones y eligió la **B: tarea plegable**.

## Qué se hizo

- En el teléfono, pestaña «Código»:
  - el título del reto se queda en la pestaña «Reto»;
  - la tarea es una barra «3 Tu tarea» con el comienzo del texto y una flecha;
  - al tocar la barra se abre la tarea completa, con «Ver una pista» y «Código inicial».
- El editor, la fila de símbolos, la terminal y la barra de estado se ven a la vez sin bajar.
- En escritorio no cambia nada.
- Nueva función `contenido.HTMLEnLinea` (texto con formato en una sola línea, escapado) para el resumen de la barra.
- «Código inicial» funciona desde los dos botones (`data-reiniciar`).

## Probado

- `make check`.
- Prueba de pantalla en Chromium, Firefox y WebKit: la tarea va plegada en «Código», la terminal se ve sin bajar
  y al tocar «Tu tarea» se abre completa.
- Capturas revisadas en tema oscuro y claro; «Código inicial» desde la barra restaura el código.

## Sin probar

- En producción, hasta unir y publicar.
