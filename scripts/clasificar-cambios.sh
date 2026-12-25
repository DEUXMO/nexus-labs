#!/usr/bin/env bash
# Dice qué tipo de cambio es una lista de archivos (uno por línea, por la entrada estándar).
# Lo usa .github/workflows/promover-develop.yml para decidir si develop sube a main (pedido del dueño, 2026-12-25).
#
#   aplicacion      cambia lo que se publica en Render: abre el PR hacia main.
#   automatizacion  no publica nada, pero main lo necesita (varias automatizaciones corren desde ahí): abre el PR.
#   documentos      instrucciones de agentes, documentación, maquetas y pruebas: espera en develop.
#
# Si hay mezcla, manda el primero que aparezca en ese orden.
set -euo pipefail

ARCHIVOS="$(cat)"

# Lo que se publica: igual que DESPLEGABLES en unir-solo.sh y deploy.yml (lo comprueba TestClasificarCambios).
DESPLEGABLES="$(printf '%s\n' "$ARCHIVOS" | grep -Ev '(_test\.go$|^internal/guardrails/)' | grep -E '^(Dockerfile$|cmd/|internal/|go\.(mod|sum)$|render\.yaml$)' || true)"
AUTOMATIZACIONES="$(printf '%s\n' "$ARCHIVOS" | grep -E '^(\.github/|scripts/)' || true)"

if [ -n "$DESPLEGABLES" ]; then
  echo aplicacion
elif [ -n "$AUTOMATIZACIONES" ]; then
  echo automatizacion
else
  echo documentos
fi
