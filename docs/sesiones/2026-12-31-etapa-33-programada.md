# 2026-12-31 · Etapa 33 programada: Docker con topología, diagnóstico y capas

Maquetas: `docs/diseno/33-docker-y-contenedores/`. El motor, los 96 retos y su corrección no cambian. Las vistas nuevas viven en `entornos/docker/vistas.js` y solo dibujan lo que ya devuelve `sim.state()`.

## Qué hay de nuevo

- **Topología:** puertos de tu equipo, redes con sus contenedores y volúmenes. Es lo primero que se ve si el reto trae Compose o varios contenedores.
- **Logs y errores:** dice en palabras qué falla (código de salida, memoria, reinicios, healthcheck o red `bridge` sin nombres) y abre los logs del que falló. Señala el problema, no da el comando que lo arregla.
- **Capas de una imagen:** peso frente a 1 GB, cada capa con su parte, pasos que salieron de la caché y tres revisiones (etiqueta, usuario y healthcheck).
- **Registro:** lo publicado con `docker push` sale debajo de las imágenes.
- **Editor:** números de línea, líneas con aviso marcadas, «YAML válido» y copiar.
- **Terminal:** Docker escribe su progreso por `stderr`; ya no sale en rojo si el comando terminó bien.
- **Copiar los comandos reales** ahora funciona: la caja aislada no tiene permiso para el portapapeles moderno.
- **Teléfono:** los atajos se ven solo en la terminal, para dejar sitio al inspector y al editor.

## Diferencias a propósito con la maqueta

- **Topología en HTML y no en SVG:** el texto no se encoge en el teléfono y el lector de pantalla la lee como listas.
- **Sin comparar `builder` con la imagen final:** el simulador no guarda el peso de la etapa descartada, y no se inventa.
- **Sin caché por capa:** se cuenta la de la última construcción, que es el dato que hay.
- **Sin «Validar YAML», «Restaurar» ni «Construir imagen»:** la revisión ya es en vivo, el aula tiene «Reiniciar», y construir se practica escribiendo el comando.
- **La Etapa 24 pasa al final de las rápidas:** cambia cómo se cargan los cursos, `/admin` y `/cuenta`.
