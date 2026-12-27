# Receta de la terminal Linux real (`entornos/linux-vm`)

Así se arma `internal/web/static/entornos/linux-vm/imagen-1.0.0/estado.zst`, el estado guardado que descarga
el alumno. Todo corre en tu máquina; nada se sube a ningún servicio.

1. **Núcleo de 32 bits (Linux 6.8):** con el código de Ubuntu (`apt install linux-source-6.8.0`, versión 6.8.0-163.163):
   `make ARCH=i386 tinyconfig`, `scripts/kconfig/merge_config.sh -m .config nucleo.fragmento`,
   `make ARCH=i386 olddefconfig` y `make ARCH=i386 bzImage` (unos 1,3 MB, sin módulos ni red de verdad).
2. **Alpine 3.21.10 x86:** `alpine-minirootfs-3.21.10-x86.tar.gz` de `github.com/alpinelinux/docker-alpine`
   (rama `v3.21`, carpeta `x86`; comprueba su sha512 con `checksums.sha512`).
3. **Imagen de arranque:** `construir-imagen.sh ALPINE.tar.gz raiz/ initramfs.cpio.gz` copia `raiz/`
   (arranque, usuario `alumno`, archivos de los retos y el agente de revisión) encima de Alpine.
4. **Estado guardado:** `node guardar-estado.mjs CARPETA_V86 CARPETA_BIOS CARPETA_SALIDA` arranca la máquina con
   v86 0.5.530 (npm `v86`) y SeaBIOS (`bios/seabios.bin` de `github.com/copy/v86`), espera la consola y el
   agente, y guarda `estado.bin`. Después: `zstd -19 estado.bin -o estado.zst`.

Si cambias algo de `raiz/` o del núcleo, sube la versión de la carpeta (`imagen-1.0.1`) para que la caché del
navegador no sirva la vieja. El estado solo vale con la misma versión de v86.

## Cómo funciona dentro

- `ttyS0` es la consola del alumno (`getty` → `login -f alumno`, sin contraseña).
- `ttyS1` es un canal oculto: `nexus-agente` recibe `ID ORDEN` y responde `ID CODIGO SALIDA_EN_BASE64`. La
  página lo usa para revisar el reto, leer el historial (`.ash_history`), poner la hora y el tamaño de la terminal.
- Memoria de la máquina: 96 MB (v86 coloca la imagen de arranque en los 64 MB; con menos no arranca, y con 72 MB
  el estado pesa el doble).

## Licencias

Ver `internal/web/static/entornos/linux-vm/imagen-1.0.0/LICENCIAS.md`.
