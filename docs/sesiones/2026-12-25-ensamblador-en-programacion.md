# 2026-12-25 · Ensamblador con lenguaje máquina, dentro de Programación

## Qué se hizo

Segundo lenguaje de los cuatro que aprobó el dueño (COBOL, ensamblador, C y Lua), como submódulo independiente de Programación.

- Nivel `ASM-1`, «Habla con el procesador»: 12 retos en cuatro pasos. Dar órdenes al procesador, sumar y restar, contar en binario y hexadecimal, y escribir un programa entero en lenguaje máquina.
- Motor propio en `lenguajes/ensamblador/`: traduce cada línea a su número y ejecuta ese número.
- El editor gana una columna a la derecha con el lenguaje máquina de cada línea. Solo sale en ensamblador.
- «Paso a paso» enseña cuánto vale cada registro después de cada línea.

## Decisiones

- **RISC-V** (RV32I): es actual, sus instrucciones básicas miden todas 32 bits y su manual oficial es abierto.
- Ensamblador y lenguaje máquina van juntos porque son el mismo programa en palabras y en números.
- Este nivel no tiene saltos, memoria ni entrada y salida. Lo que el editor aún no sabe lo dice, no lo inventa.
- El editor es más estricto que GNU as en dos casos: `a0 = 7` y `add a2, a0, 10`. GNU los acepta con otro significado, y a quien empieza se le explica.

## Probado

- Motor contra GNU as y qemu: 94 programas del curso y cientos al azar (más de 60.000 instrucciones), sin diferencias en los números ni en los registros.
- Los 12 retos aprueban con su solución; 55 respuestas sin terminar o con errores típicos no aprueban y se explican.
- Prueba de pantalla en Chromium, escritorio y móvil simulado, con ida y vuelta desde JavaScript.

## Sin probar

- Firefox y WebKit se prueban en la CI. Falta un celular de verdad y alumnos reales.
