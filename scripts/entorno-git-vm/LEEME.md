# Receta de la terminal con Git real (`entornos/git-vm`)

Así se arma `internal/web/static/entornos/git-vm/imagen-git-1.0.0/estado.zst`. Es el mismo Linux de
`scripts/entorno-linux-vm/` con Git dentro; todo corre en tu máquina y nada se sube a ningún servicio.

1. **Núcleo, Alpine y v86:** los pasos 1, 2 y 4 de `../entorno-linux-vm/LEEME.md` (mismas versiones).
2. **Git 2.47.3:** baja las etiquetas `v2.47.3` de `github.com/git/git` y `v1.3.1` de `github.com/madler/zlib`, y
   `compilar-git.sh zlib-1.3.1 git-2.47.3` (con `gcc-multilib`). Sale un solo archivo de 3,9 MB.
3. **Raíz:** `armar-raiz.sh git-2.47.3/git extra/` junta `../entorno-linux-vm/raiz/`, `raiz/` y Git; después
   `../entorno-linux-vm/construir-imagen.sh ALPINE.tar.gz extra/ salida/initramfs.cpio.gz`.
4. **Estado:** con `bzImage` en `salida/`,
   `node ../entorno-linux-vm/guardar-estado.mjs CARPETA_V86 CARPETA_BIOS salida 'alumno@nexus:~/proyecto\$ '`
   y `zstd -19 salida/estado.bin -o estado.zst`.

Si cambias algo de `raiz/`, sube la versión de la carpeta (`imagen-git-1.0.1`) para que la caché no sirva la vieja.

## Cómo funciona dentro

- `/usr/local/bin/git` llama al Git de verdad y apunta en `/var/lib/nexus/ordenes` las órdenes que funcionaron.
- `nexus-estado` cuenta el repositorio entero; `repositorio.js` lo convierte en la misma forma que da el simulador,
  y así valen los mismos 48 validadores de `entornos/git/comprobar.js`. No hay un segundo juego de reglas.
- `repositorio.js` también siembra el escenario del reto con `git fast-import`. Cada commit queda además como
  `refs/cN`, para que `git cherry-pick c3` funcione como dice la guía.
- `https://github.com/nexus/…` apunta a `/srv/remotos/equipo/` (`insteadOf` en `/etc/gitconfig`): no hay internet.
- `nexus-propuestas` compara cada rama publicada con `main` y la une en el servidor.

## Probar

`PARTE=1/3 node tests/entornos/git-vm/probar.mjs` (y 2/3, 3/3) teclea los 48 retos dentro de la máquina.
