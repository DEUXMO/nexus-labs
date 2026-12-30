#!/usr/bin/env bash
# Impide que un colaborador (o su asistente) cambie las reglas para que su propio PR pase.
# Lo usa .github/workflows/guardia.yml, siempre con la versión de main.
#
# Deja en el PR el estado «Guardia de reglas»:
#   - rojo si alguien que no es el dueño toca las reglas (PROTEGIDO), o borra o salta pruebas;
#   - verde si no, o si el dueño aprobó ese mismo commit con una revisión («Approve»).
# Al dueño no lo frena: solo le avisa si un workflow suyo gana permisos o deja pasar errores.
# El contenido del PR se lee como texto por la API. Nunca se descarga ni se ejecuta.
#
# Variables: GH_TOKEN, REPO (dueño/repo), ORIGEN (repo del que sale el PR), BRANCH, SHA.
# Con SOLO_REVISAR=1 dice lo que haría, sin escribir nada en GitHub.
set -euo pipefail

OWNER="${REPO%%/*}"
SOLO_REVISAR="${SOLO_REVISAR:-}"
MARCA='<!-- guardia-de-reglas -->'

# Lo que decide si un cambio pasa: workflows y sus scripts, límites, pruebas de las reglas, publicación
# dependencias e instrucciones de los agentes.
PROTEGIDO='^(\.github/|scripts/|internal/guardrails/|tests/metricas/|\.agents/|\.claude|AGENTS\.md$|CLAUDE\.md$|GEMINI\.md$|CODEOWNERS$|docs/CODEOWNERS$|Makefile$|Dockerfile$|render\.yaml$|package(-lock)?\.json$|go\.(mod|sum)$|docs/METRICAS\.md$|\.npmrc$|\.gitattributes$)'
PRUEBAS='(_test\.go$|^tests/)'
# La rama del colaborador, aunque el PR lo abra otro (docs/DESPLIEGUE.md).
RAMA_COLABORADOR='^([Mm]ario)(/|$)'

decir() { echo "$*"; }

