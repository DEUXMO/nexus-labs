#!/bin/sh
# Junta los archivos de la terminal Linux, los de Nube y los programas compilados en una sola carpeta, lista para
# ../entorno-linux-vm/construir-imagen.sh.   Uso: armar-raiz.sh PROGRAMAS GIT SALIDA   (correr como root)
#   PROGRAMAS  lo que dejó compilar-programas.sh     GIT  el git de ../entorno-git-vm/compilar-git.sh
set -eu
aqui=$(cd "$(dirname "$0")" && pwd); programas=$(cd "$1" && pwd); git=$2; salida=$3
mkdir "$salida"; salida=$(cd "$salida" && pwd)
cp -a "$aqui/../entorno-linux-vm/raiz/." "$salida/"
rm -rf "$salida/home/alumno"
cp -a "$aqui/raiz/." "$salida/"
sed -i 's|^hostname .*|hostname nube\nip link set lo up|; s|^exec /sbin/init|/usr/local/sbin/nexus-preparar\nexec /sbin/init|' "$salida/init"
# Go busca cada dependencia en una carpeta con su versión; aquí va sin «@», que el Go del repositorio no acepta.
mv "$salida/srv/modulos/nexus.test/moneda" "$salida/srv/modulos/nexus.test/moneda@v1.0.0"
mkdir -p "$salida/usr/bin" "$salida/usr/local/bin" "$salida/usr/libexec/git-core" "$salida/usr/share/git-core/templates" \
  "$salida/srv/paquetes" "$salida/srv/almacen/paquetes" "$salida/var/log/nube" "$salida/var/lib/nexus/ediciones" "$salida/run/nube" "$salida/etc/nexus"
install -m 755 "$git" "$salida/usr/bin/git"
for n in git git-upload-pack git-receive-pack; do ln -s ../../bin/git "$salida/usr/libexec/git-core/$n"; done
for p in curl jq; do install -m 755 "$programas/$p" "$salida/usr/bin/$p"; done
install -m 4755 "$programas/sudo" "$salida/usr/bin/sudo"
install -m 755 "$programas/nexus-386" "$salida/usr/local/bin/go"
for n in nexus-ci nexus-iac nexus-servicio nexus-proxy nexus-slo nexus-trafico nexus-publicar nexus-estado nexus-guardar; do ln -s go "$salida/usr/local/bin/$n"; done
chmod 755 "$salida"/usr/local/sbin/*
find "$salida" -name .keep -delete

# Las pruebas de verdad, por si alguien cambia las suyas para que pasen.
install -D -m 644 "$aqui/raiz/home/alumno/envio_test.go" "$salida/usr/share/nube/envio_test.go"

# Las versiones de la tienda que ya están publicadas: la de siempre, dos buenas y una con un fallo de verdad.
t=$(mktemp -d); cp -a "$aqui/raiz/home/alumno/." "$t/"
version() { # versión
  (cd "$t" && GOMODCACHE="$salida/srv/modulos" "$programas/nexus-amd64" go build -ldflags "-X main.version=$1" -o "$salida/srv/paquetes/tienda-$1" ./cmd/tienda)
}
version v1.4; version v1.5; version v1.7
# v1.6: a los socios les busca un cupón que nadie cargó.
sed -i 's|^\t\ttotal, _ := strconv|\t\tif r.URL.Query().Get("socio") == "si" {\n\t\t\tresponder(w, 500, `{"error":"no hay cupones para socios"}`)\n\t\t\treturn\n\t\t}\n&|' "$t/cmd/tienda/main.go"
version v1.6
rm -r "$t"
chmod 1777 "$salida/run/nube" "$salida/var/log/nube" "$salida/srv/almacen/paquetes"
chmod 777 "$salida/srv/almacen"
