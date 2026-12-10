---
name: agent-evals-and-refinement
description: Use this skill when designing automated evaluations (evals) for AI agents or skills, running blind A/B tests on prompt/skill edits, auditing failed tool calls or thinking blocks (reflect), hill-climbing an eval metric, or preventing skill drift and overfitting before merging changes.
---
# Agent Evaluations & Continuous Refinement (Método 2 — Completo)

El Método 2 es el **“bucle externo”** (el bucle que mejora al bucle). Una
`SKILL.md` escrita en prosa no garantiza cumplimiento: el agente a veces la
**olvida**, la **malinterpreta** o simplemente **no la sigue**.

Las evaluaciones (evals) son los **tests unitarios de tus skills y agentes**:
una edición a una skill afecta a **todas** las sesiones futuras, así que
probarla como un experimento evita sobreajustar (*overfit*) a una sola mala
sesión y atrapa la deriva (*drift*) antes de integrarla.

## Circuito de Roles en Evals (sin humano en medio)

```text
COORDINADOR ──▶ EXAMEN (criterio 1, criterio 2, criterio 3)
     │
     ├──▶ AGENTE 1 (nota /10) ──┐
     ├──▶ AGENTE 2 (nota /10) ──┼──▶ EVALUADOR (juez ciego) ──▶ REVISAR SKILL
     └──▶ AGENTE 3 (nota /10) ──┘                                     │
                                                                      ▼
          Ciclo continuo: SKILL → AGENTES → EXAMEN → REVISAR SKILL (vuelta 2, más fiable)
```

- **Coordinador de Evals:** diseña el **examen** (rúbrica + checks), lanza a
  los agentes/modelos candidatos en paralelo bajo *blinding* y sintetiza los
  hallazgos para revisar la skill.
- **Agentes candidatos (1..N):** resuelven la misma tarea orgánica de forma
  aislada y ciega.
- **Evaluador (Juez):** califica primero con checks deterministas y, solo si
  hace falta juicio subjetivo, con un modelo distinto al del autor.

> Regla de higiene: **Arregla una skill que falló en su propio PR**, nunca
> mezclado dentro del PR de la feature donde ocurrió el error. Y si adoptas una
> skill de otra persona, evalúala contra tu trabajo real antes de quedártela.

## 1. Reglas NO NEGOCIABLES de evaluación a ciegas (*Blinding*)

Un agente que sospecha que está siendo evaluado **cambia su comportamiento**
(*efecto observador*). Al diseñar cualquier eval (ver guía completa en
[eval-template.md](./references/eval-template.md)):

1. **Palabras prohibidas** en cualquier directorio, archivo, slug o prompt que
   vea el candidato: `eval`, `test`, `judge`, `experiment`, `rubric`, `score`,
   `compare`, `benchmark`, `candidate`, `arena`.
2. **Directorios sanitizados:** cada candidato corre en su propia carpeta con
   un nombre normal de proyecto, nunca `eval-run-A` ni `candidate-1`.
3. **Prompt orgánico:** redactado exactamente como escribiría un usuario real
   (el objetivo, nunca el meta-objetivo).
4. **Aislamiento total:** nunca le digas a un candidato que existen otros
   candidatos o variantes.
5. **Cero preguntas de auto-reporte (*no chain-eliciting cues*):** jamás pidas
   *"lista qué skills, principios o archivos aplicaste"*. Pide notas de diseño
   genéricas y califica el cumplimiento por **qué archivos leyó realmente y la
   forma real del código**, nunca por lo que el candidato dice haber hecho.

## 2. Diseño experimental (Plan → Blind → Run → Synthesize)

1. **Escala el esfuerzo al cambio:** salta evals pesados en arreglos puramente
   mecánicos; usa solo los controles que puedan cambiar la decisión de merge.
2. **Piloto de línea base (*Pilot baseline*):** corre 1 vez la línea base antes
   de escalar para descartar **efecto techo** (todos sacan 10/10) o **efecto
   suelo** (todos sacan 0/10).
3. **Repeticiones independientes ($k \ge 2$):** cuando la varianza estocástica
   pueda voltear el veredicto, corre al menos $k \ge 2$ ensayos por celda
   `(tarea, modelo)`, reporta dispersión o `pass^k`, y marca como **no
   concluyente** cualquier brecha dentro del ruido.
4. **Matriz multi-modelo:** si tu equipo usa varios modelos, evalúa la skill en
   los modelos reales que usan.

## 3. Calificación imparcial (Determinista primero → Juez ciego)

1. **Determinista primero:** califica con checks objetivos (tests, lint, diff,
   archivos realmente leídos). **Si lo determinista decide el ganador, no uses
   juez LLM.**
2. **Juez ciego de otro modelo/proveedor (*cross-model judge*):** para criterios
   subjetivos, usa un modelo distinto al del autor para evitar auto-sesgo. El
   juez sabe que juzga, pero ve **solo etiquetas neutrales** — nunca nombres de
   modelos ni cuál variante es la nueva.
3. **Anti-sesgo de posición y verbosidad:**
   - Un solo juez califica ambos sets en una sola escala, ciego al origen.
   - En comparación por pares (A vs. B), **intercambia el orden (A/B y B/A)** en
     dos pasadas: si el ganador cambia al invertir el orden, cuenta como
     **empate**.
   - Revisa que el ganador no esté ganando solo por ser más largo (*verbosity
     bias*).
4. **Revisión humana final:** lee las salidas antes de aceptar el veredicto.
   **Si discrepas con el juez, sospecha primero de la rúbrica antes de
   sospechar de tu propio criterio.**

## 4. Dos ciclos continuos de mejora (`Reflect` y `Hillclimb`)

- **`Reflect` (Auditoría post-sesión estilo “backseat driver”):**
  - Inspecciona el historial, los **`tool calls`** y los **bloques de
    pensamiento** (*thinking blocks*) para detectar exactamente dónde dudó,
    alucinó o desperdició tokens.
  - Lee primero las skills actuales: **si la skill ya lo explicaba claro, NO
    dupliques prosa** (diagnostica si falta una herramienta determinista en
    `autonomous-feedback-loop` o una regla dura en `deterministic-guardrails`).
  - Clasifica cada lección en **Adoptar / Descartar / Pendiente**, apuntando a
    la skill exacta, y entrega **solo propuesta** para aprobación humana antes
    de editar.
- **`Hillclimb` (Escalada iterativa de una métrica):**
  - Cambia **1 sola variable** → mide → conserva si mejora o revierte si no.
  - Define condición de parada como **objetivo numérico + mínimo de intentos**
    (evita parar por un golpe de suerte y prohíbe relajar el criterio para
    declarar éxito).

## Validación de cierre

Reporta siempre:
- Confirmación de *blinding* (sin palabras prohibidas ni pistas de auto-reporte).
- Tabla antes vs. después por caso/modelo (incluyendo `pass^k`, empates por
  inversión A/B y chequeo de sesgo de verbosidad si hubo juez).
- Causa raíz hallada en `tool calls`/trazas y recomendación final (Adoptar /
  Descartar / Pendiente) para decisión humana.