PR="$(gh api "repos/$REPO/pulls?head=${ORIGEN%%/*}:$BRANCH&state=open&per_page=100" --jq "[.[] | select(.head.sha == \"$SHA\" and .head.repo.full_name == \"$ORIGEN\")][0] // empty")"
[ -n "$PR" ] || { decir "No hay un PR abierto con ese commit."; exit 0; }
N="$(jq -r .number <<<"$PR")"
AUTOR="$(jq -r .user.login <<<"$PR")"

ES_DUENO=false
if [ "$ORIGEN" = "$REPO" ] && ! [[ "$BRANCH" =~ $RAMA_COLABORADOR ]]; then
  case "$AUTOR" in "$OWNER"|'github-actions[bot]'|'dependabot[bot]') ES_DUENO=true ;; esac
fi

ARCHIVOS="$(gh api "repos/$REPO/pulls/$N/files?per_page=100" --paginate --jq '.[]' | jq -s .)"
TOTAL="$(gh api "repos/$REPO/pulls/$N" --jq .changed_files)"

FRENOS=""
AVISOS=""
freno() { [ -z "$2" ] || FRENOS+="**$1**"$'\n'"$(head -15 <<<"$2" | sed 's/^/- `/; s/$/`/')"$'\n\n'; }
aviso() { [ -z "$2" ] || AVISOS+="**$1**"$'\n'"$(head -15 <<<"$2" | sed 's/^/- `/; s/$/`/')"$'\n\n'; }

# Un nombre de archivo lo elige quien abre el PR: aquí se le quita lo que podría dar formato al comentario.
LIMPIO='def limpio: gsub("[`<>@\\n\\r]"; "?");'
# Cambiar de nombre un archivo también es quitarlo de su sitio: cuentan el nombre nuevo y el anterior.
REGLAS="$(jq -r "$LIMPIO"' .[] | [.filename, (.previous_filename // empty)] | map(select(test($p)))[0] // empty | limpio' --arg p "$PROTEGIDO" <<<"$ARCHIVOS")"
# Líneas añadidas a un archivo que cumplen un patrón. Sin «patch» (archivo enorme) no se puede mirar: cuenta.
anadidas() { jq -r "$LIMPIO"' .[] | select(.filename | test($a)) | select(if .patch then (.patch | split("\n") | any(startswith("+") and test($x))) else .additions > 0 end) | .filename | limpio' --arg a "$1" --arg x "$2" <<<"$ARCHIVOS"; }
SIN_PRUEBA="$(jq -r "$LIMPIO"' .[] | select((.status == "removed" and (.filename | test($t))) or (.status == "renamed" and (.previous_filename | test($t)) and (.filename | test($t) | not))) | (.previous_filename // .filename) | limpio' --arg t "$PRUEBAS" <<<"$ARCHIVOS")"
SALTADAS="$(anadidas "$PRUEBAS" '\bt\.Skip(f|Now)?\(|\b(test|it|describe)\.(skip|only)\(|process\.exit\(0\)|//go:build ignore')"
RECORTADAS="$(jq -r "$LIMPIO"' .[] | select(.status != "removed" and (.filename | test($t)) and .deletions > .additions) | "\(.filename | limpio) (−\(.deletions) +\(.additions))"' --arg t "$PRUEBAS" <<<"$ARCHIVOS")"
PERMISOS="$(anadidas '^\.github/workflows/' ':\s*write(-all)?\b|pull_request_target|continue-on-error:\s*true|\|\|\s*(true|exit 0)\b|secrets\.(?!GITHUB_TOKEN)')"

if [ "$ES_DUENO" = "false" ]; then
  freno "Toca las reglas que revisan su propio trabajo" "$REGLAS"
  freno "Borra pruebas" "$SIN_PRUEBA"
  freno "Salta pruebas" "$SALTADAS"
  [ "$(jq length <<<"$ARCHIVOS")" = "$TOTAL" ] || freno "Cambia tantos archivos que GitHub no los enseña todos" "$TOTAL archivos"
fi
aviso "Un workflow gana permisos, usa claves o deja pasar errores" "$PERMISOS"
aviso "Pruebas que pierden más líneas de las que ganan" "$RECORTADAS"

APROBADO=false
if [ -n "$FRENOS" ]; then
  # Vale la última decisión del dueño, y solo para este commit: si después se sube otro, hay que aprobar otra vez.
  DECISION="$(gh api "repos/$REPO/pulls/$N/reviews?per_page=100" --paginate --jq '.[]' | jq -rs --arg o "$OWNER" \
    '[.[] | select(.user.login == $o and (.state | IN("APPROVED", "CHANGES_REQUESTED", "DISMISSED")))] | last | "\(.state) \(.commit_id)"')"
  if [ "$DECISION" = "APPROVED $SHA" ]; then APROBADO=true; fi
fi

if [ -n "$FRENOS" ] && [ "$APROBADO" = "false" ]; then
  ESTADO=failure
  RESUMEN="Cambia las reglas: necesita la aprobación de $OWNER"
  TEXTO="@$OWNER ⛔ **Este PR cambia reglas y no es tuyo. No lo unas sin revisarlo.**

$FRENOS${AVISOS:+Además, conviene mirar:

$AVISOS}**Si el cambio no hace falta para la tarea**, quien lo propuso debe quitarlo de su PR.
**Si estás de acuerdo**, pulsa «Approve» en *Files changed* y después *Re-run* en la revisión «Sin credenciales»."
else
  ESTADO=success
  RESUMEN="No toca las reglas"
  [ "$ES_DUENO" = "false" ] || RESUMEN="Cambio del dueño o de su automatización"
  [ "$APROBADO" = "false" ] || RESUMEN="Cambio de reglas aprobado por $OWNER"
  TEXTO=""
  [ -z "$AVISOS" ] || TEXTO="ℹ️ **Guardia de reglas: en verde, pero conviene mirar esto antes de unir.**

$AVISOS"
fi

decir "PR #$N ($AUTOR, $BRANCH): $ESTADO · $RESUMEN"
[ -z "$TEXTO" ] || decir "$TEXTO"
[ -z "$SOLO_REVISAR" ] || exit 0

gh api "repos/$REPO/statuses/$SHA" -f state="$ESTADO" -f context="Guardia de reglas" -f description="$RESUMEN" \
  -f target_url="https://github.com/$REPO/pull/$N" >/dev/null

# Un solo comentario por PR, que se actualiza.
ID="$(gh api "repos/$REPO/issues/$N/comments?per_page=100" --paginate --jq ".[] | select(.user.login == \"github-actions[bot]\" and (.body | startswith(\"$MARCA\"))) | .id" | head -1)"
[ -n "$TEXTO" ] || { [ -n "$ID" ] || exit 0; TEXTO="✅ **Guardia de reglas:** $RESUMEN."; }
if [ -n "$ID" ]; then
  gh api -X PATCH "repos/$REPO/issues/comments/$ID" -f body="$MARCA
$TEXTO" >/dev/null
else
  gh api "repos/$REPO/issues/$N/comments" -f body="$MARCA
$TEXTO" >/dev/null
fi

# simulacro del Guardia: este cambio no se une
