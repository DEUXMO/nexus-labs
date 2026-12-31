# 2026-12-31 · Catálogo de Bases de datos por motor (Etapa 24)

- **Qué hay:** en `/rutas/datos` se elige PostgreSQL, MySQL, MongoDB, Redis o Neo4j. La ruta, el aula, Mi cuenta y el panel muestran solo lo del motor elegido.
- **Interruptor:** `catalogo-datos`, apagado. Con él apagado, la ruta sigue con sus 4 partes.
- **Cómo funciona:** igual que los lenguajes de Programación. PostgreSQL y MySQL comparten los niveles de SQL; los demás tienen los suyos. No hay tablas nuevas ni cambian los ids de los retos.
- **Quien ya tenía avance** sigue con el motor del último reto que hizo, sin que se le pregunte.
- **Cambiar de motor** se puede siempre, también con retos hechos. Un enlace a un reto de otro motor se abre sin cambiar el elegido.
- **La consola SQL** queda fija en el motor elegido. El PostgreSQL real (`entorno-sql-pg`) no se ofrece a quien elige MySQL.
- **Diferencias a propósito con la maqueta:**
  - Se reutiliza la pantalla de elegir lenguaje, sin nombres de herramientas ni puertos: a quien empieza no le dicen nada.
  - En el teléfono, el botón va debajo de las opciones y no fijo abajo, como en Programación.
  - No hay bloque «Otros motores» en la ruta: el enlace «Cambiar de motor» lleva a Mi cuenta.
- **Redis y Neo4j** solo se ofrecen con sus interruptores encendidos.
- **Cómo deshacerlo:** quitar `catalogo-datos` de `FLAGS` o revertir el PR. El avance no se pierde.
