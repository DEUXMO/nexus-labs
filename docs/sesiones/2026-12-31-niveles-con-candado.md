# 2026-12-31 · Etapa 27: niveles en orden con candado

- **La regla:** un nivel se abre al completar el anterior. El primero está siempre abierto y uno que el alumno ya empezó no se vuelve a cerrar. Una prueba recorre todas las rutas y lenguajes y comprueba que siempre queda un nivel abierto.
- **Dos pasos para encenderlo:** el interruptor `progresion-guiada` solo hace aparecer la sección en `/admin`. Los niveles siguen libres hasta que el administrador pone allí el candado, en general o por ruta.
- **Ruta:** tarjetas cerradas con lo que falta, «Ver requisito» en un `<dialog>` y las partes cerradas dicen desde qué nivel se abren. Un enlace directo a un nivel cerrado abre una página que lo explica.
- **Aula:** el último reto que faltaba anuncia el nivel que se abre. Si en el nivel quedan otros retos, el botón lleva a uno de ellos.
- **Administrador:** puede abrir todo y ver la ruta como un estudiante.
- **Migración `0010_candado.sql`:** la tabla de ajustes admite las claves `candado:*`. No cambia ninguna fila.

Distinto de la maqueta:

- «Ver requisito» es un enlace, no un botón marcado como deshabilitado: funciona, y sin JavaScript abre la página que explica lo mismo.
- Las partes cerradas se pueden elegir para ver su temario.
- El panel no tiene la cifra «Avance previo protegido 100 %»: no mide nada. Lo que garantiza está escrito debajo.
- Son 8 rutas, no 7.

Quien tenía abierto un reto cuando se pone el candado puede terminarlo y se le guarda.
