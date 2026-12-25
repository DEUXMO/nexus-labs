# Forth dentro de Programación (2026-12-25)

Sexto submódulo de lenguaje, y el segundo de los cuatro que siguieron a Lua: Prolog, Forth, Fortran y TypeScript.

## Qué hay

- Nivel `FOR-1`, «Piensa con la pila»: 12 retos en 4 pasos (la pila y las cuentas, copiar y mover números, crear palabras, decidir).
- Motor propio en `lenguajes/forth/`, sin código externo. A la derecha de cada línea del editor sale cómo queda la pila, con la misma columna que usa Ensamblador.
- Va con `entorno-programacion`, sin migración nueva. **Llega desactivado:** los estudiantes lo ven cuando el dueño lo activa en `/admin`.

## Decisiones

- **Los retos usan las palabras del alumno con otros números** (`llama`, `pila` y `deja` en `comprobar.casos`), así que un resultado escrito a mano no aprueba. También se revisa que la palabra no deje números de más en la pila.
- **Más estricto que gforth en un punto:** un texto sin su comilla final es un error. gforth lo cierra solo al acabar la línea y el alumno no entendería el resultado.
- Los avisos dicen qué falta en la pila («`+` necesita dos números en la pila, y solo hay uno»), y reconocen lo que se escribe por costumbre: `5+3`, `print`, `."Hola"`.
- Si solo falla la pantalla, se usa la comparación de la Etapa 16 (lo que mostró junto a lo que se esperaba).

## Probado

- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 78 errores típicos se explican; 107 programas contestan lo mismo que gforth 0.7.3 (uno es más estricto a propósito). También programas enormes, demasiados pasos y la pila llena.
- Aparte, 500 programas al azar iguales a gforth.
- Pruebas de Go con PostgreSQL y prueba de pantalla completa en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- Con ocho tarjetas, la elección de lenguaje ya es larga. Conviene una maqueta con tarjetas más pequeñas antes de sumar los siguientes.
