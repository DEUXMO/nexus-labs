# 2026-12-27 · Prototipo: la consola SQL con PostgreSQL real en el navegador

Prototipo pedido por el dueño: que la práctica de SQL use PostgreSQL de verdad, con los recursos del teléfono del alumno y no del servidor. Queda **apagado** detrás del interruptor `entorno-sql-pg`.

- **Qué había:** la consola SQL ya corría entera en el navegador, con un simulador escrito a mano (`entornos/sql/sql-sim.js`, unos 60 KB). No toca Neon ni el servidor.
- **Qué añade:** `entornos/sql-pg/`, con PGlite 0.6.4 (PostgreSQL 17 en WebAssembly, licencia Apache 2.0 / PostgreSQL) servido desde nuestro propio servidor. Mismos 32 retos, mismas tablas y filas, misma corrección por consulta de referencia (`comprobar.js` ahora exporta sus retos).
- **Cómo se enciende:** con `entorno-sql-pg` encendido, los retos SQL abren `sql-pg` en vez de `sql`. Lo guardado por el alumno y la guía no cambian.
- **Peso:** unos 5,9 MB comprimidos la primera vez (frente a unos 30 KB del simulador). `.data` se añade a los archivos que el servidor comprime.
- **Arranque:** 1,2 a 1,5 s en un servidor de 4 núcleos; en un Android de gama baja se estima de 6 a 10 s más la descarga. Usa al menos 128 MB de memoria.
- **Lo que pierde frente al simulador:** varias bases (`CREATE DATABASE`, `USE`, `\c`), el modo MySQL y la comparación «antes y después del índice» del plan. Los mensajes de error llegan en inglés: los más comunes se explican en español.

**Probado:** `make check` y `node tests/entornos/sql-pg/probar.mjs` (32 soluciones aprueban, 32 iniciales y 32 trampas se rechazan). **Sin probar:** en un navegador real y en un teléfono (este entorno no tenía navegador).

**Cómo deshacerlo:** dejar el interruptor apagado o revertir el PR.
