# Forth, niveles 2 a 8: ciclos, memoria, textos, palabras que crean palabras y una nave (2026-12-26)

## Qué hay

- `FOR-2` a `FOR-8`, 84 retos nuevos. Con esto Forth tiene 8 niveles y 96 retos: repetir, guardar, listas, textos, más control, palabras que crean palabras, y un proyecto final en el que se programa el aterrizaje de una nave.
- El motor suma los ciclos (`do`, `?do`, `+loop`, `begin`), `case`, `exit`, `recurse`, la segunda pila (`>r`, `r>`, `r@`), la memoria (`variable`, `constant`, `value`, `create`, `,`, `allot`, `@`, `!`, `c@`), los textos (`s"`, `type`, `emit`, `.r`), `does>`, `'`, `execute` y `*/`.
- La guía rápida suma veinte filas, el editor colorea más palabras y el teclado del celular tiene `@ ! , ' * = [ ]` en Forth.

## Decisiones

- El motor sigue siendo propio y sin red. Se probó contra gforth en cada paso.
- **Salirse de una lista se avisa.** gforth da lo que haya en ese sitio de la memoria. Aquí el programa se detiene y el mensaje dice de qué lista se salió.
- La columna de la pila escribe el nombre de la variable o de la lista en vez de su dirección, porque el número no le dice nada al alumno.
- El comprobador puede escribir una línea detrás del programa del alumno (`prueba`) y mirar la pila y lo mostrado. Así sirve cualquier forma de resolver el reto.
- `exacta` compara también los espacios. Solo se usa donde el reto va de alinear.
- Los textos de los retos van sin tildes, porque en Forth una letra con tilde ocupa dos bytes.

## Probado

- `make entornos`: los 96 retos aprueban con su solución y no con lo inicial, y 612 errores típicos se explican.
- `comparar.cjs`: 1137 programas del curso contestan lo mismo que gforth 0.7.3. En 32 el editor es más estricto a propósito, y la lista está en `cargar.cjs`.
- Aparte, 1500 programas al azar contra gforth, sin diferencias.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- Los demás niveles de Fortran y TypeScript.
