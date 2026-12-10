# 2026-12-10 · Skills completas

Auditoría: de 12 skills, 7 estaban aplicadas, 3 a medias y 2 sin usar. Este cambio cierra las 3 a medias
y adapta el enrutador.

| Skill | Qué cambió |
|---|---|
| `safe-shipping-feature-flags` | Cada interruptor tiene dueño, criterio y fecha de revisión (guardrail). Plantilla de PR con tipo de cambio y vuelta atrás; `clasificacion.yml` lo exige |
| `autonomous-feedback-loop` | `docs/FEATURE_MAP.md` con funciones, vecinos y zonas delicadas; un guardrail obliga a documentar cada paquete nuevo |
| `trust-ladder-orchestrator` | `AGENTS.md` sección 5: nivel actual 1 y criterios medibles para subir o bajar |
| `fortaleza-mode` → `nexus-mode` | Enrutador adaptado: tabla de dónde vive cada paso en este repo y pausas extra (ajustes, secretos, `FLAGS`) |

Siguen sin uso, a propósito: `agent-evals-and-refinement` (al editar una skill) y `swarm-coordinator-agent` (nivel 4).

## Verificado

- `make check` en verde.
- Mutaciones: fecha de interruptor vencida y paquete `internal/nuevo` sin documentar hacen fallar sus guardrails.
- La expresión de clasificación cuenta 0 en la plantilla vacía y 1 con una casilla marcada.
- Prueba de pantalla y métricas en verde (sin cambios visuales).

## Sin verificar

- `clasificacion.yml` y la plantilla en el `auto-pr`: se verifican con el PR de esta misma rama.
