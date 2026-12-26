# TypeScript, niveles 2 a 8: decisiones, textos, listas, tipos, funciones, clases y una tienda (2026-12-26)

## Qué hay

- `TS-2` a `TS-8`, 84 retos nuevos. Con esto TypeScript tiene 8 niveles y 96 retos, y los ocho lenguajes con niveles propios quedan completos. El último nivel es un proyecto: una tienda con catálogo, carrito, descuentos y recibo.
- El compilador es el mismo, el oficial. Lo nuevo son sus avisos en español: más de setenta nuevos (clases, `this`, `super`, `unknown`, tipos con hueco, uniones, `case` imposibles…).
- La guía rápida suma veintidós filas, el editor colorea más palabras y el teclado del celular tiene `[ ] . => ? |` en TypeScript.

## Decisiones

- **Los avisos dicen qué hacer, no solo qué pasa.** «A `repetir` hay que darle la función, no lo que devuelve. Escribe `aplaudir` sin los paréntesis.» Cuando un dato está en unas opciones de una unión y en otras no, el aviso lo cuenta así.
- Si al programa le falta la función o la clase que pide la tarea, el mensaje es solo ese, sin enseñar la llamada de prueba.
- Varios retos trampa son de los que TypeScript **no** ve (`=` por `===`, `sort()` con números, el 0 en un `if`, un método que pierde su `this`), y lo dicen.
- `comparar.cjs` compila con el paquete de npm en varios hilos: 948 programas en medio minuto.

## Probado

- `make entornos`: los 96 retos aprueban con su solución y no con lo inicial, y sus errores típicos se explican.
- `comparar.cjs`: 948 programas contestan lo mismo que TypeScript 6.0.3 de npm: el mismo aviso en la misma línea, o la misma salida.
- Aparte, 2600 soluciones estropeadas al azar: solo 4 reciben un aviso sin explicación propia.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.
