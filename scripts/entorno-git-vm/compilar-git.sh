#!/bin/sh
# Compila Git de 32 bits, en un solo archivo y sin red.   Uso: compilar-git.sh CARPETA_ZLIB CARPETA_GIT
# Necesita gcc-multilib. Deja el programa en CARPETA_GIT/git.
set -eu
zlib=$(cd "$1" && pwd); git=$(cd "$2" && pwd)
cd "$zlib"
CFLAGS="-m32 -march=i686 -Os" ./configure --static --prefix="$zlib/listo"
make libz.a install
cd "$git"
echo 2.47.3 > version
make CC="gcc -m32 -march=i686" CFLAGS="-Os -ffunction-sections -fdata-sections -fno-asynchronous-unwind-tables" \
  LDFLAGS="-static -s -Wl,--gc-sections" ZLIB_PATH="$zlib/listo" NO_OPENSSL=1 NO_CURL=1 NO_EXPAT=1 NO_GETTEXT=1 \
  NO_PERL=1 NO_PYTHON=1 NO_TCLTK=1 NO_ICONV=1 NO_REGEX=1 NO_IPV6=1 prefix=/usr git
./git --version
