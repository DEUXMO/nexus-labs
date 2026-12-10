---
name: pr-sampling-and-system-audit
description: Use this skill to perform factory-style quality control by sampling recent agent-authored PRs or commits, detecting recurring inefficiencies or bad patterns, and upgrading the repository environment (linters, types, skills, evals) instead of manually nitpicking individual PRs.
---
# PR Sampling & System Audit (Control de Calidad de Fábrica)

"No puedes probar cada plato que sale de la cocina." En lugar de micro-revisar
cada línea de cada PR, audita una muestra representativa para encontrar
**patrones sistémicos** y corrige el entorno una sola vez.

## Flujo paso a paso

1. **Selecciona la muestra:**
   - Toma los últimos `N` PRs o commits generados por agentes (por ejemplo,
     5–15 cambios recientes, priorizando reverts, hotfixes o PRs grandes).
2. **Inspecciona patrones, no anécdotas:**
   Busca específicamente:
   - Violaciones repetidas de arquitectura, tipado, manejo de errores o estilo.
   - Tests débiles o ausentes, o supresiones de lint (`disable`, `@ts-ignore`).
   - Cambios innecesarios fuera de alcance o deuda que degradará rendimiento.
   - Tasa de reversión (*revert rate*) y causas de regresiones.
3. **Clasifica cada hallazgo:**
   - **Caso aislado (1 sola vez):** corrígelo si es crítico o ignóralo si es
     menor; no sobrecargues las reglas por una excepción.
   - **Patrón repetido (2+ veces):** requiere cambio en el **sistema**.
4. **Traduce cada patrón repetido a una mejora del entorno (en orden de
   prioridad):**
   1. Regla determinista de linter, tipado o CI (`deterministic-guardrails`).
   2. Nuevo caso de regresión en tests o evals (`agent-evals-and-refinement`).
   3. Mejora de tooling de verificación (`autonomous-feedback-loop`).
   4. Ajuste conciso en `AGENTS.md` o en la skill correspondiente (último
      recurso).

## Validación de cierre

Entrega un reporte conciso con:
- Muestra auditada (IDs de PR/commits y tasa de reversión observada).
- Patrones repetidos encontrados (separados de hallazgos aislados).
- Cambios concretos propuestos o aplicados en linters, CI, tests, evals o
  skills.