# Sesión 2026-12-17 — Documentación de agentes y las 17 skills en el repositorio

## Qué se pidió

Dejar registradas y explicadas todas las skills y el equipo de agentes que usamos en el desarrollo dentro de un archivo de documentación claro, para que cualquier agente distinto (en ordenador o móvil) pueda entender y asimilar la configuración completa al abrir el proyecto.

## Decisión sobre repositorios

- Se aplicó **únicamente en `DEUXMO/nexus-labs`**, porque `DEUXMO/operacion-fortaleza` corresponde a la aplicación anterior congelada en producción hasta que esta la sustituya.

## Qué se hizo

- **Copia de las 5 skills faltantes dentro de `.agents/skills/`:**
  - `dev-team-orchestrator` (junto con sus referencias de `subagent-prompts.md`, `quality-gates-and-evals.md`, `learning-stack-profile.md` y `agents-md-template.md`), adaptando `fortaleza-mode` a `nexus-mode` en `SKILL.md`.
  - `backend-engineering`, `frontend-engineering`, `security-code-audit` (con lista de chequeo) y `security-audit-reporting` (con plantilla de informe).
  - Con ello quedan reunidas **las 17 skills completas** dentro de `.agents/skills/`.
- **Nueva guía centralizada ([`docs/AGENTES_Y_SKILLS.md`](../AGENTES_Y_SKILLS.md)):**
  - Inicio rápido y archivos de entrada (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) y lecturas previas obligatorias.
  - Tabla del equipo permanente de **8 subagentes** (`requirements-analyst`, `tech-architect`, `ui-ux-designer`, `backend-dev`, `frontend-dev`, `qa-tester`, `code-security-reviewer`, `devops-cicd`) con permisos, skills, entregables, reglas de aislamiento y excepción antiteatro.
  - Catálogo completo de las **17 skills** organizadas en 4 categorías.
  - Herramientas y apoyos externos (`modern-web-guidance`, consola `gh` de GitHub, Playwright y `axe-core`), aclarando qué hacer cuando otro agente no disponga de un complemento opcional.
  - Flujo estándar de 5 fases y límites no negociables en español sencillo.
- **Puntos de entrada actualizados:**
  - Creado [`GEMINI.md`](../../GEMINI.md) apuntando a [`AGENTS.md`](../../AGENTS.md) como espejo de [`CLAUDE.md`](../../CLAUDE.md).
  - Actualizados [`README.md`](../../README.md) (sección corta de agentes y skills + enlace directo), [`AGENTS.md`](../../AGENTS.md) (enrutador con `dev-team-orchestrator`, ingeniería backend/frontend y auditoría de seguridad) y [`docs/README.md`](../README.md) (reflejando que el PR #36 de Docker ya está en `main` y enlazando a `docs/AGENTES_Y_SKILLS.md`).

## Probado (`[medido]` antes de subir la rama)

- **`make check`:** `gofmt`, `go vet ./...`, los 9 paquetes de Go (incluidos los 13 guardrails), `677/677` comprobaciones de retos Python y JavaScript (`tests/entornos/programacion/probar.cjs`) y `96/96` retos Docker (`135` trampas rechazadas, `36` flujos reales `DOCK-6…8`, prueba `v: 2` en `DOCK-4.3.3` y seguridad de prototipos en `tests/entornos/docker/probar.cjs`) aprobados.
- **`git status --short`:** únicamente documentación y archivos bajo `.agents/skills/`, sin tocar código de aplicación ni rutas de despliegue/seguridad.
