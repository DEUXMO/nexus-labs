# Comparativa de Bases de Datos: `operacion-fortaleza` vs. maqueta SQL v2.5 (`nexus-labs`)

> **Referencia histórica (2026-12-23):** análisis tomado antes de los PRs #46–#73 (que ya incorporaron Bases de Datos SQL/NoSQL, el marco unificado de aula y la Etapa 12). Consulta [../README.md](../README.md) para ver qué diseño está vigente y qué sigue pendiente hoy.

Tenías toda la razón: **la parte de Bases de Datos en `operacion-fortaleza` es muchísimo más completa y distinta** que la maqueta única de consola SQL que tenía `DEUXMO/nexus-labs`. No es una sola consola genérica, sino **dos caras independientes con cinco herramientas reales** ejecutándose en vivo en escritorio (`1440×900`, cero errores de consola).

---

## Capturas reales en escritorio (`operacion-fortaleza` y maqueta `nexus-labs`)

![Ruta de Bases de Datos con 2 caras en operacion-fortaleza (9 niveles SQL + 13 niveles NoSQL)](capturas/fortaleza_db_ruta_caras.png)

![Cara 1 · PostgreSQL 16 (pgAdmin 4) sobre SQLite WASM real en operacion-fortaleza](capturas/fortaleza_db_pgadmin.png)

![Cara 1 · MySQL 8.0 (MySQL Workbench) cambiando en 1 clic en operacion-fortaleza](capturas/fortaleza_db_mysql.png)

![Cara 2 · MongoDB Compass (colecciones, índices y documentos JSON) en operacion-fortaleza](capturas/fortaleza_db_mongo.png)

![Cara 2 · RedisInsight (Keyspace en memoria RAM, TTL, tipos y ACL) en operacion-fortaleza](capturas/fortaleza_db_redis.png)

![Cara 2 · Neo4j Browser (grafo interactivo SVG y filas Cypher) en operacion-fortaleza](capturas/fortaleza_db_neo4j.png)

![Maqueta estática SQL única (v2.5) que existe hoy en DEUXMO/nexus-labs](../8-entornos-herramientas-v2-5/3-Entorno-Datos-SQL-v2-5.png)

---

## Tabla comparativa

| Aspecto | `operacion-fortaleza` (real y funcionando) | `nexus-labs` (maqueta SQL v2.5 actual) |
| :--- | :--- | :--- |
| **Cobertura del curso** | **2 caras separadas:** Relacionales (`SQL-1` a `SQL-8`, 32 misiones base + niveles en vivo) y No Relacionales (`NOSQL-1` a `NOSQL-8`, 32 misiones base + niveles en vivo). En total muestra **22 niveles** en la vista capturada. | **1 sola cara:** solo una consola SQL de ejemplo. No contempla NoSQL. |
| **Herramientas reales** | **5 entornos** según el tema: `pgAdmin 4` (PostgreSQL 16), `MySQL Workbench` (MySQL 8.0), `MongoDB Compass`, `RedisInsight` y `Neo4j Browser`. | **1 sola consola SQL** genérica (`tienda_db`). |
| **Motor y profundidad** | Motor real **SQLite WASM** (`sql-wasm.wasm`) en navegador con selector en 1 clic Postgres ↔ MySQL (tipos, dialectos `SHOW TABLES` / `DESCRIBE` / `ILIKE` / `AUTO_INCREMENT`), explorador con vista rápida de tabla, 5 pestañas (`Query Tool`, `Dashboard`, `Properties`, `SQL`, `Explain`), 3 pestañas de salida (`Data Output` / `Result Grid`, `Explain Plan` / `Execution Plan`, `Messages` / `Action Output`), formateador SQL. En NoSQL: documentos JSON/BSON + índices ESR/TTL/búsqueda vectorial, claves RAM con TTL/`STRING`/`HASH`/`ZSET`/`STREAM`/ACLs, y grafo SVG interactivo con Cypher multi-salto. | Editor SQL, árbol de tablas básico, pestañas `Resultados` y `Mensajes`. Sin pestañas `Dashboard`/`Properties`/`Explain` ni cambio de motor ni NoSQL. |
| **Validación automática** | Evalúa cada consulta y muestra el motivo exacto dentro de la misma pantalla (por ejemplo: *«Devolviste [nombre, ciudad, nivel]. Debes devolver únicamente username y email desde users.»* o *«¡Excelente! Filtraste los 4 documentos…»*). | Solo ilustra un estado aprobado estático. |
| **Limpieza visual y accesibilidad** | Funciona muy bien, pero tiene **detalles para pulir**: sombras de color/neón, barra superior muy cargada (encabezado + pestañas + botones + franja de objetivo), columnas recortadas en el árbol SQL (`usern…`, `u…`, `e…`), recuadros de logo vacíos en MongoDB/Redis/Neo4j, un pequeño error tipográfico en Neo4j (*«DEVOLVIDAS»* en vez de *«DEVUELTAS»*), y solo modo oscuro en los estudios. | **Mucho más limpio y sereno (`v2.5 · Taller Sereno`):** sin neones ni doble marco, una sola columna guía (`Aprende` / `Mira el ejemplo` / `Tu tarea`), controles claros y consistente con el modo claro y oscuro de toda la academia. |
| **Enfoque académico** | Mezcla base general con ciberseguridad desde el inicio (en Neo4j usa un escenario de *Active Directory* con `Domain Admins` y `DC01-TIER0`; en niveles 4 y posteriores mete `SQLi`, `NoSQLi` y endurecimiento de Redis). | Tono académico general desde cero (`clientes`, `pedidos`, `productos`), ideal para alguien que empieza sin saber nada. |

