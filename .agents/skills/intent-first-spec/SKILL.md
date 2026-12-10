---
name: intent-first-spec
description: Use this skill at the start of any non-trivial feature, refactor, or ambiguous request so the agent restates the goal in one sentence in its own words, surfaces hidden assumptions, and confirms acceptance criteria before writing code.
---
# Intent-First Spec ("One-Sentence in Your Own Words")

Cuando los agentes pueden escribir cientos de líneas en segundos, el cuello de
botella ya no es picar código: es la **intención**. Esta skill evita trabajar
rápido en la dirección equivocada.

## Flujo paso a paso

1. **Reformula en una sola frase:**
   - Resume con tus propias palabras qué problema real se resuelve y cuál es el
     resultado observable esperado.
2. **Separa hechos de suposiciones:**
   - Lista únicamente las decisiones ambiguas que cambiarían la arquitectura,
     la UX, el modelo de datos o el alcance.
   - Si hay ambigüedad de alto impacto, haz como máximo 2–3 preguntas directas
     y concretas antes de editar código.
3. **Define el contrato de aceptación (Definition of Done):**
   - Qué debe pasar para considerar la tarea lista (3–5 puntos medibles).
   - Qué queda explícitamente **fuera de alcance** en esta iteración.
4. **Identifica la verificación antes de empezar:**
   - Indica qué comando, test o prueba funcional demostrará que la intención se
     cumplió (`autonomous-feedback-loop`).

## Validación de cierre

Antes de abrir el primer archivo para editar:
- Existe una frase clara de objetivo confirmada (o inequívoca).
- El alcance y el criterio de verificación están explícitos y acotados.