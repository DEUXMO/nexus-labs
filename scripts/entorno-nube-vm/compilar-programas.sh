#!/bin/sh
# Compila los programas de 32 bits de la máquina de Nube.
# Uso: compilar-programas.sh FUENTES SALIDA
#   FUENTES  carpeta donde «apt-get source --download-only jq curl» dejó los paquetes (ver LEEME.md)
# Necesita Go, gcc-multilib, patch, autoconf, automake y libtool. Go baja de proxy.golang.org yaegi y yaml.v3, con las sumas de programas/go.sum.
set -eu
aqui=$(cd "$(dirname "$0")" && pwd); fuentes=$(cd "$1" && pwd)
mkdir -p "$2"; salida=$(cd "$2" && pwd); obra=$(mktemp -d)
n=$(nproc)

# ---------- Los programas propios, en Go ----------
cp -r "$aqui/programas" "$obra/programas"; cd "$obra/programas"
# La parte de la biblioteca de Go que entiende el intérprete: se copia de yaegi, solo los paquetes que usa la tienda.
go mod download
de=$(go list -m -f '{{.Dir}}' github.com/traefik/yaegi)/stdlib
mkdir simbolos
printf '// Package simbolos sale de yaegi/stdlib.\npackage simbolos\n\nimport "reflect"\n\nvar Symbols = map[string]map[string]reflect.Value{}\n' > simbolos/simbolos.go
for p in bytes encoding_json errors fmt io log math math_rand net_http os sort strconv strings sync time; do
  sed 's/^package stdlib/package simbolos/; /^\/\/go:build/d' "$de/go1_22_$p.go" > "simbolos/$p.go"
done
sed 's/^package stdlib/package simbolos/' "$de/restricted.go" > simbolos/restringido.go
for a in 386 amd64; do CGO_ENABLED=0 GOARCH=$a go build -tags nethttpomithttp2 -trimpath -buildvcs=false -ldflags='-s -w' -o "$salida/nexus-$a" .; done

# ---------- jq y curl ----------
sacar() { # paquete: lo descomprime con los parches de Ubuntu, que arreglan los fallos de seguridad
  cd "$obra"; mkdir "$1" "$1-debian"
  tar -xf "$(ls "$fuentes/$1"_*.orig.tar.[gx]z | head -1)" -C "$1" --strip-components=1
  tar -xf "$(ls "$fuentes/$1"_*.debian.tar.xz)" -C "$1-debian"
  cd "$1"
  grep -v '^ *#' "../$1-debian/debian/patches/series" | while read -r p _; do [ -z "$p" ] || patch -s -p1 < "../$1-debian/debian/patches/$p"; done
}
conf="--build=x86_64-linux-gnu --host=i686-linux-gnu --disable-shared --enable-static"
export CC="gcc -m32 -march=i686" CFLAGS="-Os -ffunction-sections -fdata-sections" LDFLAGS="-static -s -Wl,--gc-sections"
sacar jq
[ -x configure ] || autoreconf -i >/dev/null 2>&1
./configure $conf --without-oniguruma --disable-docs --enable-all-static >/dev/null
make src/builtin.inc src/config_opts.inc src/version.h >/dev/null
make -j"$n" jq >/dev/null 2>&1
cp jq "$salida/jq"
sacar curl
./configure $conf --without-ssl --without-zlib --without-libpsl --without-brotli --without-zstd --without-libidn2 --without-nghttp2 \
  --disable-ldap --disable-ftp --disable-file --disable-dict --disable-telnet --disable-tftp --disable-pop3 --disable-imap --disable-smtp \
  --disable-gopher --disable-rtsp --disable-mqtt --disable-smb --disable-ntlm --disable-manual --disable-unix-sockets --disable-alt-svc \
  --disable-websockets --disable-threaded-resolver >/dev/null
make -j"$n" LDFLAGS="-all-static -s -Wl,--gc-sections" >/dev/null 2>&1
cp src/curl "$salida/curl"
gcc -m32 -march=i686 -Os -static -s "$aqui/../entorno-redes-vm/sudo.c" -o "$salida/sudo"
strip "$salida/jq" "$salida/curl" "$salida/sudo"
ls -la "$salida"
