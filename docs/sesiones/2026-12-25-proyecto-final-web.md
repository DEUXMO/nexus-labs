# Sesión 2026-12-25 — Proyecto final de Web

- **Rama:** `feat/proyecto-final-web` (desde `develop`). Sigue la propuesta aprobada de un proyecto final por módulo; el dueño eligió «Seguir con Web».
- **Problema:** Web terminaba con `WEB-8` (colas y webhooks en el Cliente de API). Ningún reto juntaba la página y el servidor en una aplicación.
- **Qué cambia:**
  - `WEB-10` «Proyecto final: la tienda completa» (Parte 3, 12 retos en 4 pasos): la página (HTML semántico, etiquetas y `aria-live`, Flexbox y Grid), el servidor (`responder` con GET 200, 404, validación 400 y creación 201 con id), la página que pide el catálogo (texto seguro, `res.ok`, `try/catch`) y todo junto (botón que crea productos, errores del servidor en `#aviso`).
  - El mensaje final de `WEB-8.4.1` invita al proyecto.
- **Taller Web:** el reto puede traer `servidor.js`. La corrección lo carga antes de `app.js` y cambia `fetch` para que llegue a su `responder`, en la misma caja aislada; `N.forzar` simula un 500 o una conexión perdida. La vista previa hace lo mismo. Los demás retos no cambian.
- **Pruebas:** 12 soluciones, 12 formas correctas más y 40 trampas en `soluciones.json`. `probar.cjs` (28 validadores), `smoke.mjs` (corrige `WEB-10` en el navegador; 3 Partes y 10 niveles), `contenido_test.go` y `ruta_test.go`.
- **Probado:** `make check` en verde. Con jsdom, cada reto de `WEB-10` aprueba con su solución y sus otras formas y no aprueba con lo inicial ni con sus trampas (76 casos); `WEB-2`, `WEB-3` y `WEB-9` siguen igual.
- **Sin probar:** `make ui` (no había navegador en el entorno de trabajo); lo corre la integración continua.
- **Cómo deshacerlo:** revertir el PR. No hay migraciones ni interruptores nuevos.
