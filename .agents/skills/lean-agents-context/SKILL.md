---
name: lean-agents-context
description: Use this skill when creating, refactoring, or auditing AGENTS.md, GEMINI.md, or repository skills to keep context modular, avoid token bloat, separate global engineering standards from module-specific business logic, and move deterministic rules out of prose.
---
# Lean Agents Context & `AGENTS.md` Architecture

El contexto excesivo cuesta tokens, confunde a los agentes y envejece rápido.
Mantén las instrucciones siempre mínimas, modulares y sin duplicación.

## Principios de diseño

1. **Reglas globales agnósticas vs. contexto por módulo:**
   - `AGENTS.md` en la raíz: únicamente arquitectura general, comandos de
     build/test/lint y convenciones válidas para **todo** el repo.
   - `AGENTS.md` locales por servicio/módulo: solo lógica de negocio y
     particularidades propias de esa carpeta.
2. **Divulgación progresiva (Progressive Disclosure):**
   - Lo que solo se usa en tareas concretas va en `.agents/skills/<nombre>/`
     (se carga bajo demanda), nunca pegado en el `AGENTS.md` global.
   - Plantillas largas, tablas y manuales van en `references/` dentro de cada
     skill.
3. **Poda continua:**
   - Si una regla en prosa ya está cubierta por un linter, tipado o test en CI,
     **elimínala del prompt/AGENTS.md**.
   - Evita acumular skills duplicadas o sin uso; mantén el catálogo pequeño,
     claro y enfocado en procedimientos reales del equipo.

## Flujo paso a paso

1. **Audita los archivos de contexto existentes** (`AGENTS.md`, `GEMINI.md`,
   `.agents/skills/`).
2. **Detecta y corrige problemas comunes:**
   - Instrucciones genéricas que el modelo ya sabe → eliminar.
   - Reglas que deberían ser linter/test → migrar con `deterministic-guardrails`.
   - Bloques largos de un flujo específico en la raíz → mover a una skill.
   - Descripciones de skills vagas → reescribir `description` en tercera
     persona indicando exactamente **qué hace** y **cuándo activarla**.
3. **Verifica presupuesto de contexto:**
   - `AGENTS.md` raíz conciso y escaneable (idealmente < 150 líneas).
   - Cada `SKILL.md` directo y accionable, con sus anexos en `references/`.

## Validación de cierre

Reporta:
- Estructura resultante de `AGENTS.md` y `.agents/skills/`.
- Reglas duplicadas o movidas a checks deterministas.
- Reducción de ruido/tamaño lograda sin perder información crítica.