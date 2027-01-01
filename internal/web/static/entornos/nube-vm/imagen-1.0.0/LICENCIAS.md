# Qué hay dentro de `estado.zst` y sus licencias

`estado.zst` es la memoria de una máquina ya arrancada. Contiene:

- **Linux 6.8.12** (GPL-2.0), del paquete `linux-source-6.8.0` de Ubuntu (versión 6.8.0-163.163), compilado con
  `scripts/entorno-linux-vm/nucleo.fragmento`.
- **Alpine Linux 3.21.10 minirootfs x86** (BusyBox GPL-2.0, musl MIT, zlib y otros); el código de cada paquete está en
  `https://gitlab.alpinelinux.org/alpine/aports` para la versión 3.21.
- **Git 2.47.3** (GPL-2.0), compilado con la receta de `scripts/entorno-git-vm/`.
- Programas compilados de los paquetes de código de Ubuntu 24.04, con sus parches: **jq 1.7.1** (MIT, con partes ICU y
  BSD) y **curl 8.5.0** (licencia curl). Van enlazados con **glibc** (LGPL-2.1-or-later).
- Un solo programa en Go, `scripts/entorno-nube-vm/programas/`, propio de NEXUS LABS, que lleva dentro:
  - la biblioteca estándar de **Go** (BSD-3-Clause)
  - **yaegi 0.16.3**, el intérprete de Go de Traefik (Apache-2.0)
  - **yaml.v3 3.0.1** (MIT y Apache-2.0)
- Archivos propios de NEXUS LABS (`scripts/entorno-nube-vm/raiz/`, `scripts/entorno-linux-vm/raiz/` y
  `scripts/entorno-redes-vm/sudo.c`).

Por la GPL y la LGPL, quien reciba esta imagen tiene derecho a su código fuente y a rehacerla con otra versión de esas
bibliotecas: los orígenes de arriba lo dan, y la receta completa está en `scripts/entorno-nube-vm/LEEME.md`.

El emulador, SeaBIOS y xterm.js son los de `entornos/linux-vm/`, con sus licencias.