---

## Detalles encontrados al probar en vivo

- **Rendimiento real en navegador:** las consultas de `pgAdmin 4` (`1.4 msec`) y `MySQL Workbench` (`0.5 msec`) devolvieron filas reales desde `sql-wasm.wasm` (`Ana Ruiz`, `Carlos Paz`, `Luis Vega`; y los 5 productos ordenados por precio).
- **Cambio de herramienta sin recargar:** pasar de PostgreSQL a MySQL cambia colores, vocabulario (`Object Explorer` vs. `Navigator · SCHEMAS`), tipos (`varchar`/`numeric` vs. `VARCHAR(255)`/`DECIMAL`) y botones (`Execute (F5)` vs. `Execute (Ctrl+↵)`) manteniendo la misma base en memoria.
- **NoSQL ya interactivo:** `MongoDB Compass` filtró 4 documentos activos descartando `Cable VGA Legacy`, `RedisInsight` consultó `session:ana` mostrando el *Keyspace* con TTL en tiempo real, y `Neo4j Browser` dibujó y resaltó los 6 nodos y relaciones del grafo SVG.

---

## Propuesta concreta para `03 · Bases de Datos` en `DEUXMO/nexus-labs`

Conservar **toda la potencia y las 5 herramientas reales de `operacion-fortaleza`**, pero vestidas con la limpieza de `v2.5 · Taller Sereno` y enfocadas en una academia general desde cero:

1. **Un solo módulo (`03 · Bases de Datos`) con 2 caras seleccionables en su página de ruta** (exactamente como en la captura 1, usando el estilo limpio de `nexus-labs`):
   - **Cara 1 · SQL (Bases relacionales):** conservar el selector en 1 clic **PostgreSQL (`pgAdmin`) ↔ MySQL (`Workbench`)** sobre el motor real `SQLite WASM`, con el árbol de esquema más ancho (sin recortar nombres de columna), las pestañas clave (**Consulta**, **Resumen**, **Propiedades**, **Estructura / DDL**, **Plan de ejecución**) y la salida con **Resultados**, **Plan** y **Mensajes**.
   - **Cara 2 · NoSQL (Documentos, Clave-Valor y Grafos):** traer los 3 entornos reales (**MongoDB Compass**, **RedisInsight** y **Neo4j Browser** con su grafo SVG interactivo), añadiendo iconos vectoriales limpios en la cabecera y corrigiendo textos menores (*«Filas Cypher devueltas»*).
2. **Marco único de aula (`Aprende` / `Mira el ejemplo` / `Tu tarea`):** sin botones repetidos entre el marco exterior y el entorno interno; conservar `Ver pista` y un único botón principal para ejecutar/comprobar, y añadir compatibilidad con **modo claro y modo oscuro**.
3. **Separación pedagógica (academia general vs. seguridad):**
   - En `03 · Bases de Datos`, usar ejemplos cotidianos desde cero (por ejemplo, en grafos mostrar primero una **red de estudiantes/cursos o tienda/recomendaciones** en lugar de `Domain Admins` y `DC01-TIER0`).
   - Dejar los laboratorios de ataque y defensa (`SQLi`, `NoSQLi`, endurecimiento de Redis con `ACL` y caminos de ataque en *Active Directory*) conectados dentro del módulo **`07 · Seguridad Informática`** (o como extensión opcional para quienes completen la base).
4. **Identidad visual sin depender de logos de terceros si prefieres:** mantener las referencias reales en nombre y estructura (para que el estudiante reconozca la herramienta del trabajo real), pero usando la paleta v2.5 con un sutil acento propio por motor (azul frío PostgreSQL, ámbar MySQL, verde esmeralda Documentos, rojo suave Clave-Valor, violeta suave Grafos) y sin recargar con neones.
