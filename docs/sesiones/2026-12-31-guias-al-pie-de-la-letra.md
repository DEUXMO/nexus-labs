# 2026-12-31 · Retos que fallaban siguiendo la guía al pie de la letra

El dueño siguió las guías tal cual y algunos retos no aprobaban. Se repasaron los 1448 retos, uno por uno, con los mismos comprobadores del navegador.

## Qué fallaba y por qué

- **Python y archivos de Docker (teclas nuevas del editor):** Enter conservaba la sangría, y quien copiaba el ejemplo escribía además sus espacios. Quedaba el doble, o una línea de más dentro del bloque. Al teclear las soluciones como se ven: 180 retos de Programación (casi todos Python) y 24 de Docker (compose.yml, app.py) no aprobaban. Arreglo en `static/js/editor-teclas.js`: la sangría de Enter es una sugerencia que se reemplaza en cuanto el estudiante sangra a mano; en Python, `else`/`elif`/`except`/`finally` vuelven a su bloque y tras `return`/`break`/`continue`/`pass`/`raise` se baja un nivel; Retroceso quita un nivel entero. Con el arreglo: 0 fallos copiando con espacios o con Tab.
- **Ciberseguridad, último reto de SEG-1 a SEG-16:** la pista decía solo `cat flag.txt` (o «tras completar los pasos previos»), pero cada reto abre una terminal nueva y el comprobador pide el recorrido completo. La pista ahora lista las órdenes en orden.
- **SQL y NoSQL (12 retos):** el editor trae una consulta equivocada y la pista decía «Escribe …». Escribirla debajo deja correr la equivocada primero. La pista ahora dice que se borre la del editor.
- **LIN-15.4.1:** la pista omitía `journalctl -u nexus`, que el comprobador exige. **GIT-10.3.2:** la pista no decía que hay que empezar por `git merge main`.

## Qué no se pudo probar

- Los 28 retos de Web (WEB-1…3, 9, 10): su comprobación abre la página en una caja del navegador y aquí no hay navegador. Quedan para `make ui` en la CI.
- Las teclas en un teléfono de verdad (Android): probado con un DOM simulado y con la prueba de pantalla.
- Redis y Neo4j dan pistas, no órdenes exactas: se probó la respuesta que sale de la tarea.

## Prueba como estudiante (navegador real)

- `tests/ui/smoke.mjs` teclea, tecla a tecla, la respuesta de la guía en el aula de verdad (escritorio y teléfono con toque) para una muestra de los retos que fallaban: 17 de Python (uno por nivel), SEG-20.3.2, SEG-2/7/16 x.4.1, LIN-15.4.1, GIT-10.3.2, SQL-4.2.1, SQL-8.3.1 y NOSQL-3.2.1. Corre en la CI en Chrome, Firefox y WebKit.
- La primera vuelta de la CI encontró un fallo del propio arreglo: tras sangrar a mano, el modo «sin sangría automática» seguía puesto aunque el código se reemplazara entero. Ahora vuelve la sangría automática con el editor vacío, al reemplazar todo el texto o con un cambio que no llega del teclado.
