# Fortran, niveles 2 a 8: decisiones, textos, listas, funciones, tablas, módulos y el calor (2026-12-26)

## Qué hay

- `FTN-2` a `FTN-8`, 84 retos nuevos. Con esto Fortran tiene 8 niveles y 96 retos. El último es un proyecto: simular cómo viaja el calor por una barra y por una placa, y dibujar el resultado.
- El motor suma `select case`, tramos y tablas de dos dimensiones, `where`, listas con ciclo dentro, funciones y subrutinas con `intent`, `recursive` y `result`, tipos propios, memoria con `allocate`, módulos con `use`, textos por tramos, formatos con repetición y unas treinta funciones más (`count`, `maxloc`, `matmul`, `reshape`, `cshift`, `merge`…).
- La guía rápida suma veintisiete filas, el editor colorea más palabras y el teclado del celular tiene `% : & -` en Fortran.

## Decisiones

- El motor sigue siendo propio y sin red. Se probó contra gfortran en cada paso.
- **Lo que gfortran deja pasar, aquí se avisa:** usar una variable sin valor, salirse de una lista o de una tabla, y usar memoria que no se pidió. Es donde más se pierde quien empieza.
- Una variable con valor en su declaración, dentro de una función, recuerda lo que tenía, como en el Fortran de verdad. Un reto trata justo de eso.
- El comprobador puede ejecutar unas líneas en lugar del programa principal del alumno (`prueba`). Así prueba sus funciones con otros datos, y sirve cualquier forma de escribirlas.
- `exacta` compara también los espacios. Solo se usa donde el reto va de columnas.

## Probado

- `make entornos`: los 96 retos aprueban con su solución y no con lo inicial, y 631 errores típicos se explican.
- `comparar.cjs`: 1033 programas del curso muestran lo mismo que gfortran 13.3. En 26 el editor es más estricto a propósito, y la lista está en `cargar.cjs`.
- Aparte, 1200 programas al azar, con unas 14 000 líneas mostradas, sin diferencias. Y 1700 soluciones estropeadas al azar: ninguna que gfortran rechace la acepta el editor.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- Los demás niveles de TypeScript.
