# 2026-12-31 · Etapa 30: programas de varios archivos

- **Parte 7 de Programación, nivel `LOG-20`**, con 6 retos en Python y JavaScript: traer una función de otro archivo, escribir ese archivo y leer datos de un JSON. Interruptor `programacion-archivos`, apagado: mientras tanto la ruta sigue con 19 niveles y 228 retos, y el avance de nadie cambia.
- **Aula:** una pestaña por archivo y el explorador, que ahora se puede pulsar. Los datos son de solo lectura. Cada archivo guarda su propio borrador y «Código inicial» los restaura todos.
- **Errores:** dicen de qué archivo son, y «Ir a la línea» lo abre.
- **La comprobación cambia los otros archivos** en algún caso (otros precios, otra función). Así, copiar el dato en vez de leerlo no aprueba.

Distinto de la maqueta:

- No se crean archivos nuevos desde el explorador: ningún reto lo pide.
- Las pestañas no se cierran; son dos o tres y siempre hacen falta.

JavaScript no usa módulos de verdad: `import` y `export` se convierten antes de ejecutar. Entiende las formas que enseña el nivel (`import { a, b as c }`, `import * as x`, `import datos from "./x.json"`, `export` delante o entre llaves), pero no `export default`.
