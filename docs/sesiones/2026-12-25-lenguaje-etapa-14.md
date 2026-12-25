# Sesión 2026-12-25 — Elegir lenguaje con el diseño de la etapa 14

- **Rama:** `feat/lenguaje-etapa-14` (desde `develop`). Maqueta: `docs/diseno/14-flujo-acceso-desde-portada/fuente/2-lenguaje.html`.
- **Qué cambia:** cada lenguaje enseña el mismo programa de dos líneas y para qué se usa. Primero se marca y después se empieza con un solo botón, que dice el lenguaje elegido.
- **Cómo:** opciones de formulario nativas (`radio`) y CSS, sin JavaScript nuevo. Los textos y el ejemplo están en `internal/web/lenguaje.go`.
- **Diferencias con la maqueta, a propósito:**
  - El archivo es `main.js`, como en el aula, y no `app.js`.
  - Con cuenta se conserva «en Mi cuenta», que es donde se cambia, y no sale «¿Ya tienes cuenta?».
  - Quien vuelve a cambiar encuentra marcado el lenguaje que ya tenía.
  - No está el modo «Registro directo» de la maqueta: hoy, sin prueba, primero se crea la cuenta y luego se elige.
- **Probado:** Chromium en claro y oscuro, a 1440, 390 y 320 px, con teclado, sin cuenta y con cuenta: sin desborde y sin fallos de axe.
- **Sin probar en local:** pruebas de Go de `internal/web` y `make ui` completo; los ejecuta la CI.
- **Cómo deshacerlo:** revertir el PR. No cambia la base de datos.
