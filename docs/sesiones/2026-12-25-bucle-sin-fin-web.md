# Sesión 2026-12-25 — Bucles sin fin en la ruta Web

- **Rama:** `fix/bucle-sin-fin-web` (desde `develop`). Pedido del dueño: «Primero el fallo de Web».
- **Problema:** un bucle que no termina en `app.js` bloqueaba la pestaña al pulsar «Actualizar» o «Comprobar».
- **Qué hace:** `web/bucles.js` vigila cada `while`, `do…while`, `for` y `for…of` antes de ejecutar el código. Si ocupan la página más de 0,7 segundos seguidos, se cortan y el alumno lee qué revisar. Un reto con un bucle sin fin nunca aprueba, aunque el código se trague el error.
- **Decisión:** se añade la vigilancia dentro del código porque la página del alumno comparte hilo con el aula y nada de fuera puede pararla.
- **Comprobado:** 3.800 archivos JavaScript reales siguen siendo válidos después de la vigilancia.
- **También corrige:** en Firefox la corrección de `WEB-1` a veces miraba la página antes de aplicarse los estilos y rechazaba respuestas correctas. Ahora espera a que estén.
- **Límite conocido:** no corta una expresión regular desbocada ni una operación única enorme (por ejemplo, crear un texto de cientos de millones de letras).
- **Cómo deshacerlo:** revertir el PR. No hay migraciones.
