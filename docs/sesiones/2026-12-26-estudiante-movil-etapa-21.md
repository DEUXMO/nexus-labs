# 2026-12-26 · Ruta, Mi cuenta y errores en el teléfono (Etapa 21)

Programa `docs/diseno/21-estudiante-movil/`. Casi todo son estilos para pantallas de hasta 640 px; en PC no cambia nada, salvo el botón «Ver las demás rutas» en una ruta cerrada.

- **Fallo corregido:** en el teléfono, los datos de arriba de una ruta («Ruta 01 · 6 partes · …») salían partidos en tres columnas. Lo causó un estilo de la Etapa 18 pensado solo para la portada. Ahora hay una comprobación que lo vigila a 390 y 360 px.
- **Ruta:** las partes van en una fila que se desliza y la elegida queda a la vista (`ruta.js`; sin JavaScript se desliza a mano). Barra de avance, botones a todo el ancho y marca de «Proyecto final» en el último nivel de Web, Git y Linux.
- **Mi cuenta:** los lenguajes, de dos en dos.
- **Cabecera:** con cuenta, el nombre de la academia y las iniciales en vez de «Mi cuenta». El lector de pantalla sigue diciendo «Mi cuenta». Para el administrador no cambia: tiene un botón más y no cabe.

## Diferencias con la maqueta, a propósito

- Se conservan los textos publicados y «Inicio › Ruta» en vez de «Volver a tu inicio».
- La marca de «Proyecto final» sale solo en el teléfono: la maqueta aprobada es la del teléfono.
- «Mostrar» sigue dentro del campo de la contraseña, igual que en Entrar y Crear cuenta.

**Cómo deshacerlo:** revertir el PR. No hay cambios en la base de datos.
