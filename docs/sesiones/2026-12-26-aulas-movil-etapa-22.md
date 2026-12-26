# 2026-12-26 · Aulas en el teléfono (Etapa 22)

Programa el marco común de `docs/diseno/22-aulas-movil/` en las 8 aulas con entorno propio, y el interior de `Práctica web` y `Cliente de API`. En PC no cambia nada.

- **Cabecera:** «‹ Ruta», nivel y reto, su código y XP, y el botón de tema.
- **Franja de avance:** parte del nivel y por ciento de retos superados. Sube al aprobar.
- **Entorno:** ocupa todo el alto. Antes un tercio de la pantalla quedaba vacío, porque la altura que pedía el estilo se encogía.
- **Barra de abajo:** ↺, el botón propio del entorno y «Comprobar». El mensaje nuevo `accion` está en `docs/ENTORNOS.md`.
- **Práctica web:** la vista previa es una pestaña más, junto a los archivos.
- **Cliente de API:** «Enviar» baja a la barra; las pestañas y los campos miden 44 px.

## Diferencias con la maqueta, a propósito

- Las pestañas dicen el nombre del archivo (`index.html`), no «HTML»: es como lo nombra la tarea.
- La vista previa sale en su pestaña, no debajo del código: con el teclado abierto no caben los dos.
- En la pestaña «Reto» la barra solo lleva «Abrir la práctica»: ahí no hay nada que comprobar.
- El aula de Programación conserva su cabecera, aprobada en su propia etapa.

## Parte 2: SQL y NoSQL

- **Tablas y colecciones** plegadas en una línea; al abrirlas, SQL enseña las columnas de cada tabla.
- **Atajos** que se escriben donde está el cursor: `SELECT`, `WHERE`, `JOIN`, `UPDATE`; `$set`, `$inc`, `$push`, `find()`.
- **«Ejecutar»** baja a la barra del aula.
- Diferencias: sin colores en la consulta ni tiempo de ejecución (el simulador no lo mide), y las colecciones no listan sus campos, porque cada documento puede tener los suyos.

## Parte 3: Git y Linux

- **Pestañas:** Git tiene Terminal, Cambios e Historial, con su cuenta; Linux, Terminal y Carpeta y permisos. Antes, el historial y la lista de archivos no se veían en el teléfono.
- **Línea de comandos** más grande, y **atajos** que escriben el comando sin ejecutarlo.
- **«Limpiar»** hace lo mismo que `clear`: vacía la vista, pero lo hecho sigue contando.
- Al ejecutar un comando desde otra pestaña se vuelve a la terminal, para leer la respuesta.
- Diferencias: un atajo «↑» trae el comando anterior, porque el teclado del teléfono no tiene flechas; la rama y la carpeta siguen dentro del entorno, no en su título; y la salida va sin colores.

## Parte 4: Docker y Seguridad

- **Docker** tiene Terminal, Archivos e Inspector, y la línea de comandos sigue abajo en las tres.
- **Seguridad** tiene Consola y Kill Chain. La guía del paso se despliega y se lee sin perder la terminal.
- **«Limpiar»** funciona como en Git y Linux, con los mismos atajos y «↑».
- Diferencias: «Docker real» va en la fila de la carpeta, dentro del entorno; la misión del paso no se repite, porque ya está en «Tu tarea»; y las fases del Kill Chain conservan sus nombres, los que revisa la corrección.

**Cómo deshacerlo:** revertir el PR.
