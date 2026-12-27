# Qué hay dentro de `estado.zst` y sus licencias

`estado.zst` es la memoria de una máquina ya arrancada. Contiene:

- **Linux 6.8.12** (GPL-2.0), compilado del paquete `linux-source-6.8.0` de Ubuntu (versión 6.8.0-163.163)
  con `scripts/entorno-linux-vm/nucleo.fragmento`. El código fuente completo está en ese paquete de Ubuntu.
- **Alpine Linux 3.21.10 minirootfs x86** (BusyBox GPL-2.0, musl MIT, apk-tools GPL-2.0 y otros); el código de
  cada paquete está en `https://gitlab.alpinelinux.org/alpine/aports` para la versión 3.21.
- Archivos propios de NEXUS LABS (`scripts/entorno-linux-vm/raiz/`).

Por la GPL, quien reciba esta imagen tiene derecho a su código fuente: los dos orígenes de arriba lo dan, y la
receta para reconstruirla está en `scripts/entorno-linux-vm/LEEME.md`.

Junto a la página también se sirven:

- `emulador-0.5.530/`: v86 0.5.530 (BSD-2-Clause, `LICENSE`) y SeaBIOS (LGPL-3.0, `COPYING.LESSER`).
- `xterm-6.0.0/`: xterm.js 6.0.0 y @xterm/addon-fit 0.11.0 (MIT, `LICENSE`).
