#!/usr/bin/env bash
# Une solo un Pull Request hacia develop cuando todas sus revisiones están en verde. Nunca une hacia main:
# lo que llega a main se publica, y eso siempre es el «Merge» del dueño (decisión del 2026-12-25).
# Lo usa .github/workflows/unir-solo.yml (decisión del dueño, 2026-12-11).
#
# No se une solo (espera el «Merge» del dueño, con un aviso en el PR):
#   - un PR hacia main o hacia cualquier rama que no sea develop;
#   - un PR marcado como «Alto riesgo»;
#   - un PR que toca la base de datos, las cuentas, la seguridad, la publicación, las automatizaciones,
#     las dependencias o las instrucciones de los agentes,
#     aunque no esté marcado (por si la clasificación se equivoca).
# Excepción (decisión del dueño, 2026-12-24): hacia develop, los archivos del aula no esperan.
#
# Nunca se une solo un PR desde la rama de un colaborador (Mario): siempre espera el «Merge» del dueño.
#
# Variables: GH_TOKEN, REPO (dueño/repo), BRANCH (rama del PR), SHA (commit revisado).
# UNIR_TOKEN (opcional): token del dueño, guardado en el entorno «unir» que solo puede usar main. Solo se usa
# para la llamada que une; todo lo demás va con GH_TOKEN. Sin él, se une con GH_TOKEN como antes.
# Con SOLO_REVISAR=1 dice lo que haría, sin unir, comentar ni publicar (para probarlo a mano).
set -euo pipefail

OWNER="${REPO%%/*}"
SOLO_REVISAR="${SOLO_REVISAR:-}"

# Zonas delicadas: si el PR toca alguna, espera al dueño.
DELICADAS='^(\.github/|\.agents/|\.claude|AGENTS\.md|CLAUDE\.md|GEMINI\.md|docs/diseno/|internal/db/|internal/ajustes/|internal/cuentas/|internal/correo/|internal/flags/|internal/guardrails/|internal/web/security\.go|internal/web/entornos\.go|internal/web/entornos_registro\.go|internal/web/server\.go|internal/web/aula\.go|internal/web/routes\.go|internal/web/templates/aula\.html|internal/web/static/js/aula\.js|internal/web/cuentas\.go|internal/web/recuperar\.go|internal/web/cuenta\.go|internal/web/admin\.go|internal/web/visibles\.go|internal/config/|cmd/|Dockerfile|render\.yaml|go\.mod|go\.sum|package\.json|package-lock\.json|scripts/|tests/metricas/)'

# Solo hacia develop: zonas delicadas que no esperan al dueño si todo está en verde. Rutas exactas.
# entornos.go y entornos_registro.go no están aquí: fijan las reglas de seguridad (CSP) de los entornos.
LIBRES_EN_DEVELOP='^(internal/web/aula\.go|internal/web/templates/aula\.html|internal/web/static/js/aula\.js)$'

decir() { echo "$*"; }

# Comenta en el PR una sola vez por motivo (la marca oculta evita repetir el aviso).
avisar_una_vez() {
  local marca="<!-- unir-solo:$1 -->" texto="$2"
  if [ -n "$SOLO_REVISAR" ]; then decir "[solo revisar] comentaría: $texto"; return; fi
  if gh api "repos/$REPO/issues/$N/comments?per_page=100" --jq '.[].body' | grep -qF "$marca"; then return; fi
  gh api "repos/$REPO/issues/$N/comments" -f body="$texto

$marca" >/dev/null
}

