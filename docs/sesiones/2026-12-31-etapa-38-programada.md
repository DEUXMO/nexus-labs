# Sesión 2026-12-31 · Etapa 38 programada: ruta Redes y Protocolos

## Qué se hizo
- Ruta 10 `redes` con 10 niveles y 40 retos (`internal/contenido/redes/`), en su propia carpeta.
- Laboratorio nuevo (`internal/web/static/entornos/redes-vm/`): una máquina Linux 6.8 en el navegador con cuatro equipos (`casa`, `router`, `internet`, `web`) y los programas de verdad: `ip`, `iptables`, `tcpdump`, `traceroute`, nginx, dnsmasq, curl y openssl. La imagen pesa 6,9 MB, con un tope de 10.
- El mapa, las rutas, las reglas y los paquetes salen de lo que dice la máquina, no de una animación.
- Receta completa en `scripts/entorno-redes-vm/`.
- Color, icono, portada, inicio, radar, guía rápida y tarjeta en el panel. La portada ya dice `10` y no `010`.
- Interruptor `entorno-redes-vm`, apagado. Mientras tanto, **quien administra puede abrir sus retos** desde `/admin` («Probarlo en un reto»): así se prueba en un teléfono antes de encenderla.

## Diferencias con la maqueta, y por qué
- **Una orden puede tardar 15 s, no 10:** un `ping -c 3` sin respuesta tarda unos 12, y es justo lo que enseña RED-5.
- **Se escribe en la propia terminal**, como en Linux y Git reales: no hay una caja aparte con «Ejecutar».
- **En el teléfono el mapa es una pestaña**, no va encima: con el teclado abierto, la terminal se quedaba sin sitio.
- **«Contadores NAT» se llama «Reglas»** porque también enseña el cortafuegos.
- **Una ruta más en `web`:** la maqueta no la tenía y, sin ella, el NAT no basta para que la respuesta vuelva.
- **Mensajes de error:** los de la terminal son los de Linux, en inglés. Debajo se explican en español.
- **Sin simulador:** si la máquina no arranca se puede reintentar, pero no hay otra forma de hacer el reto.
- **Marco del aula:** guía, botones y XP (10 por reto) son los del aula de siempre, no los dibujados.

## Probado
- `node tests/entornos/redes-vm/probar.mjs`: los 40 retos, tecleados en la máquina. Cada uno aprueba con su solución y no sin hacer nada ni con los errores típicos (164 comprobaciones).
- `go vet ./...` y `go test ./...`.
- Pantallas en Chrome, Firefox y WebKit: en la CI del PR (bloque `redes-` de `tests/ui/smoke.mjs`).

## Sin probar
- Un teléfono real: la descarga, la memoria (unos 190 MB) y la velocidad en un Android de gama baja.
- Un lector de pantalla real.

## Pendiente, fuera de este PR
- Encender `entorno-redes-vm` en el servidor, después de probarla en un teléfono.
- Etapas 39 (Nube) y 40 (IA): cada una en su propio PR.
