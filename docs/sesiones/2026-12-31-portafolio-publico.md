# 2026-12-31 · Etapa 35: portafolio público

- **Interruptor:** `portafolio-publico`, apagado. Migración `0014_portafolios.sql` (tabla nueva, no toca nada de lo que hay).
- **Privado por defecto:** sin fila no hay portafolio. El alumno escoge alias, una frase y qué bloques se ven, y lo publica.
- **Misma respuesta** (404 y tarjeta con candado) si está apagado, privado, oculto o no existe. Lleva `noindex`: no sale en buscadores.
- **Constancias:** solo salen si su enlace está activo en «Mis constancias»; si no, Mi cuenta lo avisa.
- **Proyectos terminados:** los niveles «Proyecto final…» con todos sus retos superados. Solo título y resumen, no el código del alumno.
- **Ocultar** desde `/admin/portafolios` manda sobre lo que haga el alumno, se deshace y queda en el registro. Cambiar de alias no lo salta.
- **Alias:** al cambiarlo, el anterior queda libre y otra persona podría usarlo. La frase no admite correos ni direcciones web.
- **De paso:** el radar cortaba el porcentaje de Git y no daba color a SEO desde que hay 8 rutas. Usa el color aprobado en la Etapa 36.
