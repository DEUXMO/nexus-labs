# 2026-12-27 · Prototipo: la terminal Linux de verdad en el navegador del alumno

Prototipo pedido por el dueño: una terminal Linux «como si fuera real» que corra con los recursos del teléfono del
alumno, sin gastar servidor. Queda **apagado** detrás del interruptor `entorno-linux-vm`.

- **Qué había:** la terminal Linux de los retos es un simulador escrito a mano (`entornos/linux/linux-sim.js`).
- **Qué añade:** `entornos/linux-vm/`. v86 0.5.530 (BSD-2) emula un PC de 32 bits en WebAssembly y arranca
  Alpine 3.21 con un núcleo Linux 6.8 propio de 1,3 MB, desde un estado ya arrancado (`imagen-1.0.0/estado.zst`).
  xterm.js 6.0.0 (MIT) dibuja la terminal; en el teléfono hay botones para Tab, Ctrl+C y flechas.
- **Cómo revisa:** un segundo puerto serie oculto corre comandos como root dentro de la máquina
  (`comprobar-vm.js`): mira si existe la carpeta, si el archivo es igual, en qué carpeta quedó la consola o qué
  hay en el historial. Lo guardado por el alumno es su historial, que se repite al volver al reto.
- **Qué retos:** con el interruptor encendido, solo LIN-1 y LIN-2 (8 retos) se abren en la terminal real; el
  resto sigue en el simulador.
- **Peso:** unos 5,6 MB la primera vez (estado 4,8 MB + v86 0,6 MB + xterm.js 0,13 MB), luego desde la caché.
- **Arranque:** el estado se restaura en ~0,13 s en un servidor de 4 núcleos (arrancar desde cero tarda ~2 s).
  Memoria: ~170 MB (la máquina tiene 96 MB).
- **Lo que no hay:** internet dentro de la máquina, `apk add`, ser root (`su`), 64 bits. `df /` no encuentra el
  disco (no hay disco: todo vive en memoria). Los estilos de xterm.js se copian a hojas construidas porque la CSP
  bloquea los `<style>`.

**Probado:** `make check` y `node tests/entornos/linux-vm/probar.mjs` (8 soluciones aprueban, 8 iniciales no,
el historial se repite) con la misma máquina en Node. **Sin probar:** en un navegador real y en un teléfono (este
entorno no tenía navegador).

**Cómo deshacerlo:** dejar el interruptor apagado o revertir el PR. Receta y licencias:
`scripts/entorno-linux-vm/LEEME.md`.
