# Prolog, niveles 2 a 8: recursión, listas, búsquedas, acertijos y un caso de detectives (2026-12-26)

## Qué hay

- `PRO-2` a `PRO-8`, 84 retos nuevos. Con esto Prolog tiene 8 niveles y 96 retos: reglas que se encadenan y se llaman a sí mismas, listas, convertir y filtrar, juntar todas las respuestas, decidir y mostrar, acertijos, y hechos que cambian. Termina con el caso del museo.
- El motor suma, entre otras: `length` en los dos sentidos, `msort`, `sort`, `select`, `permutation`, `nth1`, `maplist`, `include`, `aggregate_all`, `format`, `once`, y `assertz`, `retract` y `dynamic`.
- La guía rápida suma diecisiete filas, el editor colorea más palabras y el teclado del celular tiene `[ ] | ; - = \+` en Prolog.

## Decisiones

- El motor sigue siendo propio y sin red. Se probó contra SWI-Prolog en cada paso.
- Los hechos que cambian se anuncian con `:- dynamic`, igual que en un archivo de SWI-Prolog. Si falta, el aviso dice qué línea escribir.
- **Aviso de variable suelta:** si un reto no aprueba y hay una variable que sale una sola vez en una regla, el mensaje la señala. SWI-Prolog también lo avisa, y suele ser una errata.
- Un error dentro de una regla de la biblioteca se cuenta en la línea del alumno que la usó.
- No entran `setof`, `bagof`, `read` ni las cadenas de texto como dato: el aviso dice que el editor no las usa.

## Probado

- `make entornos`: los 96 retos aprueban con su solución y no con lo inicial, y 595 errores típicos se explican.
- `comparar.cjs`: 913 programas del curso contestan lo mismo que SWI-Prolog 9.0.4. En cuatro el editor es más estricto a propósito, y la lista está en `cargar.cjs`.
- Aparte, 154 casos de comprobación y 880 programas al azar contra SWI-Prolog. Solo cambian los datos que se contienen a sí mismos, que aquí se detienen con un aviso.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- Los demás niveles de Forth, Fortran y TypeScript.