SOLO_AVISAR=false
# Ramas de colaboradores: se avisa al dueño y nunca se une solo, toque lo que toque.
COLABORADOR=false
case "$(printf '%s' "$BRANCH" | tr '[:upper:]' '[:lower:]')" in
  mario|mario/*) COLABORADOR=true ;;
esac
if [ "$COLABORADOR" = "true" ]; then SOLO_AVISAR=true; fi
[ "$COLABORADOR" = "true" ] || case "$BRANCH" in
  agente/*|fase*/*|feat/*|fix/*|docs/*|mejoras/*) ;;
  seguridad/*|ci/*|develop) SOLO_AVISAR=true ;;
  *) decir "La rama $BRANCH no se gestiona aquí."; exit 0 ;;
esac

PR="$(gh api "repos/$REPO/pulls?head=$OWNER:$BRANCH&state=open" --jq '.[0] // empty')"
[ -n "$PR" ] || { decir "La rama $BRANCH no tiene un PR abierto."; exit 0; }
N="$(jq -r .number <<<"$PR")"
HEAD="$(jq -r .head.sha <<<"$PR")"
BASE="$(jq -r .base.ref <<<"$PR")"
[ "$(jq -r .head.repo.full_name <<<"$PR")" = "$REPO" ] || { decir "PR #$N viene de otro repositorio: no se une solo."; exit 0; }
[ "$(jq -r .draft <<<"$PR")" = "false" ] || { decir "PR #$N es un borrador."; exit 0; }
if [ -n "${SHA:-}" ] && [ "$SHA" != "$HEAD" ]; then
  decir "PR #$N ya tiene commits más nuevos (${HEAD:0:7}); se decide cuando terminen sus revisiones."; exit 0
fi

CUERPO="$(jq -r '.body // ""' <<<"$PR")"
CLASIFICACIONES="$(printf '%s' "$CUERPO" | grep -cE '^- \[[xX]\] \*\*(Mantenimiento verificable|Cambio visible para el alumno|Alto riesgo)\*\*' || true)"
if [ "$CLASIFICACIONES" != "1" ]; then
  decir "PR #$N: falta marcar exactamente un tipo de cambio en la descripción (hay $CLASIFICACIONES)."; exit 0
fi

ARCHIVOS="$(gh api "repos/$REPO/pulls/$N/files?per_page=100" --paginate --jq '.[].filename')"

# Revisiones obligatorias en espejo exacto con ci.yml y metricas.yml según los archivos del PR.
OBLIGATORIAS=("Go (formato, vet, pruebas con PostgreSQL)" "Sin credenciales")
if printf '%s\n' "$ARCHIVOS" | grep -qE '^(cmd/|internal/|go\.(mod|sum)$|package(-lock)?\.json$|tests/(ui|entornos)/|\.github/workflows/ci\.yml$)'; then
  OBLIGATORIAS+=("Pantallas (escritorio y móvil)")
fi
if printf '%s\n' "$ARCHIVOS" | grep -qE '^(internal/web/|tests/ui/|package(-lock)?\.json$|\.github/workflows/ci\.yml$)'; then
  OBLIGATORIAS+=("Pantallas en Firefox y WebKit")
fi
if printf '%s\n' "$ARCHIVOS" | grep -qE '^(Dockerfile$|cmd/|internal/|go\.(mod|sum)$|\.github/workflows/ci\.yml$)'; then
  OBLIGATORIAS+=("Imagen de producción")
fi
NECESITA_METRICAS=false
if printf '%s\n' "$ARCHIVOS" | grep -qE '^(cmd/|internal/|go\.(mod|sum)$|package(-lock)?\.json$|tests/metricas/|\.github/workflows/metricas\.yml$)'; then
  NECESITA_METRICAS=true
  OBLIGATORIAS+=("medir")
fi

# Estado de las revisiones: de cada nombre cuenta la última vez que corrió.
REVISIONES="$(gh api "repos/$REPO/commits/$HEAD/check-runs?per_page=100&filter=all" \
  --jq '[.check_runs[] | {name, status, conclusion, id}] | group_by(.name) | map(max_by(.id))')"
PENDIENTES="$(jq -r '[.[] | select(.status != "completed") | .name] | join(", ")' <<<"$REVISIONES")"
[ -z "$PENDIENTES" ] || { decir "PR #$N: faltan por terminar: $PENDIENTES"; exit 0; }
MALAS="$(jq -r '[.[] | select((.conclusion // "") | IN("success", "skipped", "neutral") | not) | .name] | join(", ")' <<<"$REVISIONES")"
[ -z "$MALAS" ] || { decir "PR #$N: revisiones en rojo: $MALAS. No se une."; exit 0; }

# Cuando el PR lo abre la automatización, GitHub a veces deja sus revisiones «esperando aprobación»
# (action_required) y las métricas no llegan a correr. Si aplican y es así, se lanzan sobre la rama.
if [ "$NECESITA_METRICAS" = "true" ] && [ "$(jq -r '[.[] | select(.name == "medir")] | length' <<<"$REVISIONES")" = "0" ]; then
  CORRIENDO="$(gh api "repos/$REPO/actions/workflows/metricas.yml/runs?head_sha=$HEAD&per_page=20" \
    --jq '[.workflow_runs[] | select(.conclusion != "action_required")] | length')"
  if [ "$CORRIENDO" = "0" ]; then
    if [ -n "$SOLO_REVISAR" ]; then decir "[solo revisar] lanzaría las métricas sobre $BRANCH."; exit 0; fi
    gh api -X POST "repos/$REPO/actions/workflows/metricas.yml/dispatches" -f ref="$BRANCH" -f "inputs[pr]=$N" >/dev/null
    decir "PR #$N: las métricas no habían corrido (esperaban aprobación); se lanzaron sobre la rama."
    exit 0
  fi
fi

for nombre in "${OBLIGATORIAS[@]}"; do
  ok="$(jq -r --arg n "$nombre" '[.[] | select(.name == $n and .conclusion == "success")] | length' <<<"$REVISIONES")"
  [ "$ok" = "1" ] || { decir "PR #$N: aún no está la revisión «$nombre»."; exit 0; }
done
decir "PR #$N: todas las revisiones en verde."

# ¿Necesita al dueño?
if printf '%s' "$CUERPO" | grep -qE '^- \[[xX]\] \*\*Alto riesgo\*\*'; then
  avisar_una_vez "alto-riesgo" "@$OWNER Todas las revisiones están en verde. Este PR está marcado como **Alto riesgo**, así que **no se une solo**: revísalo y pulsa «Merge» (unir) para unirlo en \`$BASE\`."
  exit 0
fi
if [ "$BASE" != "develop" ]; then
  avisar_una_vez "base-$BASE" "@$OWNER Todas las revisiones están en verde. Hacia \`$BASE\` **nada se une solo**: revísalo y pulsa «Merge» (unir) cuando quieras."
  exit 0
fi
VIGILADOS="$(printf '%s\n' "$ARCHIVOS" | grep -vE "$LIBRES_EN_DEVELOP" || true)"
# shellcheck disable=SC2016 # las comillas invertidas son texto del aviso (formato de código)
TOCA="$(printf '%s\n' "$VIGILADOS" | grep -E "$DELICADAS" | head -5 | sed 's/^/- `/; s/$/`/' || true)"
if [ -n "$TOCA" ]; then
  avisar_una_vez "zona-delicada" "@$OWNER Todas las revisiones están en verde, pero este PR toca zonas delicadas (base de datos, cuentas, seguridad, propuestas visuales, publicación, automatizaciones, dependencias o instrucciones de los agentes), así que **no se une solo**:
$TOCA

Revísalo y pulsa «Merge» (unir) para unirlo en \`$BASE\`."
  exit 0
fi
if [ "$COLABORADOR" = "true" ]; then
  avisar_una_vez "colaborador" "@$OWNER Todas las revisiones están en verde. Este PR viene de la rama de un colaborador (\`$BRANCH\`), así que **nunca se une solo**: revísalo y pulsa «Merge» (unir) hacia \`$BASE\` si estás de acuerdo."
  exit 0
fi
if [ "$SOLO_AVISAR" = "true" ]; then
  avisar_una_vez "rama-manual" "@$OWNER Todas las revisiones están en verde. Las ramas \`seguridad/\` y \`ci/\` **no se unen solas**: revísalo y pulsa «Merge» (unir) hacia \`$BASE\`."
  exit 0
fi

if [ -n "$SOLO_REVISAR" ]; then decir "[solo revisar] uniría el PR #$N en $BASE."; exit 0; fi

# Unir. Con «sha» GitHub se niega si el PR cambió mientras tanto.
if ! ERROR="$(GH_TOKEN="${UNIR_TOKEN:-${GH_TOKEN:-}}" gh api -X PUT "repos/$REPO/pulls/$N/merge" -f merge_method=merge -f sha="$HEAD" 2>&1)"; then
  avisar_una_vez "no-pude-unir-${HEAD:0:7}" "@$OWNER Todas las revisiones están en verde, pero no pude unir este PR solo. GitHub respondió: \`$(printf '%s' "$ERROR" | head -c 300)\`

Revísalo y pulsa «Merge» (unir) a mano."
  exit 1
fi
decir "PR #$N unido."

gh api -X POST "repos/$REPO/actions/workflows/promover-develop.yml/dispatches" -f ref=main >/dev/null 2>&1 || true
decir "PR #$N unido en develop (no se publica en Render); se pidió abrir/actualizar el PR develop -> main."
