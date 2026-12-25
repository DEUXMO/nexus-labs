# 2026-12-25 · COBOL, un lenguaje más dentro de Programación

## Qué pidió el dueño

Agregar lenguajes clásicos para que la gente los aprenda. Dónde: «Que este dentro de programación […] solo que sale entre los lenguajes que quiere aprender». Orden aprobado: COBOL, ensamblador con lenguaje máquina, C y Lua, un PR por lenguaje.

## Qué se hizo

- COBOL sale junto a Python y JavaScript en «¿Con qué lenguaje quieres aprender?», en Mi cuenta, en la portada y en la prueba sin cuenta.
- Trae **sus propios niveles**: no traduce los 228 retos. Hoy tiene `COB-1`, 12 retos desde el primer saludo hasta un cajero automático.
- Simulador propio de COBOL en el navegador (unos 20 KB comprimido, sin red ni código externo).
- Interruptor `entorno-cobol`, **apagado**. Apagado, COBOL no aparece en ninguna pantalla.
- Migración `0006_mas_lenguajes.sql`: la base solo admitía `py` y `js`. Solo amplía esa regla; no toca datos.

## Decisiones

- El avance de cada lenguaje va aparte. Se pasa a COBOL y se vuelve cuando se quiera, desde Mi cuenta.
- Entre Python y JavaScript sigue la regla de antes: se elige antes del primer reto. Dar el rodeo por COBOL no la salta.
- El lenguaje activo se guarda en otra fila (`programacion:ahora`). La elección de Python o JavaScript no se toca, así que apagar COBOL devuelve a cada alumno a donde estaba.
- El simulador es más estricto que GnuCOBOL en un caso, a propósito: guardar un texto en un dato numérico se explica como error (cobc solo avisa).
- Para añadir el siguiente lenguaje: [ENTORNOS.md](../ENTORNOS.md#añadir-un-lenguaje-con-niveles-propios).

## Probado

- Pruebas de Go con PostgreSQL real, incluida la migración: sin ella, guardar COBOL falla.
- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 31 errores típicos se explican; 62 programas muestran lo mismo que GnuCOBOL 3.1.2. Aparte, 646 programas al azar dieron igual que el compilador.
- Prueba de pantalla completa en Chromium, escritorio y móvil simulado: un alumno con avance en JavaScript hace el nivel de COBOL y al volver conserva su avance.

## Sin probar

- Firefox y WebKit se prueban en la CI. Falta un celular de verdad y alumnos reales.
