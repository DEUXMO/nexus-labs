---
name: nexus-mode
description: Master autonomous engineering router combining Feedback Loop, Blind Agent Evals, Deterministic Guardrails, and Coordinator orchestration. Activate automatically on any non-trivial software engineering task (features, bugfixes, refactors, CI/guardrails, PR audits, skill edits, or multi-agent work) to route to the right specialized skills without manual invocation.
---
# Nexus Mode — Enrutador Maestro de Ingeniería Autónoma (NEXUS LABS)

Modo maestro de ingeniería autónoma basado en los 3 mecanismos (*Feedback Loop*,
*Agent Evals*, *Guardrails*) y el rol de *Coordinador*. **No duplica las
instrucciones detalladas**: elige el camino correcto según la tarea y carga
bajo demanda (`lookup_skill`) únicamente las skills necesarias.

## Enrutamiento automático por tipo de tarea

1. **Inicio de toda tarea no trivial o ambigua:**
   - Activa `intent-first-spec`: reformula el objetivo en 1 frase, confirma
     criterios de aceptación y define el check binario antes de editar código.
2. **Implementar features o corregir bugs (Método 1 — Feedback Loop):**
   - Activa `autonomous-feedback-loop`: lee el código real antes de
     diagnosticar, reproduce en runtime, aplica el cambio mínimo y demuestra
     con evidencia real (acción + resultado + efectos secundarios +
     `blast-radius`).
   - Si toca UI, flujos de usuario final o rendimiento, activa además
     `real-user-ui-and-perf-verifier` (`Feature Map`, *fuzzing* acotado y
     trazas/benchmarks medidos antes vs. después).
   - Nunca debilites un check para forzar un verde ni uses atajos internos en
     lugar de la ruta real del usuario.
3. **Arquitectura, seguridad, CI y errores repetidos (Método 3 — Guardrails):**
   - Activa `deterministic-guardrails`: `SKILL` sugiere, `GUARDRAIL` bloquea en
     CI sin preguntar. Prioriza arquitectura pensada para agentes (*«cada
     funcionalidad, su sitio»* en `features/<modulo>/` y *«camino más corto =
     camino correcto»*).
   - Si un error se repite 2+ veces, no agregues prosa: aplica `/correct` en
     orden `Arquitectura → Tipos → Lint accionable → Tests/CI → Docs` con
     prueba doble (caso real + mutación negativa).
   - Para cambios visibles de UX/producto o riesgosos, activa
     `safe-shipping-feature-flags`.
4. **Editar skills/prompts o auditar calidad de PRs (Método 2 — Evals):**
   - Antes de modificar o adoptar una skill, activa `agent-evals-and-refinement`
     (circuito ciego `COORDINADOR → EXAMEN → AGENTES → EVALUADOR`, *blinding*
     estricto, `Reflect` y arreglo en PR aparte).
   - Para control de calidad sobre lotes de PRs, activa
     `pr-sampling-and-system-audit`.
5. **Tareas grandes o lotes de issues (Coordinación):**
   - Activa `swarm-coordinator-agent` (agrupa causas raíz, divide en slices sin
     choques, protege su contexto sin hacer el trabajo pesado e inyecta
     `worker.md` en la primera línea de cada subagente) respetando
     `trust-ladder-orchestrator`.
6. **Higiene de contexto:**
   - Aplica `lean-agents-context` y `/no-prose` para mover reglas verificables
     de prosa a código/CI.

## Aplicado a este repositorio (`DEUXMO/nexus-labs`)

| Paso | Dónde vive aquí |
|---|---|
| Especificación | `docs/ESPECIFICACION.md` (una sección por fase) |
| Mapa de funciones y zonas delicadas | `docs/FEATURE_MAP.md` |
| Check binario rápido | `make check` (formato, vet, pruebas y `internal/guardrails`) |
| Ruta real de usuario | `make ui` (Playwright escritorio y móvil, ambos temas) |
| Métricas antes vs. después | `make metricas` y la tabla automática del PR (`metricas.yml`) |
| Guardrails que bloquean | `internal/guardrails/guardrails_test.go` + workflows de `.github/` |
| Interruptores | `internal/flags` (dueño, criterio y fecha de revisión obligatorios) |
| Clasificación del cambio | plantilla de PR + `clasificacion.yml` |
| Escalera de confianza | sección 5 de `AGENTS.md` (nivel actual y cómo se sube) |
| Auditoría por muestreo | informe semanal (`informe-semanal.yml`) |

## Pausa humana obligatoria (las 4 acciones irreversibles)

Ejecuta trabajo reversible con autonomía, pero **detente SIEMPRE y pide
confirmación humana** antes de:
1. `force-push` a rama compartida o push directo a `main`/`master`.
2. Deploy a producción o cambio destructivo de infraestructura.
3. Borrado permanente de datos o migración destructiva.
4. Mensajes o acciones externas visibles a clientes/usuarios.

En este repo también cuentan como pausa: cambiar ajustes de GitHub o de Google Cloud,
crear o rotar secretos, y encender un interruptor en producción (`FLAGS`).

## Validación de cierre

Antes de reportar completado:
- Indica qué skills del sistema se aplicaron y qué decisión concreta cambió
  cada una (no basta nombrarlas).
- Presenta evidencia real medida (comandos, salidas, efectos secundarios y
  `blast-radius`), etiquetando explícitamente cualquier dato como **medido**,
  **inferido** o **supuesto**.