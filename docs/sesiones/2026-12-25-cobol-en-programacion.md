# 2026-12-25 · COBOL, un lenguaje más dentro de Programación

## Qué pidió el dueño

Agregar lenguajes clásicos para que la gente los aprenda. Dónde: «Que este dentro de programación […] solo que sale entre los lenguajes que quiere aprender». Cómo: cada lenguaje como **submódulo independiente** de Programación, con la misma pantalla y su propio motor, sin afectar a los otros. Orden aprobado: COBOL, ensamblador con lenguaje máquina, C y Lua, un PR por lenguaje.

## Qué se hizo

- COBOL sale junto a Python y JavaScript en «¿Con qué lenguaje quieres aprender?», en Mi cuenta, en la portada y en la prueba sin cuenta.
- Trae **sus propios niveles**: no traduce los 228 retos. Hoy tiene `COB-1`, 12 retos desde el primer saludo hasta un cajero automático.
- Motor propio de COBOL en `entornos/programacion/lenguajes/cobol/` (unos 20 KB comprimido, sin código externo). Usa el editor de Programación y solo se carga cuando alguien ejecuta COBOL.
- **Sin interruptor aparte** (decidido con el dueño): va con `entorno-programacion`, así que los alumnos lo ven al publicar en `main`.
- Migración `0006_mas_lenguajes.sql`: la base solo admitía `py` y `js`. Solo amplía esa regla; no toca datos.

## Decisiones

- El avance de cada lenguaje va aparte. Se pasa a COBOL y se vuelve cuando se quiera, desde Mi cuenta.
- Entre Python y JavaScript sigue la regla de antes: se elige antes del primer reto. Dar el rodeo por COBOL no la salta.
- El lenguaje activo se guarda en otra fila (`programacion:ahora`). La elección de Python o JavaScript no se toca, así que volver a una versión sin COBOL deja a cada alumno donde estaba.
- El simulador es más estricto que GnuCOBOL en un caso, a propósito: guardar un texto en un dato numérico se explica como error (cobc solo avisa).
- Para añadir el siguiente lenguaje: [ENTORNOS.md](../ENTORNOS.md#añadir-un-lenguaje-a-programación).

## Probado

- Pruebas de Go con PostgreSQL real, incluida la migración: sin ella, guardar COBOL falla.
- `make entornos`: los 12 retos aprueban con su solución y no con lo inicial; 31 errores típicos se explican; 62 programas muestran lo mismo que GnuCOBOL 3.1.2. Aparte, 646 programas al azar dieron igual que el compilador.
- Prueba de pantalla completa en Chromium, escritorio y móvil simulado: un alumno con avance en JavaScript hace el nivel de COBOL y al volver conserva su avance. Con los archivos de COBOL caídos a propósito, JavaScript sigue funcionando.

## Sin probar

- Falta un celular de verdad y alumnos reales. Firefox y WebKit se prueban en la CI.

La CI falló en WebKit por la forma de probar, no por la app: el robot interceptaba los archivos de COBOL y la comprobación no terminaba. Ahora un servidor intermedio los corta de verdad. Con WebKitGTK 2.52.6, el reto de JavaScript se aprueba con esos archivos caídos.

## Lo siguiente

- El dueño pidió que el panel de administrador muestre los lenguajes de Programación y deje activar o desactivar cada uno, y el módulo completo. Está escrito para la maqueta de Gemini en [panel-modulos-y-lenguajes.md](../requerimientos/panel-modulos-y-lenguajes.md). Se programa cuando la apruebe.
