# Prolog dentro de Programación (2026-12-25)

Quinto submódulo de lenguaje. El dueño pidió, después de los cuatro primeros, todos los que se puedan meter con lo que se vio al compararlos: Prolog, Forth, Fortran y TypeScript.

## Qué hay

- Nivel `PRO-1`, «Pregúntale a Prolog»: 12 retos en 4 pasos (hechos, preguntas con variables, reglas, comparar y calcular).
- Motor propio en `lenguajes/prolog/`, sin código externo. El alumno escribe hechos, reglas y preguntas (`?- …`) en el mismo archivo, y debajo sale cada pregunta con sus respuestas.
- Va con `entorno-programacion`, sin interruptor aparte y sin migración nueva.

## Decisiones

- **Motor propio y no Tau Prolog.** Tau no se actualiza desde 2022, perdía hechos al cargarlos de uno en uno (hace falta para decir la línea del error), muestra `6/2` como `3.0` y sus errores son términos en inglés.
- **Los retos preguntan a las reglas del alumno.** El comprobador añade hechos nuevos y hace sus propias preguntas, así que una respuesta escrita a mano no aprueba.
- `ruta.html`: el rótulo del ejemplo de cada tarjeta sale de la ficha del lenguaje (`Hace`); antes «Suma 5 y 3» estaba fijo en la plantilla.

## Probado

- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 64 errores típicos se explican; 98 programas contestan lo mismo que SWI-Prolog 9.0.4 (uno es más estricto a propósito). También búsquedas sin fin, demasiadas respuestas y términos circulares.
- Aparte, 1.400 programas al azar: 1.396 iguales a SWI-Prolog. Los otros 4 usan términos circulares o listas como números, que no se enseñan.
- Pruebas de Go con PostgreSQL real y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.
