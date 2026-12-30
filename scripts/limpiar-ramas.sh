#!/usr/bin/env bash
# Borra las ramas que ya se unieron. Lo usa .github/workflows/limpiar-ramas.yml (pedido del dueño, 2026-12-25).
#
# Una rama solo se borra si su último commit es el mismo que se unió en un PR: si alguien subió algo
# después, se queda. Nunca toca main, develop ni una rama con un PR abierto. GitHub guarda en cada PR
# unido el botón «Restore branch», por si hiciera falta volver.
#
# La rama fija de un colaborador (Mario) tampoco se borra: es donde trabaja siempre. La regla «solo-mario» no deja
# borrar a GITHUB_TOKEN, así que se borra con UNIR_TOKEN, el token del dueño que usa unir-solo.sh.
#
# Variables: GH_TOKEN, UNIR_TOKEN (opcional; sin él no borra nada), REPO (dueño/repo). Con SOLO_REVISAR=1 dice lo que haría, sin borrar.
set -euo pipefail

OWNER="${REPO%%/*}"
RAMAS="$(gh api "repos/$REPO/branches?per_page=100" --paginate --jq '.[] | "\(.name) \(.commit.sha)"')"

while read -r rama sha; do
  case "$rama" in main | develop | Mario | '') continue ;; esac
  # Con ella de origen («head») o de destino («base»): ninguna puede tener un PR abierto.
  PRS="$(gh api --method GET "repos/$REPO/pulls" -f state=all -f head="$OWNER:$rama" -F per_page=100)"
  HACIA="$(gh api --method GET "repos/$REPO/pulls" -f state=open -f base="$rama" --jq length)"
  if [ "$HACIA" != "0" ] || [ "$(jq '[.[] | select(.state == "open")] | length' <<<"$PRS")" != "0" ]; then
    echo "$rama: tiene un PR abierto, se queda."
    continue
  fi
  N="$(jq -r --arg sha "$sha" '[.[] | select(.merged_at != null and .head.sha == $sha and (.base.ref == "develop" or .base.ref == "main"))][0].number // empty' <<<"$PRS")"
  if [ -z "$N" ]; then
    echo "$rama: tiene trabajo sin unir, se queda."
  elif [ -n "${SOLO_REVISAR:-}" ]; then
    echo "$rama: [solo revisar] se borraría (unida en el PR #$N)."
  elif [ -z "${UNIR_TOKEN:-}" ]; then
    echo "$rama: unida en el PR #$N, pero falta UNIR_TOKEN para borrarla (docs/DESPLIEGUE.md)."
  else
    GH_TOKEN="$UNIR_TOKEN" gh api -X DELETE "repos/$REPO/git/refs/heads/$rama" >/dev/null
    echo "$rama: borrada (unida en el PR #$N)."
  fi
done <<<"$RAMAS"
