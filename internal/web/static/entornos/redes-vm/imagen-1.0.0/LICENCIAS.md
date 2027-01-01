# Qué hay dentro de `estado.zst` y sus licencias

`estado.zst` es la memoria de una máquina ya arrancada. Contiene:

- **Linux 6.8.12** (GPL-2.0), del paquete `linux-source-6.8.0` de Ubuntu (versión 6.8.0-163.163), compilado con
  `scripts/entorno-linux-vm/nucleo.fragmento` y `scripts/entorno-redes-vm/nucleo-redes.fragmento`.
- **Alpine Linux 3.21.10 minirootfs x86** (BusyBox GPL-2.0, musl MIT, OpenSSL 3.3 Apache-2.0, zlib y otros); el código
  de cada paquete está en `https://gitlab.alpinelinux.org/alpine/aports` para la versión 3.21.
- Programas compilados de los paquetes de código de Ubuntu 24.04, con sus parches:
  - **iproute2 6.1.0** (GPL-2.0-or-later) con **libmnl 1.0.5** (LGPL-2.1-or-later)
  - **iptables 1.8.10** (GPL-2.0)
  - **tcpdump 4.99.4** y **libpcap 1.10.4** (BSD-3-Clause)
  - **dnsmasq 2.91** (GPL-2.0 o GPL-3.0)
  - **nginx 1.24.0** (BSD-2-Clause)
  - **curl 8.5.0** (licencia curl)
  - **openssl 3.0.13**, solo el programa (Apache-2.0)
- Archivos propios de NEXUS LABS (`scripts/entorno-redes-vm/raiz/`, `sudo.c` y `scripts/entorno-linux-vm/raiz/`).

Por la GPL y la LGPL, quien reciba esta imagen tiene derecho a su código fuente y a rehacerla con otra versión de esas
bibliotecas: los orígenes de arriba lo dan, y la receta completa está en `scripts/entorno-redes-vm/LEEME.md`.

El emulador, SeaBIOS y xterm.js son los de `entornos/linux-vm/`, con sus licencias.
