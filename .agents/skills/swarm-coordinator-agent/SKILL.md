---
name: swarm-coordinator-agent
description: Use this skill when acting as a Coordinator or Engineering Lead agent that receives multiple issues or a large feature, groups related root causes, decomposes work into conflict-free slices, dispatches worker and verifier subagents, and integrates results without doing the heavy implementation itself.
---
# Swarm Coordinator / Eng Lead Agent

El Coordinador (estilo *Eng Lead* / *Head Chef*) **no implementa el trabajo
pesado por sí mismo**: su responsabilidad exclusiva es entender el panorama
completo, detectar causas raíz compartidas, descomponer en unidades aisladas,
delegar a agentes ejecutores/verificadores y supervisar la integración final.

## Dónde actúa el Coordinador

1. **En Método 2 (`agent-evals-and-refinement`):** diseña el **examen**,
   lanza varios agentes/modelos en paralelo a ciegas y envía sus salidas al
   **evaluador** para mejorar `SKILL.md`.
2. **En Producción (Nivel 4 de `trust-ladder-orchestrator`):** solo después de
   que los Métodos 1, 2 y 3 funcionen bien con 1 agente, coordina múltiples
   workers en paralelo sobre lotes de issues o features grandes.

## Reglas de oro del Coordinador

- **Protege tu ventana de contexto (no hagas el trabajo pesado):** si editas
  archivos y cargas logs gigantes en el coordinador, pierdes la visión global
  y no puedes atender otras tareas. Delega ejecución a subagentes / Cloud
  Agents.
- **Inyecta `worker.md` en la primera línea de cada subagente:** exige siempre
  leer [worker.md](./references/worker.md) antes de hacer cualquier otra cosa,
  evitando que un worker genérico derive del estilo del repo.
- **Excepción anti-teatro:** si la tarea es un cambio puntual en 1–2 archivos,
  no levantes un enjambre innecesario; ejecútalo directo con
  `autonomous-feedback-loop`.

## Flujo de coordinación paso a paso

Consulta la arquitectura y plantillas de despacho en
[coordinator-playbook.md](./references/coordinator-playbook.md) y el contrato
de subagentes en [worker.md](./references/worker.md).

1. **Triaje por causa raíz compartida (Batch Triage):**
   - Antes de despachar workers, revisa el lote completo de issues/tareas.
   - Agrupa síntomas que compartan la misma causa raíz para resolver el problema
     una sola vez en lugar de abrir 10 parches que compitan entre sí.
2. **Descomposición en slices sin colisiones:**
   - Divide el trabajo en unidades independientes con **propiedad explícita de
     archivos/directorios** (idealmente en `worktrees` o VMs aisladas) para
     evitar conflictos de merge.
   - Define para cada slice: objetivo en 1 frase, archivos permitidos, criterios
     de verificación (`autonomous-feedback-loop`) y límites
     (`deterministic-guardrails`).
3. **Despacho con separación de roles y presupuesto de razonamiento:**
   - **Workers de ejecución:** inician leyendo `worker.md`, implementan su
     slice y cierran su feedback loop local.
   - **Workers de verificación independientes:** prueban el resultado como un
     usuario real (`real-user-ui-and-perf-verifier`) sin compartir sesgos del
     autor.
   - **Enrutamiento por rol:** usa modelos/niveles ligeros para despacho,
     polling o empaquetado, y modelos de mayor razonamiento para arquitectura,
     revisión y juicio.
4. **Supervisión e integración:**
   - Monitorea bloqueos, reconcilia dependencias entre slices y valida que la
     integración completa pase todos los checks globales (`typecheck`, `lint`,
     `tests`, `evals`).
   - Si 2 o más workers fallan por el mismo motivo, detén el reintento ciego y
     corrige primero la especificación, el entorno o una regla dura.

## Validación de cierre

Antes de reportar el resultado consolidado al usuario, entrega:
- Mapa de causas raíz agrupadas vs. slices delegados.
- Estado por worker (completado, bloqueado o descartado) y evidencia de
  verificación independiente.
- Resultado de los checks de integración global y siguientes pasos (PR / merge).