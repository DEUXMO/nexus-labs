# Sesión 2026-12-11 — Recordatorio de «Comprobar» y «Mi inicio» en móvil

## Qué pasó

El dueño probó el aula en el móvil y creyó que los XP no se guardaban. Su captura mostró que pulsaba
«Ejecutar» (solo muestra la salida) y no «Comprobar» (revisa la tarea y da los XP). Además usaba la vista de
ordenador en el móvil porque en móvil la cabecera ocultaba su nombre, que era el único enlace a su inicio.

## Qué se hizo

- **Recordatorio tras «Ejecutar»:** si el programa funcionó y el reto aún no está superado, debajo de la
  salida aparece «¿Ya cumple la tarea? Pulsa «Comprobar» para ganar tus XP.» Se oculta al comprobar, al
  limpiar el resultado y si el reto ya estaba hecho (`aula.html`, `aula.js`, `aula.css`).
- **«Mi inicio» en móvil:** el enlace de la cabecera muestra el nombre en escritorio y «Mi inicio» en móvil
  (`layout.html`, `app.css`). Para que quepa: textos sin partir, logo solo con su símbolo por debajo de 480 px
  y márgenes más estrechos por debajo de 350 px. Medido de 320 a 761 px: nada se sale de la pantalla.
- **Idioma:** la regla de responder siempre en español queda más fuerte en `AGENTS.md`, a pedido del dueño.

## Probado

- `make check`; `TestEnlaceMiInicioYAvisoComprobar`.
- Prueba de pantalla en Chromium, Firefox y WebKit con dos comprobaciones nuevas (recordatorio tras
  «Ejecutar» sin sumar XP; la cabecera dice «Mi inicio» en móvil y el nombre en escritorio).
