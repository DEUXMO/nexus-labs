# 2026-12-26 · SQL con varias bases y EXPLAIN (Etapa 23, primera parte)

Programa la parte de SQL de `docs/diseno/23-bases-de-datos-entornos/`. No cambia la base de datos de la academia: todo pasa dentro del simulador, en el navegador del alumno.

- **Varias bases:** `CREATE DATABASE`, `USE`, `DROP DATABASE`, `SHOW DATABASES`, `SHOW TABLES`, y las órdenes de `psql` `\c`, `\l` y `\dt`. Hasta 8 bases.
- **`academia_db` está protegida.** Es la de los retos y la única que mira la corrección: lo que se haga en otra base no aprueba ni suspende.
- **Los botones escriben SQL de verdad** al final de la consulta («+ Nueva BD», «Usar», «Ver sus filas») y la ejecutan. El simulador repite siempre la consulta entera desde cero, así que al volver queda todo igual.
- **`EXPLAIN` y «Plan EXPLAIN»:** dicen qué tablas se recorren enteras y cuáles usan un índice, y comparan la consulta sin tus índices y con ellos.
- **Estructura (DDL):** cómo escribiría PostgreSQL o MySQL las tablas de la base activa.

## Diferencias con la maqueta, a propósito

- **Sin milisegundos.** Serían inventados: se cuentan las filas leídas de verdad, y se avisa de que con tablas tan pequeñas un servidor real quizá las leería enteras.
- Sin botón «Formatear» ni colores en el editor.
- El selector de motor cambia la conexión, el DDL y lo que escriben los botones. El simulador entiende siempre las dos sintaxis.
- En el teléfono, el motor y «+ Nueva BD» están en la pestaña «Bases», para que quepan la consulta y su resultado.
- «Ver sus filas» añade el `SELECT` al final. Antes, tocar una tabla borraba lo escrito.
- El diálogo no usa `<form>`: la caja aislada del entorno no deja enviar formularios.

**Sigue en:** [MongoDB](2026-12-26-mongodb-varias-bases-etapa-23.md), y después Redis y Neo4j con sus propios retos.

**Cómo deshacerlo:** revertir el PR. Las consultas guardadas siguen valiendo.
