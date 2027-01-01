#!/bin/sh
# Compila para Alpine (32 bits, musl) los programas de red de los cuatro equipos, sin descargar nada.
# Uso: compilar-programas.sh FUENTES ALPINE SALIDA
#   FUENTES  carpeta donde «apt-get source --download-only» dejó los paquetes (ver LEEME.md)
#   ALPINE   el minirootfs de Alpine ya descomprimido: sus bibliotecas son las que usará cada programa
# Necesita clang, lld, libclang-rt-18-dev, flex, bison y patch. No hace falta gcc-multilib.
set -eu
aqui=$(cd "$(dirname "$0")" && pwd); fuentes=$(cd "$1" && pwd); alpine=$(cd "$2" && pwd)
mkdir -p "$3"; salida=$(cd "$3" && pwd)
obra=$salida/obra; sis=$obra/sis; usr=$sis/usr
mkdir -p "$usr/lib" "$usr/include"

cat > "$obra/cc" <<FIN
#!/bin/sh
exec clang --target=i686-linux-musl -march=i686 --sysroot=$sis -rtlib=compiler-rt -unwindlib=none -fuse-ld=lld -Wno-unused-command-line-argument "\$@"
FIN
chmod 755 "$obra/cc"
export CC="$obra/cc" AR=llvm-ar RANLIB=llvm-ranlib PKG_CONFIG=false
n=$(nproc)

# Saca un paquete y le pone los parches de Ubuntu, que son los que arreglan los fallos de seguridad.
sacar() { # paquete
  cd "$obra"
  mkdir "$1" "$1-debian"
  tar -xf "$(ls "$fuentes/$1"_*.orig.tar.*[zg]2* "$fuentes/$1"_*.orig.tar.[gx]z 2>/dev/null | head -1)" -C "$1" --strip-components=1
  tar -xf "$(ls "$fuentes/$1"_*.debian.tar.xz)" -C "$1-debian"
  cd "$1"
  if [ -f "../$1-debian/debian/patches/series" ]; then
    grep -v '^ *#' "../$1-debian/debian/patches/series" | while read -r p _; do [ -z "$p" ] || patch -s -p1 < "../$1-debian/debian/patches/$p"; done
  fi
}

