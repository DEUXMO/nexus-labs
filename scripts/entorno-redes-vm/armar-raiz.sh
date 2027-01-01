#!/bin/sh
# Junta los archivos de la terminal Linux, los de Redes y los programas compilados en una sola carpeta, lista para
# ../entorno-linux-vm/construir-imagen.sh.   Uso: armar-raiz.sh PROGRAMAS SALIDA   (correr como root)
set -eu
aqui=$(cd "$(dirname "$0")" && pwd); programas=$1; salida=$2
mkdir "$salida"
cp -a "$aqui/../entorno-linux-vm/raiz/." "$salida/"
rm -rf "$salida/home/alumno"
cp -a "$aqui/raiz/." "$salida/"
sed -i 's/^hostname .*/hostname redes/; s|^exec /sbin/init|/usr/local/sbin/nexus-red\nexec /sbin/init|' "$salida/init"
mkdir -p "$salida/usr/sbin" "$salida/usr/bin" "$salida/var/log/nginx" "$salida/run"
for p in ip bridge ss tcpdump dnsmasq nginx; do install -m 755 "$programas/$p" "$salida/usr/sbin/$p"; done
for p in curl openssl; do install -m 755 "$programas/$p" "$salida/usr/bin/$p"; done
install -m 755 "$programas/xtables-legacy-multi" "$salida/usr/sbin/"
for n in iptables iptables-save iptables-restore; do ln -s xtables-legacy-multi "$salida/usr/sbin/$n"; done
install -m 4755 "$programas/sudo" "$salida/usr/bin/sudo"
chmod 755 "$salida"/usr/local/sbin/*
find "$salida" -name .keep -delete
"$aqui/certificados.sh" "$salida"
