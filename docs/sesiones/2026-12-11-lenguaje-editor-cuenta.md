# Sesión 2026-12-11 — Escoger lenguaje, editor tipo Visual Studio Code y «Mi cuenta»

## Qué se pidió

El dueño revisó el aula y pidió respetar la app anterior: escoger un solo lenguaje, un editor con aspecto de
Visual Studio Code a todo el ancho con la explicación que se puede ocultar, y quitar enlaces repetidos de la
cabecera. Dejó fuera, a propósito, que la comprobación acepte otras formas de escribir («eso es respetar la
sintaxis»). Aprobó las maquetas (editor, ancho completo, guía en tres partes y Mi cuenta) y pidió todo en un PR.

## Qué se hizo

1. **Escoger lenguaje** (como en la app anterior):
   - La página del curso pide «Elige tu lenguaje para aprender programación desde cero» con Python y JavaScript.
   - El aula muestra solo el escogido. Sin lenguaje, el aula manda a escogerlo.
   - Se puede cambiar mientras no haya ningún reto hecho; después, el otro se abre al terminar los 18 niveles.
   - Migración `0004_lenguaje_curso.sql` (tabla `course_languages`, una fila por alumno y curso).
2. **Aula tipo Visual Studio Code («NEXUS Code»)**, a todo el ancho en escritorio:
   - Barra de título con nivel, reto, tipo (Base, Trampa, Caso real) y los botones «Ocultar la explicación» y
     «Código inicial».
   - Franja de los 4 pasos con una rayita por reto.
   - Guía en tres partes: «1 Aprende», «2 Mira el ejemplo» (con «Fíjate» si el reto lo trae) y «3 Tu tarea» con
     «Ver una pista». La explicación empieza abierta; si el alumno la cierra, sigue cerrada en los demás retos.
   - Explorador con `main.py`/`main.js`, pestaña con Ejecutar y Comprobar, terminal y barra de estado azul.
   - Colores del editor de Visual Studio Code (Dark+ y Light+), contraste medido (4.5:1 o más).
   - En móvil: pestañas Reto/Código y los botones fijos abajo.
3. **Cabecera sin repetidos y «Mi cuenta»**:
   - El logo lleva al inicio; el nombre (en móvil, «Mi cuenta») lleva a `/cuenta`. Se quitaron «Salir» y la
     flecha de volver de la cabecera; las migas del aula llevan a la página del curso.
   - Mi cuenta: tus datos, tu lenguaje, cambiar la contraseña (pide la actual, mismo freno de 5 intentos que
     Entrar, cierra la cuenta en los demás dispositivos) y Salir.

## Probado

- `make check` (formato, vet, pruebas con PostgreSQL real, guardrails).
- Prueba de pantalla en Chromium, Firefox y WebKit, escritorio y móvil.
- Capturas revisadas: aula clara y oscura, explicación cerrada, móvil Reto y Código, Mi cuenta.

## Sin probar

- En producción: hasta publicar y encender, los alumnos reales no lo han visto.
