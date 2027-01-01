#!/bin/sh
# Arma la imagen de arranque (initramfs) de la terminal: Alpine minirootfs x86 + archivos propios.
# Uso: construir-imagen.sh ALPINE_TAR EXTRA_DIR SALIDA.cpio.gz
# Con QUITAR="sbin/apk lib/apk" se dejan fuera esas rutas de Alpine, para que la descarga pese menos.
set -eu
tar_alpine=$1; extra=$2; salida=$3
raiz=$(mktemp -d)
tar xzf "$tar_alpine" -C "$raiz"
# Algunas herramientas de descompresión guardan los enlaces de busybox como archivos con la ruta dentro:
# se vuelven a convertir en enlaces (siempre dentro de la carpeta temporal).
find "$raiz" -type f -size -100c | while read -r f; do
  destino=$(head -c 100 "$f")
  case "$destino" in /bin/*|/sbin/*|/usr/*|/lib/*) ;; *) continue ;; esac
  [ "$(wc -l < "$f")" -eq 0 ] || continue
  [ -e "$raiz$destino" ] || continue
  ln -sfn "$destino" "$f"
done
for q in ${QUITAR:-}; do rm -rf "${raiz:?}/${q:?}"; done
cp -a "$extra"/. "$raiz"/
# Usuario del alumno, sin contraseña (solo se entra con login -f desde la consola).
echo 'alumno:x:1000:1000:Alumno:/home/alumno:/bin/sh' >> "$raiz/etc/passwd"
echo 'alumno:x:1000:' >> "$raiz/etc/group"
echo 'alumno:!:20000:0:99999:7:::' >> "$raiz/etc/shadow"
chown -R 1000:1000 "$raiz/home/alumno"
chmod 755 "$raiz/home/alumno"
# git no guarda permisos de lectura: config/app.conf es solo del dueño, como en el simulador.
[ ! -f "$raiz/home/alumno/config/app.conf" ] || chmod 600 "$raiz/home/alumno/config/app.conf"
( cd "$raiz" && find . | LC_ALL=C sort | cpio -o -H newc --quiet --reproducible ) | gzip -9 -n > "$salida"
echo "Carpeta temporal: $raiz"
