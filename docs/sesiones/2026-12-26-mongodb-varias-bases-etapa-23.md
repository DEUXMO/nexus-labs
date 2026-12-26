# 2026-12-26 · MongoDB con varias bases (Etapa 23, segunda parte)

Programa la parte de MongoDB de `docs/diseno/23-bases-de-datos-entornos/`. Todo pasa en el simulador, en el navegador del alumno.

- **Órdenes nuevas:** `use`, `show dbs`, `show collections`, `db.createCollection()`, `db.dropDatabase()`, `drop()` y `getIndexes()`. Hasta 8 bases.
- **Como en MongoDB, una base no existe hasta tener una colección:** `use nueva` se cambia a ella, pero `show dbs` no la enseña todavía.
- **`tienda_db` está protegida** y es la única que mira la corrección.
- **«+ Nueva BD», «+ Nueva colección», «Usar» y tocar una colección** escriben el comando al final de la consulta y la ejecutan. Antes, tocar una colección borraba lo escrito.
- **Documentos en tarjetas**, y paneles de índices y mensajes.
- **Estilos compartidos:** SQL y NoSQL usan `static/css/bases-entorno.css` en vez de un archivo cada uno.

## Diferencias con la maqueta, a propósito

- Redis y Neo4j no salen todavía: no se ponen botones que no hacen nada.
- La lista de `show dbs` está en el explorador; abajo van «Índices» y «Mensajes».
- Sin botón «Limpiar» ni colores en el editor. Los documentos sí llevan color.
- En el teléfono, «+ Nueva BD» está en la pestaña «Bases».

**Sigue en:** [Redis](2026-12-26-redis-etapa-23.md), y después Neo4j.

**Cómo deshacerlo:** revertir el PR. Las consultas guardadas siguen valiendo, salvo las que usen las órdenes nuevas.
