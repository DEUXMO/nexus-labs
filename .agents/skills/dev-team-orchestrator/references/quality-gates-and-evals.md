# Cómo Verificar que el Equipo Realmente Codifica Bien (4 Capas)

Confiar en prosa ("prometo que el código funciona") falla. Este sistema
demuestra calidad con **4 capas progresivas de evidencia**.

---

## Capa 1 — Compuertas deterministas automáticas (la máquina decide)

Toda entrega debe pasar sin excepciones ni bypasses (`biome-ignore`, `eslint-disable`,
`@ts-ignore`, casts `any` injustificados):

1. **Tipado estricto:** `tsc --noEmit` (TypeScript `strict: true`) o `mypy`/`pyright`.
2. **Lint y formato accionable:** `biome check .` / `ruff check .` con reglas
   en CI (`deterministic-guardrails`).
3. **Build real de todos los módulos:** compilar de punta a punta para detectar
   roturas en exportaciones o imports entre paquetes.
4. **Higiene de secretos:** `.gitignore` y revisión automática de cero credenciales
   o archivos `.env` en `git status` / CI.

---

## Capa 2 — Separación de poderes (`Autor ≠ Verificador`)

- `ui-ux-designer` define mockups, tokens WCAG y los 4 estados obligatorios
  antes de que `frontend-dev` implemente, y puede verificar fidelidad visual
  contra el mockup aprobado sin editar código de producción.
- `backend-dev` y `frontend-dev` escriben sus propios tests unitarios para
  avanzar rápido, pero **no se auto-aprueban**.
- **`qa-tester`** escribe pruebas independientes de aceptación y casos borde a
  partir de los criterios de `requirements-analyst`, sin editar `src/` para
  acomodar fallos.
- **`code-security-reviewer`** (solo lectura) audita el `git diff` completo
  buscando bugs lógicos, regresiones, incumplimientos de contrato y vulnerabilidades
  OWASP (`security-code-audit`), citando `archivo:línea` reales.

---

## Capa 3 — Evidencia real + Prueba doble (`autonomous-feedback-loop`)

1. **Ruta real de usuario:** además de tests en memoria/jsdom, levantar el
   servidor real en un puerto de prueba, enviar peticiones HTTP reales (`curl` o
   Playwright), verificar la respuesta **y** los efectos secundarios reales en
   disco o base de datos, limpiando los procesos temporales al terminar.
2. **Prueba doble obligatoria:** todo test de regresión o guardrail nuevo debe
   demostrar dos cosas:
   - **Falla** cuando existe el bug o la entrada/mutación prohibida.
   - **Pasa** cuando el código cumple la regla.
   *Un check que nunca se vio fallar no demuestra que proteja nada.*
3. **Honestidad epistémica:** toda afirmación de cierre declara si fue
   **medido** (ejecutado y observado), **inferido** o **supuesto**.

---

## Capa 4 — Prueba de Fuego (Smoke Benchmark) y Evals continuos

### Smoke Benchmark para validar un equipo o stack nuevo
Antes de soltar el equipo en un repositorio crítico, córrelo sobre una mini-app
controlada (como un *Task Tracker* CRUD) y exige:
- Spec con >= 4 criterios binarios de aceptación.
- Ownership disjunto sin colisiones entre devs paralelos.
- Tests independientes de `qa-tester` cubriendo happy path + casos negativos +
  persistencia tras reinicio + prueba HTTP en vivo.
- Auditoría de `code-security-reviewer` con 0 hallazgos Críticos/Altos abiertos.
- Cadena completa `lint && typecheck && test && build` en verde al cerrar.

### Mejora continua cuando algo falla (`agent-evals-and-refinement` + `/correct`)
Si un subagente falla o repite un error **2 o más veces**:
1. **No agregues más prosa** repetida al prompt salvo último recurso.
2. Haz un pase **`Reflect`**: revisa qué herramienta falló o qué archivo omitió leer.
3. Aplica **`/correct`** en orden estricto:
   `Arquitectura → Tipos → Lint con mensaje accionable → Test/CI → Prosa`.
4. Si modificas una skill o prompt del equipo, valida el cambio con **evals a
   ciegas** (`agent-evals-and-refinement`) antes de adoptarlo para evitar
   regresiones o *overfitting*.

### Métricas clave a vigilar
- **First-pass CI rate:** porcentaje de entregas que pasan `lint + typecheck + build` al primer intento.
- **Defectos detectados en Fase 4:** bugs o riesgos atrapados por `qa-tester` y `code-security-reviewer` antes del commit.
- **Bypasses de reglas:** siempre **0** (cero reglas silenciadas o tests debilitados).
