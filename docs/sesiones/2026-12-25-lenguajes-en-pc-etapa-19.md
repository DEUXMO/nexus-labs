# 2026-12-25 · Muchos lenguajes en PC (Etapa 19)

Programa las maquetas de `docs/diseno/19-escala-lenguajes-pc/`, preparadas para 7, 10 o más lenguajes.

- **Portada:** dos grupos, los que comparten niveles y los que tienen los suyos, sin tarjetas sueltas en la última fila.
- **Elegir lenguaje:** lista a la izquierda y ficha del marcado a la derecha. Funciona sin JavaScript. Hasta 960 px sigue el acordeón de la Etapa 18.
- **Mi cuenta:** los lenguajes en tarjetas: el actual, la base guardada y el que quedó fijo tras el primer reto. Si el tuyo está en pausa, lo dice y puedes escoger otro ahí mismo; antes había que ir a la ruta.

Un lenguaje nuevo aparece solo en las tres pantallas. Sigue necesitando su línea `[data-lenguaje]` en `app.css`, que ahora también enciende su ficha.

## Diferencias con la maqueta, a propósito

- Se dice cuántos niveles propios tiene cada lenguaje, contados por el servidor, en vez de «12 retos» fijo.
- Los distintivos de los lenguajes no llevan un color por lenguaje: habría que elegir uno nuevo a mano con cada uno.

**Cómo deshacerlo:** revertir el PR. No hay cambios en la base de datos.
