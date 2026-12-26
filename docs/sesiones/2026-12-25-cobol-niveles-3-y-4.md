# COBOL, niveles 3 y 4: ciclos y párrafos (2026-12-25)

## Qué hay

- `COB-3`, «Repetir sin cansarte»: 12 retos con `PERFORM … TIMES`, `UNTIL` y `VARYING`, y acumuladores. Termina en un plan de pagos.
- `COB-4`, «Dividir en párrafos»: 12 retos con párrafos propios, su orden, repetirlos y decidir cuál se hace. Termina en la semana de un cajero.
- La guía rápida suma cuatro filas y el editor colorea las palabras nuevas.
- Van juntos porque comparten la misma pieza del motor: `PERFORM`.

## Decisiones

- **Los ciclos sin final se cortan y se explican**, diciendo en qué línea empiezan. Si la causa es un contador al que le falta una cifra, el aviso lo dice.
- Si falta `STOP RUN.` y el programa vuelve a hacer un párrafo, el aviso también lo dice.
- Cuando la salida tiene tres líneas o más, se dice cuál es la primera distinta y se usa la comparación de la Etapa 16.
- Un párrafo que se llama a sí mismo es un error. `THRU`, las secciones y `GO TO` no se enseñan.

## Probado

- `make entornos`: los 48 retos de COBOL aprueban con su solución y no con lo inicial; los errores típicos se explican; 331 programas muestran lo mismo que GnuCOBOL 3.1.2 (ocho son más estrictos a propósito).
- Aparte, 112 programas al azar con ciclos y párrafos mezclados: sin diferencias con GnuCOBOL.
- Ciclos infinitos, anidados, que muestran sin parar y párrafos en círculo: se cortan en menos de dos segundos.
- Pruebas de Go con PostgreSQL y prueba de pantalla en Chromium, escritorio y móvil simulado.

## Sin probar

- Un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

## Pendiente

- COBOL 5 a 8: elegir entre varios casos, agrupar datos, tablas y archivos.
