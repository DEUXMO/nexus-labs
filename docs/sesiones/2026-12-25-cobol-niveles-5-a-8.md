# COBOL, niveles 5 a 8: casos, grupos, tablas y archivos (2026-12-25)

## Qué hay

- `COB-5`, «Elegir entre varios casos»: `EVALUATE`, tramos con `THRU`, niveles 88 y `SET … TO TRUE`. Termina en una comisión.
- `COB-6`, «Agrupar datos»: grupos, `FILLER`, copiar y comparar grupos, líneas con columnas, `OF` e `INITIALIZE`. Termina en una transferencia.
- `COB-7`, «Tablas»: `OCCURS`, `REDEFINES`, recorrer, sumar, buscar y tablas de fichas. Termina en un inventario.
- `COB-8`, «Archivos y proyecto final»: `SELECT`, `FD`, `OPEN`, `READ`, `WRITE` y `CLOSE`. Termina en el informe diario de un banco.
- Con esto COBOL tiene sus 8 niveles y 96 retos. La guía rápida suma dos filas y el editor colorea las palabras nuevas.

## Decisiones

- **Los datos viven en una memoria de letras**, como en COBOL de verdad: así copiar un grupo, `REDEFINES` y las casillas mal medidas se comportan igual que en el compilador.
- **Los archivos están en memoria.** Hay dos de ejemplo, `ventas.txt` y `movimientos.txt`, definidos en `comprobar.js`. Lo que escribe un programa se enseña detrás de su salida y no se guarda.
- El motor es más estricto que GnuCOBOL donde este sigue con datos rotos: una casilla que no existe, un número lleno de letras o espacios, un archivo sin abrir. La lista está en `cargar.cjs`.
- Los archivos son solo `LINE SEQUENTIAL`. No se enseñan los indexados, `SORT`, `SEARCH` ni `INDEXED BY`.

## Probado

- `make entornos`: los 96 retos aprueban con su solución y no con lo inicial, y los errores típicos se explican. 675 programas muestran lo mismo que GnuCOBOL 3.1.2 (29 son más estrictos a propósito).
- `comparar.cjs` también ejecuta cada solución en GnuCOBOL con los datos de cada caso: los 198 resultados que piden los retos son los que da el compilador.
- Aparte, programas al azar con ciclos, grupos y tablas: sin diferencias con GnuCOBOL.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- Ensamblador 2 a 6, y después C, Lua, Prolog, Forth, Fortran y TypeScript.
