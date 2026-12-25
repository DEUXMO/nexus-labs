# C dentro de Programación (2026-12-25)

Tercer submódulo de lenguaje, en el orden que aprobó el dueño: primero el nivel 1 de COBOL, ensamblador, C y Lua.

## Qué hay

- Nivel `C-1`, «Tu primer programa en C»: 12 retos en 4 pasos (mensajes, enteros, decimales y textos, decisiones).
- Motor propio en `entornos/programacion/lenguajes/c/`, sin código externo. Se carga solo cuando alguien ejecuta C.
- Va con `entorno-programacion`, sin interruptor aparte y sin migración nueva.

## Decisiones

- **Motor propio y no JSCPP.** Se probó JSCPP con 33 programas pequeños contra gcc: `int main(void)` no arranca, no entiende `struct`, falla con tildes, acepta `%d` con un decimal y explica los errores en inglés. No se actualiza desde 2021.
- El motor revisa el programa entero antes de ejecutarlo, como un compilador. Lo que existe en C pero aún no se enseña (ciclos, funciones propias, listas, punteros) se dice con esas palabras.
- Es más estricto que gcc donde a quien empieza le conviene: usar una variable sin valor, mezclar tipos en `printf`, pasarse del tamaño de un `int` o calcular algo sin guardarlo se explica como error.
- `if (x = 1)` sí se deja ejecutar, porque es el fallo que enseña el reto `C-1.4.2`.

## Probado

- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 59 errores típicos se explican; 91 programas muestran lo mismo que gcc 13.3 (uno es más estricto a propósito).
- Aparte, más de 800 programas al azar dieron igual que gcc.
- Pruebas de Go con PostgreSQL real y prueba de pantalla completa en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.
