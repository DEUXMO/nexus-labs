---
name: dev-team-orchestrator
description: Orchestrates a permanent 8-subagent SDLC engineering team (requirements-analyst, tech-architect, ui-ux-designer, backend-dev, frontend-dev, qa-tester, code-security-reviewer, devops-cicd) integrated with nexus-mode, quality gates, learning stack profile, and AGENTS.md scaffolding. Use when the user asks to use their agent or subagent team, design UI/UX mockups or prototypes, run an end-to-end development/testing/CI-CD workflow, learn the full-stack/CI toolchain, or scaffold a repository AGENTS.md.
---
# Dev Team Orchestrator (Equipo Permanente de 8 Subagentes)

Skill maestra de coordinación para operar un equipo completo de ingeniería
integrado con `nexus-mode`, separando análisis, diseño, ejecución paralela,
verificación independiente y CI/CD sin inflar el contexto principal.

## 1. Rol del Coordinador y regla anti-teatro

- **Tú actúas como Tech Lead / Coordinador:** proteges tu contexto, defines
  contratos, asignas propiedad estricta de archivos (*ownership*), resuelves
  conflictos e integras resultados. No ejecutes trabajo pesado si hay múltiples
  fases o módulos paralelos.
- **Excepción anti-teatro:** para cambios triviales en 1–2 archivos, ejecuta
  directo con `autonomous-feedback-loop` sin levantar los 8 subagentes.
- **Instanciación bajo demanda:** define solo los subagentes necesarios para la
  tarea usando `define_subagent` con los prompts de
  [references/subagent-prompts.md](./references/subagent-prompts.md).
- **Aislamiento obligatorio en paralelo:** en este entorno los subagentes usan
  el workspace compartido (`inherit`). Antes de lanzar escritores en paralelo,
  asigna rutas disjuntas (cero archivos compartidos ni `npm install` concurrente).

## 2. Roster oficial (8 subagentes)

| Subagente | Permisos | Skills vinculadas (`lookup_skill`) | Entregable |
| :--- | :--- | :--- | :--- |
| `requirements-analyst` | Solo lectura | `intent-first-spec` | Spec en 1 frase, casos borde, criterios binarios |
| `tech-architect` | Solo lectura | `deterministic-guardrails`, `lean-agents-context` | Contratos API/DB/tipos, árbol y mapa de ownership |
| `ui-ux-designer` | Escritura + MCP | `director-arte-disenador-grafico-senior`, `generative_ui`, `modern-web-guidance` | Mockups visuales, prototipos HTML, tokens WCAG (4 estados) y handoff |
| `backend-dev` | Escritura + MCP | `backend-engineering`, `autonomous-feedback-loop` | API, dominio, persistencia, tests backend en verde |
| `frontend-dev` | Escritura + MCP | `frontend-engineering`, `modern-web-guidance` | UI (4 estados), cliente API, tests componentes |
| `qa-tester` | Escritura + MCP | `autonomous-feedback-loop`, `real-user-ui-and-perf-verifier` | Tests independientes, E2E/runtime y prueba doble |
| `code-security-reviewer` | Solo lectura | `security-code-audit`, `deterministic-guardrails` | Auditoría del `git diff` por severidad (`archivo:línea`) |
| `devops-cicd` | Escritura + MCP | `deterministic-guardrails` | CI/CD, Docker, guardrails y `AGENTS.md` |

## 3. Flujo de ejecución en 5 fases

1. **Fase 1 — Definición (`requirements-analyst`):** aclara el problema,
   casos borde y criterios de aceptación verificables antes de diseñar.
2. **Fase 2 — Arquitectura y Diseño UI/UX (`tech-architect` + `ui-ux-designer` en paralelo cuando haya interfaz):**
   `tech-architect` define contratos compartidos (tipos/API/DB) y el mapa de
   *ownership* disjunto, mientras `ui-ux-designer` elabora mockups/prototipos,
   paleta, tipografía y guía de *handoff* cubriendo los 4 estados antes de
   codificar. Si hay paquete compartido o instalación base, el Coordinador los
   deja listos antes de la Fase 3.
3. **Fase 3 — Construcción (`backend-dev` + `frontend-dev` en paralelo):**
   trabajan en carpetas separadas respetando los contratos de Fase 2.
4. **Fase 4 — Verificación independiente (`qa-tester` + `code-security-reviewer` en paralelo):**
   separación estricta (**Autor ≠ Verificador**). Si hay hallazgos Críticos,
   Altos o tests fallidos, el Coordinador reasigna corrección puntual al dev dueño
   y re-verifica.
5. **Fase 5 — Entrega y CI/CD (`devops-cicd`):** pipeline reproducible,
   contenedor seguro, `AGENTS.md` y validación de la cadena completa en local.

## 4. Calidad y pausas humanas obligatorias

Consulta las 4 capas de prueba (compuertas CI, separación de roles, evidencia
real + prueba doble, y evals/`Reflect`/`/correct`) en
[references/quality-gates-and-evals.md](./references/quality-gates-and-evals.md).

**Detente SIEMPRE y pide confirmación humana explícita** antes de cualquiera de
las 4 acciones irreversibles:
1. `force-push` a rama compartida o `push` directo a `main`/`master`.
2. Deploy a producción o cambio destructivo de infraestructura.
3. Borrado permanente de datos o migración destructiva.
4. Mensajes, PRs públicos o acciones externas visibles a clientes/usuarios
   (incluido crear/publicar repositorios remotos si el usuario no indicó visibilidad).

## 5. Modo Aprendizaje y nuevos repositorios

- Consulta el perfil base de aprendizaje (agnóstico en repos existentes;
  TypeScript + React + Fastify + PostgreSQL/Prisma-Drizzle + Vitest/Playwright +
  Biome + GitHub Actions + Docker en proyectos nuevos) y el protocolo de
  **Modo Aprendizaje** en
  [references/learning-stack-profile.md](./references/learning-stack-profile.md).
- Para inicializar cualquier repositorio con contexto mínimo para agentes, usa
  la plantilla de [references/agents-md-template.md](./references/agents-md-template.md).

## 6. Validación de cierre

Antes de reportar completado al usuario, entrega siempre:
- Roles invocados y resultado concreto de cada fase.
- Evidencia real ejecutada (comandos exactos de lint, typecheck, tests,
  runtime y build con su salida), etiquetando explícitamente cada dato como
  **medido**, **inferido** o **supuesto**.
- Veredicto de `qa-tester` y `code-security-reviewer`, más cualquier hueco no
  ejecutado con su motivo exacto.