# Receta del laboratorio de Redes (`entornos/redes-vm`)

Así se arma `internal/web/static/entornos/redes-vm/imagen-1.0.0/estado.zst` (6,9 MB). Es el Linux de
`scripts/entorno-linux-vm/` con cuatro equipos dentro (`ip netns`) y programas de red de verdad. Todo corre en tu
máquina y nada se sube a ningún servicio.

1. **Núcleo:** el paso 1 de `../entorno-linux-vm/LEEME.md` (`linux-source-6.8.0`, 6.8.0-163.163), añadiendo
   `nucleo-redes.fragmento` al final de `nucleo.fragmento`.
2. **Alpine y v86:** los pasos 2 y 4 de esa misma receta (Alpine 3.21.10 x86; v86 0.5.530, que ya está en
   `entornos/linux-vm/emulador-0.5.530/`). Descomprime también el minirootfs en una carpeta: hacen falta sus bibliotecas.
3. **Programas:** con las líneas `deb-src` de Ubuntu 24.04,
   `apt-get source --download-only musl openssl libmnl libpcap tcpdump iproute2 iptables curl dnsmasq nginx`,
   y después `compilar-programas.sh FUENTES ALPINE PROGRAMAS`. Lleva los parches de seguridad de Ubuntu.
4. **Raíz** (como root): `armar-raiz.sh PROGRAMAS extra/`. Junta los archivos de `raiz/` y crea los certificados de
   práctica. Las llaves se generan cada vez (`certificados.sh`) y no están en el repositorio.
5. **Imagen y estado:** con `bzImage` en `salida/`,

   ```sh
   QUITAR="sbin/ip sbin/apk lib/apk etc/apk usr/share/apk usr/lib/libapk.so.2.14.0 usr/lib/engines-3 usr/lib/ossl-modules" \
     ../entorno-linux-vm/construir-imagen.sh ALPINE.tar.gz extra/ salida/initramfs.cpio.gz
   node ../entorno-linux-vm/guardar-estado.mjs CARPETA_V86 CARPETA_BIOS salida 'alumno@redes:~\$ '
   zstd -19 salida/estado.bin -o estado.zst
   ```

El tope es 10 MB (`TestEntornoRedes`). Si cambias algo, sube la versión de la carpeta (`imagen-1.0.1`) para que la
caché no sirva la vieja.

## Cómo funciona dentro

- `nexus-red` arma la red al arrancar, antes de guardar el estado: `casa` (10.10.0.2), `router` (10.10.0.1 y
  198.51.100.2), `internet` (198.51.100.1 y 203.0.113.1) y `web` (203.0.113.10, con nginx y dnsmasq). Son direcciones
  privadas y de documentación; no hay salida a internet.
- `escenas.js` pone la avería de cada reto sobre ese estado. No hay una imagen por reto.
- `nexus-mapa` escribe direcciones, rutas, reenvío y reglas; `mapa.js` las convierte en el dibujo y las tablas.
- `sudo.c` es un `sudo` de una sola función: el de verdad no cabía y aquí no hay contraseñas. Solo sirve dentro de esta
  máquina de juguete.

## Probar

`PARTE=1/4 node tests/entornos/redes-vm/probar.mjs` (y 2/4, 3/4, 4/4) teclea los 40 retos dentro de la máquina.
`RETO=RED-5.2.1` corre uno solo y `VER=1` enseña la terminal.
