# Sesión 2026-12-25 — Revisión de las 6 rutas antes de encenderlas

- **Rama:** `fix/revision-6-rutas` (desde `develop`). Web, Bases de datos, Git, Linux, Docker y Ciberseguridad.
- **Problema:** varios simuladores ignoraban en silencio lo que no conocían y muchas correcciones solo buscaban palabras: aprobaban código que no funciona y rechazaban respuestas correctas escritas de otra forma.
- **Qué cambia:**
  - SQL, NoSQL, Git y Linux: simuladores reescritos. Lo desconocido siempre da un error claro en español. La corrección compara el resultado con el de una solución de referencia (en SQL y NoSQL, también con otros datos) o mira el estado final.
  - Web 1–3: la página del alumno se abre en una caja aislada y se usa de verdad (se pulsan botones, se llaman funciones, se leen estilos calculados). Los errores de sintaxis ya se ven en la vista previa.
  - API: rutas exactas, 405 si el método no toca, solo valen los dos tokens de la práctica y repetir una llave de pago devuelve el pago original.
  - Ciberseguridad: el bloqueo de alcance revisa cada orden de la línea y todas las formas de escribir un destino. CVSS 3.1 corregido con alcance cambiado (`S:C`). Los códigos `T17…T27` ya no salen en los textos.
  - Docker: ya era fiel; solo se corrigen `tr` con rangos y `rm -rf /`.
  - Textos: ejemplos que regalaban la respuesta, títulos equivocados y palabras retiradas.
- **Cómo se comprobó:** comparación automática con las herramientas reales: SQLite, Git, bash y la librería `cvss` (2.592 vectores). No hay comparación con MongoDB ni con Docker real: no están disponibles en el entorno de trabajo.
- **Retos que cambian de enunciado o exigencia:** `GIT-6.3.1` (hay que dejar el archivo sin marcas de conflicto) y `GIT-7.4.1`. No cambia ningún id.
- **Límite conocido:** un bucle sin fin en `app.js` sigue bloqueando la pestaña al pulsar Actualizar, pero ya no se ejecuta solo al volver a abrir el reto.
- **Pendiente:** el dueño enciende las rutas en Render con `FLAGS`.
- **Cómo deshacerlo:** revertir el PR, o quitar de `FLAGS` el interruptor de la ruta. No hay migraciones.