# La base: cabeceras y arranque de musl, las cabeceras del núcleo y las bibliotecas de Alpine.
sacar musl
CFLAGS=-Os ./configure --target=i686 --prefix=/usr >/dev/null
make DESTDIR="$sis" install-headers >/dev/null
make lib/crt1.o lib/Scrt1.o lib/rcrt1.o lib/crti.o lib/crtn.o >/dev/null
cp lib/*crt*.o "$usr/lib/"
for l in m pthread rt dl util crypt resolv; do printf '!<arch>\n' > "$usr/lib/lib$l.a"; done # musl lo trae todo en libc
cp -r /usr/include/linux /usr/include/asm-generic /usr/include/mtd "$usr/include/"
cp -rL /usr/include/x86_64-linux-gnu/asm "$usr/include/asm"
cp "$alpine/lib/ld-musl-i386.so.1" "$usr/lib/libc.so"
cp "$alpine/usr/lib/libssl.so.3" "$usr/lib/libssl.so"
cp "$alpine/usr/lib/libcrypto.so.3" "$usr/lib/libcrypto.so"
cp "$alpine/usr/lib/libz.so.1" "$usr/lib/libz.so" 2>/dev/null || cp "$alpine/lib/libz.so.1" "$usr/lib/libz.so"
conf="--host=i686-linux-musl --prefix=/usr"

# openssl: solo el programa; las bibliotecas son las de Alpine.
sacar openssl
CC="$obra/cc" perl ./Configure linux-generic32 shared no-asm no-tests no-engine no-legacy no-srp no-cms no-ts no-ocsp no-ct no-cmp --prefix=/usr --openssldir=/etc/ssl >/dev/null
make -j"$n" build_generated >/dev/null
cp -r include/openssl "$usr/include/"
# Su libcrypto solo sirve para enlazar (le faltan atómicas de 64 bits): en la máquina usa la de Alpine.
make -j"$n" LDFLAGS='-s -Wl,--allow-shlib-undefined' apps/openssl >/dev/null

sacar libmnl
./configure $conf --disable-shared --enable-static CFLAGS=-Os >/dev/null
make -j"$n" >/dev/null; make DESTDIR="$sis" install >/dev/null

sacar libpcap
./configure $conf --with-pcap=linux --without-libnl --disable-usb --disable-netmap --disable-bluetooth --disable-dbus --disable-rdma --disable-shared CFLAGS=-Os >/dev/null
make -j"$n" libpcap.a >/dev/null; cp libpcap.a "$usr/lib/"; cp pcap.h "$usr/include/"; cp -r pcap "$usr/include/"

sacar tcpdump
./configure $conf --without-crypto --without-smi --without-cap-ng --disable-smb CFLAGS=-Os LDFLAGS=-s PCAP_CONFIG=/bin/false ac_cv_path_PCAP_CONFIG= >/dev/null
make -j"$n" tcpdump >/dev/null

sacar iproute2
cat > config.mk <<FIN
TC_CONFIG_XT:=n
CC := $obra/cc
HOSTCC := gcc
HAVE_MNL:=y
CFLAGS += -DHAVE_LIBMNL -include limits.h
LDLIBS += -lmnl
IP_CONFIG_SETNS:=y
CFLAGS += -DHAVE_SETNS -DHAVE_HANDLE_AT -DNEED_STRLCPY
%.o: %.c
	\$(QUIET_CC)\$(CC) \$(CFLAGS) \$(EXTRA_CFLAGS) -c -o \$@ \$<
FIN
for d in lib ip bridge misc; do make -C "$d" -f Makefile -j"$n" CCOPTS=-Os LDFLAGS=-s $( [ "$d" = misc ] && echo ss || echo all ) -I "$PWD" >/dev/null; done

sacar iptables
./configure $conf --disable-nftables --disable-ipv6 --disable-shared --enable-static --disable-connlabel --disable-devel CFLAGS='-Os -D__UAPI_DEF_ETHHDR=0' LDFLAGS=-s >/dev/null
make -j"$n" >/dev/null

sacar curl
./configure $conf --enable-ipv6 curl_cv_ipv6=yes ac_cv_working_ipv6=yes --disable-shared --enable-static --with-openssl --without-zlib --without-libpsl --without-brotli --without-zstd --without-libidn2 --without-nghttp2 --disable-ldap --disable-ftp --disable-file --disable-dict --disable-telnet --disable-tftp --disable-pop3 --disable-imap --disable-smtp --disable-gopher --disable-rtsp --disable-mqtt --disable-smb --disable-ntlm --disable-manual --disable-unix-sockets --disable-alt-svc --disable-websockets --with-ca-bundle=/etc/ssl/certs/ca-certificates.crt CFLAGS=-Os LDFLAGS=-s >/dev/null
make -j"$n" >/dev/null

sacar dnsmasq
make CC="$obra/cc" CFLAGS=-Os LDFLAGS=-s COPTS='-DNO_DHCP6 -DNO_TFTP -DNO_AUTH -DNO_IPSET -DNO_INOTIFY -DNO_DUMPFILE' >/dev/null

sacar nginx
quitar=''; for m in rewrite gzip fastcgi uwsgi scgi grpc memcached ssi mirror empty_gif browser userid geo split_clients upstream_hash upstream_ip_hash upstream_least_conn upstream_random upstream_zone upstream_keepalive auth_basic autoindex; do quitar="$quitar --without-http_${m}_module"; done
./configure --with-cc="$obra/cc" --with-cc-opt='-Os -Wno-error' --with-ld-opt=-s --prefix=/etc/nginx --sbin-path=/usr/sbin/nginx --conf-path=/etc/nginx/nginx.conf --pid-path=/run/nginx.pid --http-log-path=/var/log/nginx/acceso.log --error-log-path=/var/log/nginx/error.log --with-http_ssl_module --without-pcre --without-http-cache $quitar >/dev/null
make -j"$n" >/dev/null

"$obra/cc" -Os -s "$aqui/sudo.c" -o "$salida/sudo"
cd "$obra"
for f in iproute2/ip/ip iproute2/bridge/bridge iproute2/misc/ss tcpdump/tcpdump dnsmasq/src/dnsmasq nginx/objs/nginx curl/src/curl openssl/apps/openssl iptables/iptables/xtables-legacy-multi; do
  cp "$f" "$salida/"; llvm-strip "$salida/${f##*/}"
done
ls -la "$salida"
