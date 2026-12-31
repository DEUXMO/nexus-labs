# 2026-12-31 · Etapa 32 programada: Práctica web y Cliente de API

Maquetas: `docs/diseno/32-desarrollo-web-y-api/`. Los motores y las correcciones no cambian; solo la pantalla.

## Práctica web

- **Números de línea**, y la línea con error queda marcada.
- **Consola y Red:** los errores y `console.log()` salen fuera de la página del alumno. El error dice archivo y línea, y al tocarlo se abre ahí.
- **Móvil 390 px:** la página recibe 390 px de verdad, así que sus `@media` responden.
- **Fondo claro u oscuro** independiente del aula. Cambiarlo ya no reinicia la página.
- **Teléfono:** todos los archivos a la vista y una fila de símbolos. A la vista previa se va con el botón de abajo.

## Cliente de API

- **Colección de rutas**, plegable. Elegir una pone el método y la ruta; **el cuerpo lo escribe el alumno**, porque es lo que se practica.
- **Accesos** «Sin token», «Usuario» y «Admin».
- **Respuesta:** JSON, cabeceras y cURL para copiar, y una frase que explica cada código.
- Se quitaron los milisegundos: eran inventados. Ahora sale el peso real.

## Diferencias a propósito con la maqueta

- **Sin «Formatear»:** haría falta un formateador para tres lenguajes, y pesaría más que el entorno.
- **Sin «Restaurar» ni pestaña «Pruebas»:** el aula ya tiene «Reiniciar» (se puede deshacer) y «Comprobar».
- **Copiar no usa `command="--copy"`:** la caja aislada no tiene permiso para ese portapapeles.
- **Firefox** solo contaba «Script error» en los errores de la página; se corrigió con `crossorigin` en sus scripts.
- **14 rutas, contando método y ruta:** salen de `api-sim.js`.
