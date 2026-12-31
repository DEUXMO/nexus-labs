#!/bin/sh
# Junta los archivos de la terminal Linux, los de Git y el programa git ya compilado en una sola carpeta,
# lista para ../entorno-linux-vm/construir-imagen.sh.   Uso: armar-raiz.sh GIT_COMPILADO SALIDA
set -eu
aqui=$(cd "$(dirname "$0")" && pwd); git=$1; salida=$2
mkdir "$salida"
cp -a "$aqui/../entorno-linux-vm/raiz/." "$salida/"
rm -rf "$salida/home/alumno"
cp -a "$aqui/raiz/." "$salida/"
find "$salida" -name .keep -delete
sed -i 's/^hostname .*/hostname nexus/' "$salida/init"
install -D -m 755 "$git" "$salida/usr/bin/git"
# Git se llama a sí mismo desde aquí: así no pasa por /usr/local/bin/git, que apunta lo que escribe el alumno.
mkdir -p "$salida/usr/libexec/git-core" "$salida/usr/share/git-core/templates"
for n in git git-upload-pack git-receive-pack git-upload-archive; do ln -s ../../bin/git "$salida/usr/libexec/git-core/$n"; done
