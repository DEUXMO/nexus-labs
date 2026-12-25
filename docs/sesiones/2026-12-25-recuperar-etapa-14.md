# Sesión 2026-12-25 — Recuperar contraseña con el diseño de la etapa 14

- **Rama:** `feat/recuperar-etapa-14` (desde `develop`). Maqueta: `docs/diseno/14-flujo-acceso-desde-portada/fuente/4-recuperar.html`. Sigue detrás del interruptor `recuperar-clave`.
- **Qué cambia:** las 3 partes con su barra, una sola tarjeta por pantalla, «Volver a Entrar» arriba, contraseña repetida y lista que marca lo que ya se cumple.
- **Servidor:** `/nueva-clave` ahora exige `clave-repetida` igual a `clave`. Si no coincide, no cambia nada y el enlace sigue sirviendo. Sin JavaScript funciona igual.
- **Diferencias con la maqueta, a propósito:**
  - «Este enlace ya no sirve» en vez de «ya venció»: también sale si ya se usó o se pidió otro después.
  - Se conserva «Escribir otro correo», útil si alguien se equivocó al escribirlo.
  - «Llega en un momento» en vez de «en menos de un minuto», que no se puede prometer.
  - Funciona en móvil, que la maqueta no incluía.
- **Probado:** 7 estados en Chromium, en claro y oscuro, a 1440 y 390 px: sin desborde y sin fallos de axe.
- **Sin probar en local:** las pruebas de Go de `internal/web` (Windows bloqueó el programa de pruebas) ni las demás pantallas de `make ui`; las ejecuta la CI. El recorrido de Recuperar de `smoke.mjs` sí pasó en local (32 comprobaciones).
- **Cómo deshacerlo:** revertir el PR. No cambia la base de datos.
- **Para el siguiente:** al unir este PR y el #87, marcar Recuperar como programada en la tabla de `docs/diseno/README.md`.
