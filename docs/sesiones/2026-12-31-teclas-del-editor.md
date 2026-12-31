# 2026-12-31 · Los editores se manejan como uno de verdad

Decisión del dueño, para todos los editores de código:

- **En un computador:** Tab, Enter y F5 funcionan como en las aplicaciones reales y no hay barra de teclas. El estudiante lo escribe todo.
- **En el teléfono:** la barra de debajo se queda, porque ese teclado no trae Tab ni F5. Ahora empieza por esas dos.

Qué cambió:

- **Una sola pieza:** `static/js/editor-teclas.js`, usada por Programación (diez lenguajes), Web, API, SQL, PostgreSQL real, NoSQL, Redis, Neo4j y los archivos de Docker. Antes solo Programación sangraba con Tab; en los demás, Tab saltaba a otro botón y F5 recargaba la página.
- **La barra depende de la pantalla táctil, no solo del ancho:** en un computador con la ventana estrecha tampoco sale.
- **Escape y después Tab** saca el foco del editor. Es obligatorio para quien solo usa el teclado.
- **F5 en Web, en el teléfono,** lleva a la vista previa, que allí es otra pantalla.
- **Docker:** un archivo no se ejecuta solo, así que F5 no hace nada, pero tampoco recarga.
- **API y archivos de Docker** nunca tuvieron barra y siguen sin ella.
- **Terminales sin cambios** (Git, Linux, Seguridad, Docker y Linux real): no son editores.

## Corrección: el foco perdido tras Enter

La CI de Firefox falló dos veces con sangría doble tras el primer Enter (LOG-3.3.2, LOG-10.3.1, LOG-16.3.1). Si el editor perdía el foco justo después de Enter, olvidaba que la sangría la había puesto él, y al teclear la de la guía se sumaban las dos. Se reprodujo quitando y devolviendo el foco: fallaban 15 de 15. Le pasaría a cualquiera que cambie de aplicación tras un Enter. Ahora perder el foco no la olvida (15 de 15 bien en Firefox, y también en Chrome y WebKit), y `smoke.mjs` quita y devuelve el foco en esa prueba. No se sabe qué hizo perder el foco en la CI: aquí no ocurrió solo en 27 intentos.
