# Sesión 2026-12-25 — Revisión y correcciones de las etapas 13 y 14

- **Rama:** `docs/corregir-etapas-13-y-14` (desde `develop`). Solo maquetas y documentación. La une el dueño cuando apruebe el resultado.
- **Qué se corrigió:**
  - **Aula con varios archivos:** ya no trae la solución en el editor, la explicación ni la guía rápida. Añade el resultado «Todavía no», el botón «Siguiente reto» y plegar el explorador, como en la aplicación.
  - **Niveles:** nombres reales. «Archivos e importaciones» no existe; el ejemplo pasa al nivel 18 (Proyecto final). En el móvil, Inicio y Ruta muestran el mismo avance.
  - **Textos internos:** fuera «Propuesta 3» y «Simular apertura del enlace».
  - **Recuperar:** «Correo que escribiste», igual que la aplicación, para no revelar si hay cuenta.
  - **Elegir lenguaje:** ya no nombra «Mi cuenta» a quien no tiene cuenta.
  - **Panel:** vuelven el enlace «Fuentes» y la lista de interruptores.
  - Los 4 HTML corregidos usan las fuentes de la aplicación. Se rehicieron sus 22 capturas y hay 1 nueva.
- **Barra de avance (pedido del dueño):** el aula cambia los 12 puntos sueltos por una barra con las 4 partes del nivel (`pasos` del contenido) y 12 posiciones. Al superar un reto, el marcador se desliza a la siguiente. Respeta «reducir movimiento» y no usa `style=`, así que sirve con la CSP. En el código sustituye a `.retos-nodos` en `aula.html`.
- **Para Gemini:** falta diseñar las 4 pantallas de acceso en móvil (`390 px`), el estado de una fuente oficial que no responde y «Crear cuenta». «Prueba sin cuenta» llegó en el PR #83; falta revisarla y pasarla a la barra de avance nueva.
- **Para quien programe:** empezar por Entrar y Recuperar. El archivo de JavaScript se llama `main.js` en la aplicación, aunque las maquetas digan `app.js`.
- **Probado:** cada estado en Chrome sin errores; las 8 maquetas en claro y oscuro sin contraste bajo, y sin desborde a 1440, 1366 y 1024 px; enlaces del índice.
- **Cómo deshacerlo:** revertir el PR.
