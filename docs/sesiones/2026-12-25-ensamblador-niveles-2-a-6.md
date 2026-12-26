# Ensamblador, niveles 2 a 6: bits, ciclos, memoria, funciones y pantalla (2026-12-25)

## Qué hay

- `ASM-2`, «Trabajar con los bits»: mover, encender y apagar bits, números con signo y datos empaquetados. Termina leyendo la fecha de una memoria USB.
- `ASM-3`, «Decidir y repetir»: etiquetas, saltos y ciclos. Termina con el algoritmo de Euclides.
- `ASM-4`, «La memoria»: `.data`, `lw`, `sw`, listas y textos. Termina pasando una frase a mayúsculas.
- `ASM-5`, «Funciones y pila»: `call`, `ret`, `ra`, `sp` y los registros `s`. Termina con una función que se llama a sí misma.
- `ASM-6`, «Hablar con el sistema»: `ecall`, `mul`, `div`, `rem` y pasar números a texto. Termina con el recibo de una tienda.
- Con esto ensamblador tiene 6 niveles y 72 retos. La guía rápida suma ocho filas, el editor colorea las órdenes nuevas y el teclado del celular tiene cuatro símbolos más.

## Decisiones

- **El motor ensambla en dos vueltas y ejecuta los números**, con la extensión M, memoria de datos y pila. Usa las mismas direcciones que se le piden al enlazador de GNU, así que hasta los saltos y `la` dan el mismo lenguaje máquina.
- **Las funciones se prueban solas** (`llama` en la comprobación): se llaman como si lo hiciera otro programa, y tienen que volver, devolver la pila y respetar los registros `s`.
- El editor avisa donde el procesador de verdad seguiría con cualquier valor: salirse de los datos, direcciones que no se dividen entre 4, ciclos sin final. Los ejemplos y las soluciones no dan ningún aviso.
- Llamadas al sistema: solo 64 (escribir) y 93 (terminar), con los números de Linux.

## Probado

- `make entornos`: los 72 retos aprueban con su solución y no con lo inicial, y los errores típicos se explican.
- `comparar.cjs`: 1345 programas del curso dan el mismo lenguaje máquina, los mismos registros, la misma memoria y el mismo texto que GNU as y qemu; en 220 a medio hacer o con errores el editor da un aviso antes.
- Aparte, 1300 programas al azar con ciclos, saltos, memoria, funciones y divisiones: sin diferencias.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- Los demás niveles de C, Lua, Prolog, Forth, Fortran y TypeScript.
