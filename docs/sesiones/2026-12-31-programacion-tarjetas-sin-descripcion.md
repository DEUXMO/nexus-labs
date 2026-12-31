# 2026-12-31 · Tarjetas de nivel de Programación sin descripción

Decisión del dueño: las tarjetas de nivel de la ruta Programación tenían demasiado texto. Ahora van como en la app anterior (Operación Fortaleza): número, estado, título, retos y premio, sin la frase de descripción.

Qué cambió:

- `internal/web/templates/ruta.html`: la plantilla `tarjetas-nivel` recibe `SinResumen` y no pinta `tarjeta-nivel-resumen` cuando la ruta es `programacion`. Vale para todos sus lenguajes.
- Las demás rutas siguen igual.
- El `resumen` de cada nivel sigue en los datos (`indice.json`), por si se quiere volver a mostrar.
- `internal/web/ruta_test.go`: la prueba ya no busca la frase de LOG-1 en `/rutas/programacion`; ahora comprueba que esa ruta no trae descripción en las tarjetas.

Sin cambios de estilos ni de estructura.
