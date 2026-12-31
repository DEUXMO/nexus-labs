# Qué hay dentro de `estado.zst` y sus licencias

`estado.zst` es la memoria de una máquina ya arrancada. Contiene:

- **Linux 6.8.12** (GPL-2.0), del paquete `linux-source-6.8.0` de Ubuntu (versión 6.8.0-163.163), compilado con
  `scripts/entorno-linux-vm/nucleo.fragmento`.
- **Alpine Linux 3.21.10 minirootfs x86** (BusyBox GPL-2.0, musl MIT, apk-tools GPL-2.0 y otros); el código de cada
  paquete está en `https://gitlab.alpinelinux.org/alpine/aports` para la versión 3.21.
- **Git 2.47.3** (GPL-2.0), de `https://github.com/git/git` (etiqueta `v2.47.3`), sin cambios, enlazado con
  **zlib 1.3.1** (licencia zlib) y con la **glibc 2.39** de Ubuntu 24.04 (LGPL-2.1; código en el paquete `glibc`).
- Archivos propios de NEXUS LABS (`scripts/entorno-git-vm/raiz/` y `scripts/entorno-linux-vm/raiz/`).

Por la GPL y la LGPL, quien reciba esta imagen tiene derecho a su código fuente y a rehacerla con otra versión de
esas bibliotecas: los orígenes de arriba lo dan, y la receta completa está en `scripts/entorno-git-vm/LEEME.md`.

El emulador, SeaBIOS y xterm.js son los de `entornos/linux-vm/`, con sus licencias.
