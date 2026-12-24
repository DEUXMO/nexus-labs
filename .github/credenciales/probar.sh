#!/usr/bin/env bash
# Demuestra que revisar.sh detecta claves y no se queja de lo normal. Las claves se inventan aquí al vuelo.
set -euo pipefail

AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMP="$(mktemp -d)"
trap 'rm -rf "$TEMP"' EXIT
export GIT_AUTHOR_NAME=prueba GIT_AUTHOR_EMAIL=prueba@example.com GIT_COMMITTER_NAME=prueba GIT_COMMITTER_EMAIL=prueba@example.com
FALLOS=0

azar() { head -c 4000 /dev/urandom | LC_ALL=C tr -dc "$1" | head -c "$2" || true; }
nuevo() { R="$TEMP/r"; rm -rf "$R"; git init -q -b main "$R"; echo "hola" >"$R/LEEME.md"; guardar; }
guardar() { git -C "$R" add -A -f; git -C "$R" commit -q -m cambio; }
espera() { # espera <código> <nombre>
  local codigo=0; "$AQUI/revisar.sh" "$R" >"$TEMP/salida.txt" 2>&1 || codigo=$?
  if [ "$codigo" = "$1" ]; then echo "OK    $2"; else echo "FALLA $2 (código $codigo, se esperaba $1)"; cat "$TEMP/salida.txt"; FALLOS=1; fi
}
detecta() { nuevo; mkdir -p "$R/$(dirname "$2")"; printf '%s\n' "$3" >"$R/$2"; guardar; espera 1 "detecta $1"; }

AN='A-Za-z0-9'
GH="ghp_$(azar $AN 36)"
detecta "token de GitHub" a.go "t := \"$GH\""
detecta "clave dentro de .agents/" .agents/skills/x/SKILL.md "$GH"
detecta "clave con «gitleaks:allow»" a.go "t := \"$GH\" // gitleaks:allow"
detecta "clave de Google" a.js "k='AIza$(azar $AN 35)'"
detecta "clave de Brevo" a.txt "xkeysib-$(azar a-f0-9 64)-$(azar $AN 16)"
detecta "clave de Groq" a.txt "gsk_$(azar $AN 52)"
detecta "clave de OpenRouter" a.txt "sk-or-v1-$(azar a-f0-9 64)"
detecta "clave de API de Render" a.txt "rnd_$(azar $AN 32)"
detecta "enlace de publicación de Render" a.txt "https://api.render.com/deploy/srv-$(azar a-z0-9 20)?key=$(azar $AN 11)"
detecta "contraseña de la base de datos" a.md "postgres://nexus:npg_$(azar $AN 12)@ep-x-1.us-east-1.aws.neon.tech/db?sslmode=require"
detecta "clave privada" a.txt "$(printf -- '-----BEGIN %s KEY-----\n%s\n-----END %s KEY-----' PRIVATE "$(azar $AN 300)" PRIVATE)"
detecta "archivo .env" .env "MODO=prueba"

nuevo; echo "$GH" >"$R/a.txt"; guardar; rm "$R/a.txt"; guardar
espera 1 "detecta una clave añadida y luego borrada"
if grep -qF "$GH" "$TEMP/salida.txt"; then echo "FALLA muestra el valor de la clave"; FALLOS=1; else echo "OK    no muestra el valor de la clave"; fi

nuevo; git -C "$R" checkout -q -b otra; echo b >"$R/b.txt"; guardar; git -C "$R" checkout -q main; echo c >"$R/c.txt"; guardar
git -C "$R" merge -q --no-ff --no-commit otra; echo "$GH" >"$R/d.txt"; guardar
espera 1 "detecta una clave añadida al unir dos ramas"

nuevo; echo "x" >"$R/.gitleaksignore"; guardar
espera 1 "rechaza .gitleaksignore"

nuevo
printf '%s\n' 'postgres://nexus:nexus@localhost:5432/nexus_test' 'postgres://usuario:<contraseña>@host/db' \
  'SESSION_KEY: clave_sesion_prod_2026' 'GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}' >"$R/a.yml"
echo "DATABASE_URL=" >"$R/.env.example"; guardar
espera 0 "acepta ejemplos y bases de datos locales"

exit "$FALLOS"
