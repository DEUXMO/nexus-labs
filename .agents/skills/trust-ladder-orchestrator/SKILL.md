---
name: trust-ladder-orchestrator
description: Use this skill when scaling from a single agent to multiple parallel agents or routines, planning task decomposition ("head chef" orchestration), sampling PRs/outputs for quality control, or deciding when a workflow is ready for autonomous execution.
---
# Trust Ladder & "Head Chef" Orchestration

Escalar a múltiples agentes en paralelo no consiste en micro-gestionar cada
agente, sino en subir la **escala de confianza** paso a paso y mejorar el
sistema cada vez que aparece un patrón de fallo.

> Advertencia: Si el bucle interno de un solo agente produce código de baja
> calidad ("slop"), paralelizar 10 o 50 agentes solo multiplicará el desorden
> y el consumo de tokens.

## La Escala de Confianza (Trust Ladder)

Nunca saltes niveles; promueve un flujo al siguiente nivel solo cuando el
anterior sea estable y repetible:

1. **Nivel 1 — Observar y corregir en vivo:** Ejecuta la tarea con un solo
   agente en local, revisa sus tool calls y corrige fallos al instante.
2. **Nivel 2 — Congelar en una Skill:** Cuando la tarea sale bien de forma
   consistente, documenta el procedimiento mínimo en una `SKILL.md` junto con
   su verificación (`autonomous-feedback-loop`).
3. **Nivel 3 — Validar con Evals y Guardrails:** Agrega casos de eval
   (`agent-evals-and-refinement`) y reglas duras (`deterministic-guardrails`)
   que bloqueen regresiones automáticamente.
4. **Nivel 4 — Delegar y paralelizar:** Solo cuando invocar la skill acierta de
   forma fiable a la primera, delega tareas independientes en paralelo o en
   rutinas programadas.

## Modo "Head Chef" (Orquestación sin micro-gestión)

1. **Descompón por causa raíz y contexto, no por control:**
   - Si hay varios bugs o tareas relacionadas, agrúpalos para detectar causas
     raíz compartidas en lugar de lanzar parches aislados que choquen entre sí.
   - Separa el rol de coordinación (descomponer, asignar, verificar integración)
     del rol de ejecución (implementar y probar cada slice aislado).
2. **Control de calidad por muestreo (Factory QC):**
   - Inspecciona diariamente una muestra representativa de PRs/commits
     generados por agentes buscando ineficiencias o malos patrones.
   - **Si es un fallo aislado:** corrígelo y sigue adelante.
   - **Si se repite en 2+ ejecuciones:** no regañes al agente; modifica el
     **entorno** (skill, eval, linter, tipos o script de verificación) para que
     el fallo sea imposible en el futuro.
3. **Separa mantenimiento automatizable de decisiones de producto:**
   - **Alto potencial autónomo:** bugfixes reproducibles, rendimiento medible,
     tests, refactors con red de seguridad, deuda técnica acotada.
   - **Requiere juicio humano / feature flags:** cambios core de UX/diseño,
     arquitectura irreversible, seguridad y decisiones de negocio.
4. **Mide entregas reales, no teatro de productividad:**
   - Evalúa el sistema por **cambios útiles integrados y tasa de reversión**,
     nunca por cantidad de agentes corriendo ni tokens consumidos.

## Validación de cierre

Al diseñar o auditar una orquestación de agentes, entrega:
- Nivel actual en la Escala de Confianza (1–4) y qué falta para subir al
  siguiente.
- División de tareas independientes (sin conflictos de archivos) y criterio de
  verificación por cada una.
- Mecanismos concretos activos: feedback loop, evals y guardrails.