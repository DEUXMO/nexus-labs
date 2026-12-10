---
name: safe-shipping-feature-flags
description: Use this skill when deciding how to ship a change safely, separating auto-mergeable maintenance work from user-facing product/UX changes, gating risky features behind feature flags for internal dogfooding, or unshipping unused experiments.
---
# Safe Shipping, Feature Flags & Unshipping

La velocidad sin criterio produce ruido. Esta skill clasifica cada cambio
según su riesgo real para decidir si puede fluir de forma autónoma o requiere
*feature flag*, *dogfooding* interno y aprobación humana.

## Clasificación de cambios

| Tipo de cambio | Ejemplos | Política de envío |
| :--- | :--- | :--- |
| **Mantenimiento verificable** | Bugfixes reproducibles, optimizaciones medidas, tests, refactors internos sin cambio de contrato | Flujo rápido / candidato a auto-merge tras pasar `autonomous-feedback-loop` y `deterministic-guardrails` |
| **Cambio de producto o UX visible** | Nuevas pantallas, cambios en píxeles core, flujos críticos de usuario, nuevas integraciones | Detrás de **feature flag** + *dogfooding* interno + aprobación humana |
| **Alto riesgo / irreversible** | Migraciones destructivas de DB, auth/seguridad, billing, permisos, infra | Plan de rollback explícito + revisión humana obligatoria |

## Flujo paso a paso

1. **Clasifica el cambio** antes de abrir el PR usando la tabla anterior.
2. **Aplica feature flag cuando sea visible o experimental:**
   - El flag debe venir **desactivado por defecto** en producción.
   - Define dueño, criterio de éxito (PMF interno / métricas) y fecha de
     revisión para activar o eliminar.
3. **Define el plan de rollback:**
   - Asegura que desactivar el flag o revertir el PR restaure el estado previo
     sin corrupción de datos.
4. **Practica el *unshipping*:**
   - Si un experimento no alcanza validación interna clara, elimínalo por
     completo (código, flag y rutas muertas) en lugar de acumular código
     zombi.

## Validación de cierre

Incluye en la descripción del PR:
- Categoría de riesgo del cambio.
- Nombre del feature flag (si aplica), estado por defecto y pasos de rollback.
- Confirmación de que no quedan flags obsoletos ni código muerto introducido.