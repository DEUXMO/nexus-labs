# 2026-12-31 · Etapa 30: las partes visuales del editor de Programación

Orden del dueño: hacer ya lo visual de la Etapa 30 y dejar para después lo complejo.

- **Barra de acciones** (en computador): copiar el código, ordenar la sangría y volver al código inicial.
- **Ordenar sangría** solo sale en Python, JavaScript, TypeScript y C, donde se puede hacer sin adivinar. No toca los textos de varias líneas. Si una línea de Python no casa con ningún bloque, no cambia nada y dice cuál es. Ctrl + Z lo deshace. `ordenar.cjs` comprueba que 716 soluciones del curso siguen haciendo lo mismo.
- **Restaurar pregunta antes** (`<dialog>` nativo, con el foco en «Cancelar») solo en los retos con plantilla y si hay algo escrito. En los que empiezan vacíos ya existía «Recuperar mi código», así que no pregunta.
- **Error en su línea:** etiqueta «✕ Línea N» junto al código, y botones «Ir a la línea N» y «Ver una pista» en el resultado.
- **Carga de Python** con el porcentaje de verdad, contado en el trabajador. Va debajo del código para no taparlo.

Distinto de la maqueta:

- La tarjeta de carga no ocupa todo el editor: la descarga empieza al escribir y taparía lo que se escribe.
- No hay «Practicar con JavaScript mientras tanto»: el lenguaje se elige una vez para toda la ruta.
- En el teléfono no hay «Copiar» ni «Ordenar», como en la maqueta. «Código inicial» sigue dentro de «Tu tarea».

Queda de la Etapa 30: varios archivos, tabla de pruebas por caso, registros de RISC-V y tipos de TypeScript.
