#!/bin/sh
# Crea la autoridad de práctica y los certificados de «web». Las llaves solo viven en esta máquina de juguete:
# se generan cada vez y nunca se suben al repositorio.   Uso: certificados.sh RAIZ
set -eu
raiz=$1; d=$raiz/etc/nginx/certificados; t=$(mktemp -d)
mkdir -p "$d" "$raiz/etc/ssl/certs"
ec() { openssl ecparam -name prime256v1 -genkey -noout -out "$1"; }
ec "$t/ca.llave"; ec "$d/web.llave"
printf '[ca]\ndefault_ca=d\n[d]\ndatabase=%s/indice\nserial=%s/serie\nnew_certs_dir=%s\ndefault_md=sha256\npolicy=p\nunique_subject=no\n[p]\ncommonName=supplied\n' "$t" "$t" "$t" > "$t/ca.cnf"
: > "$t/indice"; echo 1000 > "$t/serie"
# Con fecha de inicio fija: si el reloj del alumno va atrasado, el certificado vale igual.
openssl req -new -key "$t/ca.llave" -subj "/CN=Autoridad de practica de NEXUS LABS" -out "$t/ca.csr"
printf 'basicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign\nsubjectKeyIdentifier=hash\n' > "$t/ca.ext"
openssl ca -batch -notext -selfsign -config "$t/ca.cnf" -keyfile "$t/ca.llave" -startdate 20240101000000Z -enddate 20460101000000Z -extfile "$t/ca.ext" -in "$t/ca.csr" -out "$t/ca.crt" 2>/dev/null
firmar() { # nombre archivo desde hasta otros_nombres
  openssl req -new -key "$d/web.llave" -subj "/CN=$1" -out "$t/p.csr"
  printf 'subjectAltName=%s\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n' "$5" > "$t/ext"
  openssl ca -batch -notext -config "$t/ca.cnf" -cert "$t/ca.crt" -keyfile "$t/ca.llave" -startdate "$3" -enddate "$4" -extfile "$t/ext" -in "$t/p.csr" -out "$d/$2" 2>/dev/null
}
firmar www.nexus.test web.crt 20260101000000Z 20460101000000Z DNS:www.nexus.test,DNS:tienda.nexus.test
firmar viejo.nexus.test viejo.crt 20240101000000Z 20250101000000Z DNS:viejo.nexus.test
# Los equipos confían en esta autoridad y en ninguna otra: no hay internet.
cp "$t/ca.crt" "$raiz/etc/ssl/certs/ca-certificates.crt"
chmod 600 "$d/web.llave"
rm -r "$t"
