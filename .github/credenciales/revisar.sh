#!/usr/bin/env bash
# Busca credenciales en todos los commits de una rama, también en los que ya se borraron.
# Uso: revisar.sh [repositorio]. No muestra nunca el valor encontrado.
set -euo pipefail

AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "${1:-$AQUI/../..}" && pwd)"
VERSION=8.28.0
SHA256=a65b5253807a68ac0cafa4414031fd740aeb55f54fb7e55f386acb52e6a840eb
GITLEAKS="${GITLEAKS:-${TMPDIR:-/tmp}/gitleaks-$VERSION/gitleaks}"
TEMP="$(mktemp -d)"
trap 'rm -rf "$TEMP"' EXIT

if [ ! -x "$GITLEAKS" ]; then
  curl -fsSL --retry 3 -o "$TEMP/g.tgz" \
    "https://github.com/gitleaks/gitleaks/releases/download/v$VERSION/gitleaks_${VERSION}_linux_x64.tar.gz"
  echo "$SHA256  $TEMP/g.tgz" | sha256sum -c --quiet
  mkdir -p "$(dirname "$GITLEAKS")"
  tar xzf "$TEMP/g.tgz" -C "$(dirname "$GITLEAKS")" gitleaks
fi

if [ "$(git -C "$REPO" rev-parse --is-shallow-repository)" = "true" ]; then
  echo "::error::Falta parte del historial: descárgalo completo (fetch-depth: 0)."; exit 2
fi
# gitleaks lee este archivo aunque no se le pida: serviría para ocultar una clave.
if [ -n "$(git -C "$REPO" ls-tree HEAD -- .gitleaksignore)" ] || [ -e "$REPO/.gitleaksignore" ]; then
  echo "::error::No se admite .gitleaksignore. Las excepciones van en .github/credenciales/reglas.toml."; exit 1
fi

# --remerge-diff incluye lo que se añade a mano al unir dos ramas, que git log normalmente omite.
CODIGO=0
"$GITLEAKS" git "$REPO" --config "$AQUI/reglas.toml" --log-opts="--remerge-diff HEAD" \
  --ignore-gitleaks-allow --gitleaks-ignore-path "$TEMP" --max-decode-depth 2 \
  --redact --no-banner --no-color --exit-code 3 \
  --report-format json --report-path "$TEMP/informe.json" 2>"$TEMP/registro.txt" || CODIGO=$?

if grep -qE ' (ERR|FTL) ' "$TEMP/registro.txt" || ! grep -qE '[1-9][0-9]* commits scanned' "$TEMP/registro.txt"; then
  cat "$TEMP/registro.txt"; echo "::error::La revisión no pudo completarse."; exit 2
fi
case "$CODIGO" in
  0) grep -oE '[0-9]+ commits scanned' "$TEMP/registro.txt" | sed 's/ commits scanned/ commits revisados: sin credenciales./'; exit 0 ;;
  3) ;;
  *) cat "$TEMP/registro.txt"; echo "::error::La revisión falló (código $CODIGO)."; exit 2 ;;
esac

echo "Posibles credenciales (el valor no se muestra):"
jq -r '.[] | "- \(.File | gsub("[^ -~]"; "?")):\(.StartLine) | \(.RuleID) | commit \(.Commit[0:7])"' "$TEMP/informe.json" | sort -u
cat <<'FIN'

Qué hacer:
1. Si es real, anúlala YA en su servicio: borrarla del código no basta, sigue en el historial.
2. Guarda la nueva en los secretos de Render o de GitHub, nunca en el repositorio.
3. Quítala también del historial de la rama, o crea una rama nueva sin ese commit.
4. Si es un dato inventado, añade su valor exacto a las excepciones de .github/credenciales/reglas.toml.
FIN
echo "::error::Se encontraron posibles credenciales. Este cambio no se puede unir."
exit 1
