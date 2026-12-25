# Fortran dentro de Programación (2026-12-25)

Séptimo submódulo de lenguaje, y el tercero de los cuatro que siguieron a Lua: Prolog, Forth, Fortran y TypeScript.

## Qué hay

- Nivel `FTN-1`, «Fórmulas que calculan»: 12 retos en 4 pasos (mostrar resultados, variables y fórmulas, repetir con `do`, listas de números).
- Motor propio en `lenguajes/fortran/`, sin código externo. Revisa el programa entero antes de ejecutarlo, como un compilador.
- Va con `entorno-programacion`, sin migración nueva. **Llega desactivado:** los estudiantes lo ven cuando el dueño lo activa en `/admin`.

## Decisiones

- **Se enseña lo que solo tiene Fortran:** la letra que decide el tipo si falta `implicit none`, los ciclos que no dan ninguna vuelta, las listas que empiezan en 1 y las cuentas con una lista entera.
- **Más estricto que gfortran en dos puntos:** usar una variable sin valor y salirse de una lista son errores que se explican. gfortran sigue con lo que hubiera en la memoria.
- Los números se muestran igual que en gfortran (`0.750000000`), y el comprobador compara valores, no ceros: `16.5` y `16.5000000` son lo mismo.
- Si solo falla la pantalla, se usa la comparación de la Etapa 16.
- El prefijo es `FTN` porque `FOR` ya es de Forth.

## Probado

- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 74 errores típicos se explican; 108 programas muestran lo mismo que gfortran 13.3 (tres son más estrictos a propósito). También ciclos sin final, programas enormes y formatos absurdos.
- Aparte, 1.650 programas al azar: 1.648 iguales a gfortran. En los otros dos hay una división por cero que gfortran se salta y aquí se explica.
- Pruebas de Go con PostgreSQL y prueba de pantalla completa en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.
