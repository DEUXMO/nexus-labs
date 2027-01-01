# Sesión 2026-12-31 · Etapa 39 programada: ruta Nube y CI/CD

## Qué se hizo
- Ruta 11 `nube` con 10 niveles y 40 retos (`internal/contenido/nube/`), en su propia carpeta.
- Primero se armó y se midió el motor, que la maqueta daba por no probado. Cabe: la imagen pesa 9,5 MB, con un tope de 10, y un pipeline entero tarda alrededor de un segundo en un PC.
- Laboratorio nuevo (`internal/web/static/entornos/nube-vm/`): la máquina Linux 6.8 de siempre con Git 2.47.3, curl, jq y un programa propio en Go que corre el pipeline, la infraestructura, las copias de la tienda y el proxy.
- El tablero, los artefactos y los avisos salen de lo que pasa en la máquina, no de una animación.
- Receta completa en `scripts/entorno-nube-vm/`.
- Color, icono, portada, inicio, radar, guía rápida y tarjeta en el panel.
- Interruptor `entorno-nube-vm`, apagado. Mientras tanto, quien administra puede abrir sus retos desde `/admin`.

## Diferencias con la maqueta, y por qué
- **`go` interpreta, no compila:** el compilador oficial no cabe en 10 MB. Las pruebas y la tienda corren de verdad, con un intérprete (yaegi), y «construir» comprueba y empaqueta.
- **Se escribe en la propia terminal**, como en Linux y Git reales: no hay una caja aparte con «Ejecutar».
- **En el teléfono el tablero es una pestaña**, no va encima: con el teclado abierto, la terminal se quedaba sin sitio.
- **«Archivos» es un editor**, con «Guardar» y «Guardar y correr». La maqueta solo enseñaba el archivo.
- **Cada etapa tiene 25 s** y una orden de la terminal se corta a los 30.
- **El SHA-256 es una suma, no una firma:** dice si el archivo cambió, no quién lo hizo.
- **La etapa `preparar` baja dependencias** (`go mod download`), no hace un `git checkout`.
- **El tráfico se mueve con órdenes** (`nexus-proxy`), no con botones.
- **Sin simulador:** si la máquina no arranca se puede reintentar, pero no hay otra forma de hacer el reto.
- **Marco del aula:** guía, botones y XP (10 por reto) son los del aula de siempre, no los dibujados. La página de la ruta no lleva la línea «Requisito previo», que el molde común no tiene.

## También cambió
- `linux-vm/maquina.js`, que comparten Linux, Git y Redes, sabe guardar archivos junto al borrador (`adjuntos`). Si un laboratorio no lo pide, todo sigue igual.

## Probado
- `node tests/entornos/nube-vm/probar.mjs`: los 40 retos, tecleados en la máquina. Cada uno aprueba con su solución y no sin hacer nada ni con los errores típicos (201 comprobaciones).
- Linux, Git y Redes reales, otra vez, porque comparten `maquina.js`.
- `go vet ./...` y `go test ./...`.
- Pantallas en Chrome, Firefox y WebKit: en la CI del PR (bloque `nube-` de `tests/ui/smoke.mjs`).

## Sin probar
- Un teléfono real: la descarga (unos 11 MB la primera vez), la memoria y la velocidad en un Android de gama baja.
- Un lector de pantalla real.

## Pendiente, fuera de este PR
- Encender `entorno-nube-vm` en el servidor, después de probarla en un teléfono.
- Etapa 40 (IA): en su propio PR.
