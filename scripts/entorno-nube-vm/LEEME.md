# Receta del laboratorio de Nube (`entornos/nube-vm`)

Así se arma `internal/web/static/entornos/nube-vm/imagen-1.0.0/estado.zst` (9,5 MB). Es el Linux de
`scripts/entorno-linux-vm/` con Git, curl, jq y un programa propio en Go. Todo corre en tu máquina y nada se sube a
ningún servicio.

1. **Núcleo, Alpine y v86:** los pasos 1, 2 y 4 de `../entorno-linux-vm/LEEME.md`, sin cambios.
2. **Git 2.47.3:** el paso 2 de `../entorno-git-vm/LEEME.md`.
3. **Programas:** con las líneas `deb-src` de Ubuntu 24.04, `apt-get source --download-only jq curl`, y después
   `compilar-programas.sh FUENTES PROGRAMAS`. Lleva los parches de seguridad de Ubuntu.
4. **Raíz** (como root): `armar-raiz.sh PROGRAMAS git-2.47.3/git extra/`. También construye las versiones de la tienda
   que los retos encuentran ya publicadas.
5. **Imagen y estado:** con `bzImage` en `salida/`,

   ```sh
   QUITAR="sbin/apk lib/apk etc/apk usr/share/apk usr/lib/libapk.so.2.14.0 usr/lib/engines-3 usr/lib/ossl-modules usr/lib/libcrypto.so.3 usr/lib/libssl.so.3 lib/libcrypto.so.3 lib/libssl.so.3 usr/bin/ssl_client" \
     ../entorno-linux-vm/construir-imagen.sh ALPINE.tar.gz extra/ salida/initramfs.cpio.gz
   node ../entorno-linux-vm/guardar-estado.mjs CARPETA_V86 CARPETA_BIOS salida 'alumno@nube:~\$ '
   zstd -19 salida/estado.bin -o estado.zst
   ```

El tope es 10 MB (`TestEntornoNube`) y queda medio mega. Si cambias algo, sube la versión de la carpeta
(`imagen-1.0.1`) para que la caché no sirva la vieja.

## Cómo funciona dentro

Un solo programa (`programas/`) hace todos los papeles según el nombre con que se le llama:

- `go`: `run`, `test`, `vet`, `build` y `mod`. **No es el compilador oficial**, que no cabe: es el intérprete yaegi con
  la parte de la biblioteca estándar que usa la tienda. «Construir» comprueba el código y lo empaqueta.
- `nexus-ci`: lee `.nexus-ci.yml` y corre sus etapas de verdad, con caché, secretos y artefactos. Cada etapa tiene 25 s.
- `nexus-iac`: compara `infra.yml` con lo que hay en la máquina (`plan`) y lo cambia (`apply`).
- `nexus-servicio` y `nexus-proxy`: las copias de la tienda (`:8081` azul, `:8082` verde) y quien reparte desde `:8080`.
- `nexus-trafico` y `nexus-slo`: mandan peticiones de verdad, de una en una, y sacan las cuentas del registro del proxy.
- `nexus-estado` y `nexus-guardar`: lo que lee y escribe la página.

`escenas.js` deja cada reto en su situación sobre el mismo estado. No hay una imagen por reto. No hay contenedores,
Kubernetes, cuentas de nube ni salida a internet.

## Probar

`PARTE=1/4 node --liftoff-only tests/entornos/nube-vm/probar.mjs` (y 2/4, 3/4, 4/4) teclea los 40 retos dentro de la
máquina. `RETO=NUBE-5.2.1` corre uno solo y `VER=1` enseña la terminal. `soluciones.json` guarda cada solución.
