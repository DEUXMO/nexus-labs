# Lua, niveles 2 a 8: ciclos, funciones, textos, tablas, objetos y un juego (2026-12-26)

## Qué hay

- `LUA-2` a `LUA-8`, 84 retos nuevos. Con esto Lua tiene 8 niveles y 96 retos: repetir, funciones, textos y patrones, listas, tablas con nombres, objetos con metatablas y un proyecto. Termina con una aventura de texto con mapa, objetos y final.
- La guía rápida suma diecisiete filas, el editor colorea más palabras y el teclado del celular tiene los símbolos `{ } [ ] : #` en Lua.

## Decisiones

- El motor sigue siendo el Lua 5.4 de verdad (Wasmoon). Lo nuevo es **poder preguntar por lo que vale algo al terminar** (`prueba`, `da` y `dan` en la comprobación): se añade al final del programa y se compara el resultado, sean números, textos o tablas.
- Los avisos de Lua se explican en español también para tablas, métodos, patrones y ciclos. Lo que el alumno escribe con `error(…)` se muestra como su propio aviso.
- No hay corrutinas ni números al azar en los retos: las primeras se saltan el tope de pasos de la caja y los segundos no se pueden comprobar.

## Probado

- `make entornos`: los 96 retos aprueban con su solución y no con lo inicial, y 540 errores típicos se explican.
- `comparar.cjs`: 855 programas del curso muestran lo mismo que Lua 5.4.6 de la terminal. Queda fuera uno, porque recorre una tabla sin orden y cambia cada vez.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- Los demás niveles de Prolog, Forth, Fortran y TypeScript.
