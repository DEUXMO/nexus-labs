# Sesión 2026-12-17 — Fix de notificaciones en GitHub Mobile

## Qué se pidió

Las notificaciones de Pull Request (como en el PR #31) no estaban llegando a **GitHub Mobile** del dueño (`DEUXMO`). Se pidió diagnosticar la causa, corregirla en los flujos y abrir el PR en el flujo correcto antes de pasar a la fase P1.

## Causa medida

1. El PR #31 se abrió con `gh pr create` bajo la cuenta del dueño (`DEUXMO`): GitHub no notifica actividad propia ni permite asignarse a sí mismo como revisor (`reviewRequests: []`).
2. `scripts/unir-solo.sh` tampoco mencionaba a `@$OWNER` en los avisos de «Alto riesgo», «zona delicada» ni «no pude unir», y excluía las ramas `seguridad/` y `ci/` antes de avisar cuando las pruebas quedaban en verde.
3. `docs/diseno/` no figuraba aún en `DELICADAS` (aunque las maquetas visuales exigen aprobación explícita del dueño antes de unirse).

## Qué se hizo

- **`scripts/unir-solo.sh`:**
  - Añadida `docs/diseno/` a `DELICADAS` para que las propuestas visuales siempre esperen el clic en **Merge** del dueño.
  - Permitidas las ramas `seguridad/*` y `ci/*` en modo solo-aviso (`SOLO_AVISAR=true`), sin permitir nunca la auto-unión.
  - Añadida la mención `@$OWNER` en todos los avisos pendientes de revisión (`alto-riesgo`, `zona-delicada`, `rama-manual` y `no-pude-unir`).
- **`internal/guardrails/guardrails_test.go`:** ampliado `TestAutoMergeDelicatePathsCoverSecurity` para cubrir `docs/diseno/README.md` y exigir `@$OWNER` en los avisos de espera.
- **`AGENTS.md`:** documentado el procedimiento obligatorio de apertura de PR vía `gh workflow run auto-pr.yml -f rama=<rama>` (bot con `--reviewer DEUXMO`), edición del cuerpo con `gh pr edit` y segundo push con la nota de sesión para disparar la CI.

## Probado

- **Prueba doble del guardrail de menciones:** quitar `@$OWNER` en `alto-riesgo` hizo fallar `TestAutoMergeDelicatePathsCoverSecurity`, y al revertir volvió a pasar.
- **`bash -n scripts/unir-solo.sh` y `make fmt && make check`:** formato, revisión estática, 9/9 paquetes Go y `677/677` comprobaciones de retos en verde.
- **Auditoría independiente (`code-security-reviewer`):** veredicto **APROBADO** sin hallazgos críticos, altos ni medios.
- **Apertura vía `auto-pr.yml`:** verificado que el PR #32 se creó con `author: app/github-actions` y `reviewRequests: [DEUXMO]`.

## Sin probar

- La recepción real del aviso push en el teléfono físico del dueño con la aplicación GitHub Mobile (lo confirma el dueño con este PR #32).
