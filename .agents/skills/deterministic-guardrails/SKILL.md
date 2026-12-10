---
name: deterministic-guardrails
description: Use this skill when establishing safety boundaries, hardening a repository for autonomous AI agents, running /correct to convert recurring mistakes into deterministic constraints (architecture, types, actionable lint, tests, CI, or formal verification), auditing prose rules (/no-prose), or enforcing irreversible-action gates and anti-slop PR standards.
---
# Deterministic Guardrails (Método 3 — Completo)

Los guardrails son el **sistema inmunológico** de un repositorio operado por
agentes autónomos: no evitan que un agente intente equivocarse, pero impiden
que el error cause daño real.

> **Diferencia fundamental:** una **`SKILL` sugiere** (*«no hagas X»*); un
> **`GUARDRAIL` bloquea en CI automáticamente sin preguntar** (p.ej. guardar
> contraseñas sin cifrar, usar patrones prohibidos de framework/hooks como
> `useEffect(..., [])` indebidos, o dejar comentarios narrativos obvios). Un
> CI estricto sería molesto para humanos, pero **los agentes absorben esa
> fricción**.

## 1. Arquitectura pensada para agentes (*“Camino más corto = Camino correcto”*)

Diseña el repositorio para agentes, no solo para humanos (enfoque *Arquitectura
“Dune”*):
- **«Cada funcionalidad, su sitio»:** organiza el código en carpetas verticales
  por funcionalidad (`features/registro/`, `features/barra-lateral/`,
  `features/pull-requests/`) en lugar de dispersarlo por capas técnicas donde
  el agente se pierde.
- **Fronteras duras verificadas por CI:** separa estrictamente zonas críticas
  (p.ej. `lógica pesada / main` ✕ `interfaz / renderer`) y haz que el CI
  compruebe automáticamente qué parte puede depender de cuál.
- **Principio maestro (`CAMINO MÁS CORTO = CAMINO CORRECTO`):**
  ```text
  TAREA ──▶ REGLAS ──▶ IMPORTS ──▶ CHECK CI ──▶ ✅ ACEPTAR / ❌ BLOQUEAR
  ```
  El camino más natural y corto para el agente debe cumplir las reglas por
  construcción; cualquier atajo indebido debe chocar de inmediato contra CI.

## 2. La Pirámide Invertida y el orden estricto de `/correct`

Cuando un agente repite el **mismo error por 2ª o 3ª vez**, agregar otra línea
de recordatorio en `AGENTS.md` falla: volverá a olvidarlo. Convierte el error
en un bloqueo automático siguiendo este **orden estricto** (ver tabla completa
en [inverted-pyramid.md](./references/inverted-pyramid.md)):

1. **Arquitectura / estructura:** haz que el estado inválido o la dependencia
   prohibida sea **imposible de escribir** (fronteras entre capas, validación
   en los bordes — *Boundary Discipline*). Evita la *“arquitectura orgánica”*
   de proyectos *vibe-coded* sin restricciones; si la base está podrida,
   evalúa un refactor/reescritura estructural antes de escalar agentes.
2. **Sistema de tipos:** tipos estrictos que bloqueen datos inválidos en
   compilación.
3. **Lint o script custom con mensaje accionable:** el mensaje de error debe
   indicar **la regla violada** Y **exactamente cómo corregirlo** para que el
   agente se auto-corrija en un solo turno.
4. **Tests estructurales / de regresión / compuertas de CI** (incluidos checks
   de seguridad de datos, p.ej. contraseñas sin cifrar, secretos y patrones
   prohibidos de framework).
5. **Prosa (`AGENTS.md` / skills):** último recurso. Audita periódicamente la
   prosa dirigida a agentes (**`/no-prose`**) y reemplaza por código/lint/CI
   toda regla que pueda verificarse automáticamente.

> **Prueba doble obligatoria de todo guardrail nuevo:**
> 1. Demuestra que atrapa un **caso real del historial** del proyecto.
> 2. **Rompe la regla a propósito** (mutación negativa) y confirma que el
>    guardrail **falla** — *un check que nunca falló no ha probado nada*.

## 3. Verificación formal (cuando los tests no alcanzan)

Para código donde un fallo duele mucho y los tests rara vez llegan
(**concurrencia, race conditions, reintentos, máquinas de estado/statecharts,
parsers o código unsafe**), aplica verificación formal (p.ej. TLA+ o
verificadores de invariantes — ver reglas exactas en
[formal-and-pr-guardrails.md](./references/formal-and-pr-guardrails.md)):
- Toda propiedad debe haber fallado al menos una vez en una versión rota a
  propósito.
- Si el código actual viola la propiedad, reporta el **contraejemplo** —
  **nunca** relajes la propiedad o el modelo para forzar un verde.
- Registra archivos/funciones cubiertos, límites/supuestos y el **último
  commit sincronizado** para re-verificar cuando ese código cambie.

## 4. Frontera de autonomía: las 4 acciones irreversibles

No frenes al agente pidiendo permiso por trabajo reversible (editar en rama,
correr tests, refactorizar local). **Detente SIEMPRE y exige confirmación
humana antes de estas 4 acciones irreversibles:**

1. **`force-push` a una rama compartida** o push directo a `main`/`master`.
2. **Deploy a producción** o cambios irreversibles de infraestructura.
3. **Borrado de datos** o migraciones destructivas.
4. **Mensajes o acciones externas visibles a clientes/usuarios.**

Además, aplica mínimo privilegio en credenciales y bloquea secretos en Git/logs
con *secret scanning* en pre-commit y CI.

## 5. Guardrails contra el “AI Slop” (código, prosa y PRs)

Consulta las reglas exactas en
[formal-and-pr-guardrails.md](./references/formal-and-pr-guardrails.md):
- **Código mínimo:** *Laziness Protocol* (cambio mínimo completo), *Subtract
  Before You Add* (borra caminos muertos antes de añadir nuevos) y cero
  comentarios narrativos redundantes (`no-comments`).
- **Prosa honesta (`unslop`):** frases directas sin jerga de IA; cada
  afirmación lleva evidencia o declara explícitamente si fue **medida, inferida
  o supuesta**.
- **Contrato de PR (≤ 40 líneas):** título `type(scope): subject` y secciones
  en orden: `Why`, `What changed`, `Scope` (incluyendo qué decidió *no* tocar y
  por qué), `Tradeoffs`, `Blast Radius`, `Verification`.

## Validación de cierre

Antes de terminar, confirma:
- Prueba positiva (código limpio pasa) **y** prueba negativa (violación
  provocada falla con mensaje accionable).
- Ninguna supresión de lint, bypass de CI ni secreto expuesto.
- Regla en prosa eliminada de `AGENTS.md` si quedó cubierta por código/CI.