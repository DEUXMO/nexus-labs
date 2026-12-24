# Guía de agentes y skills — NEXUS LABS (`DEUXMO/nexus-labs`)

Este documento resume la configuración completa de agentes de inteligencia artificial, subagentes y skills que utiliza **NEXUS LABS** para desarrollar, probar, auditar y publicar cambios de forma segura. Su propósito es que cualquier agente nuevo (desde Antigravity, Gemini, Claude, Codex, Cursor u otra herramienta compatible, tanto en ordenador como en móvil) asimile de inmediato cómo trabajamos aquí sin depender de memoria previa ni archivos locales externos.

> **Alcance entre repositorios:** toda esta guía y las skills actualizadas viven en `DEUXMO/nexus-labs`. El repositorio anterior `DEUXMO/operacion-fortaleza` queda congelado como respaldo en producción hasta que esta reconstrucción lo sustituya.

---

## 1. Inicio rápido para un agente nuevo

1. **Punto de entrada automático:**
   - [AGENTS.md](../AGENTS.md): reglas obligatorias, idioma, comandos y enrutador corto.
   - [CLAUDE.md](../CLAUDE.md) y [GEMINI.md](../GEMINI.md): archivos espejo que redirigen a `AGENTS.md` según el agente utilizado.
2. **Lecturas obligatorias antes de proponer o tocar código:**
   - [Estado del proyecto](README.md): qué fases y cursos están ya en `main` y qué falta por activar.
   - [Especificación](ESPECIFICACION.md): qué se construye en cada fase y por qué.
   - [Mapa de funciones y zonas delicadas](FEATURE_MAP.md): dónde vive cada módulo y qué rutas exigen cuidado extra.
   - Última nota de sesión en [`docs/sesiones/`](sesiones/): decisiones recientes y estado real de las pruebas.
3. **Comprobación inicial del entorno:**
   - Ejecuta `git status`, `git log -n 5 --oneline` y `make check` para confirmar que partes desde la versión real de `main`.

---

## 2. Equipo permanente de 8 subagentes (`dev-team-orchestrator`)

Cuando una tarea abarca varias disciplinas (análisis, diseño visual, código de servidor, interfaz web, pruebas reales o revisión de seguridad), se coordina con el equipo permanente definido en [`dev-team-orchestrator`](../.agents/skills/dev-team-orchestrator/SKILL.md). Sus instrucciones listas para lanzar cada rol están en [`subagent-prompts.md`](../.agents/skills/dev-team-orchestrator/references/subagent-prompts.md).

| Subagente | Permisos | Skills vinculadas | Qué entrega y cuándo entra |
|---|---|---|---|
| `requirements-analyst` | Solo lectura | `intent-first-spec` | Al inicio de tareas ambiguas o nuevas: resume el objetivo en una frase, casos borde y criterios de aceptación verificables. |
| `tech-architect` | Solo lectura | `deterministic-guardrails`, `lean-agents-context` | Antes de programar cambios grandes: contratos de rutas/base de datos, arquitectura y reparto de archivos sin choques. |
| `ui-ux-designer` | Escritura + herramientas externas | `director-arte-disenador-grafico-senior` | Antes de rediseños o pantallas nuevas: maquetas visuales (en `docs/diseno/`), paleta, tipografía y los 4 estados de interfaz (carga, vacío, error y éxito). |
| `backend-dev` | Escritura + herramientas externas | `backend-engineering`, `autonomous-feedback-loop` | Implementa servidor Go, rutas HTTP, lógica de negocio, PostgreSQL y pruebas de servidor en sus rutas asignadas. |
| `frontend-dev` | Escritura + herramientas externas | `frontend-engineering` | Implementa plantillas HTML, CSS v2.5, entornos aislados en marco seguro (`sandbox`), accesibilidad y pruebas de interfaz. |
| `qa-tester` | Escritura + herramientas externas | `autonomous-feedback-loop`, `real-user-ui-and-perf-verifier` | Verifica de forma independiente flujos reales de usuario, pruebas de pantalla en navegadores, casos límite y métricas de velocidad. |
| `code-security-reviewer` | Solo lectura | `security-code-audit`, `security-audit-reporting`, `deterministic-guardrails` | Audita el código antes de abrir o cerrar un «Pull Request» (solicitud de cambio) buscando fallos de seguridad, exposición de soluciones o brechas en flujos automáticos. |
| `devops-cicd` | Escritura + herramientas externas | `deterministic-guardrails` | Cuida los flujos en `.github/workflows/`, `Dockerfile`, guardrails y la documentación operativa de entrega. |

### Reglas de funcionamiento del equipo

- **Excepción antiteatro:** si el arreglo afecta 1 o 2 archivos sencillos, un solo agente lo resuelve directo con `autonomous-feedback-loop`, sin levantar los 8 subagentes.
- **Propiedad exclusiva de archivos en paralelo:** nunca trabajan dos subagentes editando el mismo archivo a la vez ni ejecutando instalaciones simultáneas de paquetes.
- **Autor distinto de verificador:** quien escribe el código no firma su propia revisión de calidad (`qa-tester`) ni de seguridad (`code-security-reviewer`).
- **Escalera de confianza (`trust-ladder-orchestrator`):** el nivel actual en `AGENTS.md` es **Nivel 1 (observar y corregir)**: un plan aprobado por el dueño antes de editar código, y pausa obligatoria antes de cualquier acción irreversible.

---

## 3. Catálogo de las 17 skills en `.agents/skills/`

Todas las skills del proyecto están guardadas dentro de [`.agents/skills/`](../.agents/skills/) para que estén disponibles al clonar el repositorio, sin depender de carpetas personales externas. Toda tarea no trivial entra por **`nexus-mode`**.

**Claude Code** solo detecta skills en `.claude/skills/`, por eso esa ruta es un enlace a `.agents/skills/`. Hay una sola copia: se edita siempre en `.agents/skills/`.

### Coordinación y alcance

| Skill | Archivo | Cuándo se usa |
|---|---|---|
| `nexus-mode` | [SKILL.md](../.agents/skills/nexus-mode/SKILL.md) | Enrutador maestro automático para toda tarea técnica; decide qué skill y qué verificación mínima aplican en este repositorio. |
| `dev-team-orchestrator` | [SKILL.md](../.agents/skills/dev-team-orchestrator/SKILL.md) | Coordina las 5 fases y los 8 subagentes permanentes junto con sus compuertas de calidad ([guía de calidad](../.agents/skills/dev-team-orchestrator/references/quality-gates-and-evals.md)). |
| `intent-first-spec` | [SKILL.md](../.agents/skills/intent-first-spec/SKILL.md) | Aclara la meta en una frase, destapa supuestos ocultos y fija criterios binarios antes de escribir código. |
| `swarm-coordinator-agent` | [SKILL.md](../.agents/skills/swarm-coordinator-agent/SKILL.md) | Divide tareas grandes o varios frentes en unidades sin conflictos entre archivos y consolida el resultado. |
| `trust-ladder-orchestrator` | [SKILL.md](../.agents/skills/trust-ladder-orchestrator/SKILL.md) | Controla el nivel de autonomía permitido por el dueño y los requisitos semanales para subir o bajar de nivel. |

### Ingeniería y diseño

| Skill | Archivo | Cuándo se usa |
|---|---|---|
| `backend-engineering` | [SKILL.md](../.agents/skills/backend-engineering/SKILL.md) | Diseño e implementación de rutas HTTP en Go, PostgreSQL, autenticación, permisos, migraciones y pruebas de servidor. |
| `frontend-engineering` | [SKILL.md](../.agents/skills/frontend-engineering/SKILL.md) | Componentes web en HTML, CSS v2.5 y JavaScript limpio, estados completos, responsividad y entornos aislados. |
| `director-arte-disenador-grafico-senior` | [SKILL.md](../.agents/skills/director-arte-disenador-grafico-senior/SKILL.md) | Propuestas visuales previas, sistemas de color y tipografía, crítica de diseño y maquetas antes de programar interfaz. |
| `autonomous-feedback-loop` | [SKILL.md](../.agents/skills/autonomous-feedback-loop/SKILL.md) | Ciclo de verificación propia en runtime (compilar, probar, revisar impacto lateral y comprobar el fallo/solución reales). |
| `safe-shipping-feature-flags` | [SKILL.md](../.agents/skills/safe-shipping-feature-flags/SKILL.md) | Separa mantenimiento de cambios visibles o de alto riesgo y protege funciones nuevas tras interruptores en `internal/flags`. |

### Calidad, pruebas y seguridad

| Skill | Archivo | Cuándo se usa |
|---|---|---|
| `real-user-ui-and-perf-verifier` | [SKILL.md](../.agents/skills/real-user-ui-and-perf-verifier/SKILL.md) | Valida pantallas como un alumno real con Playwright, revisa capturas en ordenador y móvil, accesibilidad y tiempos de carga. |
| `security-code-audit` | [SKILL.md](../.agents/skills/security-code-audit/SKILL.md) | Auditoría defensiva de código, cabeceras CSP, aislamiento de marcos y rutas ([lista de chequeo](../.agents/skills/security-code-audit/references/owasp-audit-checklist.md)). |
| `security-audit-reporting` | [SKILL.md](../.agents/skills/security-audit-reporting/SKILL.md) | Estructura informes de seguridad claros por severidad con verificación tras cada corrección ([plantilla](../.agents/skills/security-audit-reporting/references/audit-report-template.md)). |
| `deterministic-guardrails` | [SKILL.md](../.agents/skills/deterministic-guardrails/SKILL.md) | Convierte reglas repetidas y errores evitables en pruebas fijas que bloquean en CI (`internal/guardrails/guardrails_test.go`). |

### Mejora continua e higiene

| Skill | Archivo | Cuándo se usa |
|---|---|---|
| `agent-evals-and-refinement` | [SKILL.md](../.agents/skills/agent-evals-and-refinement/SKILL.md) | Evaluaciones ciegas A/B antes de modificar o adoptar una skill nueva para evitar regresiones. |
| `pr-sampling-and-system-audit` | [SKILL.md](../.agents/skills/pr-sampling-and-system-audit/SKILL.md) | Revisa lotes de cambios recientes para detectar fallos repetidos y mejorar los controles del repositorio. |
| `lean-agents-context` | [SKILL.md](../.agents/skills/lean-agents-context/SKILL.md) | Mantiene `AGENTS.md` y las guías cortas, modulares y sin texto redundante. |

---

## 4. Herramientas externas y apoyos del entorno

Además de las skills guardadas en `.agents/skills/`, el flujo de trabajo se apoya en estas herramientas cuando están disponibles:

- **`modern-web-guidance`:** consulta de prácticas actuales para HTML, CSS y DOM en el navegador (por ejemplo, `<dialog closedby="any">`, tablas adaptables o accesibilidad) cuando el agente tenga ese recurso conectado en su sesión. Si tu entorno no lo incluye, sigue las decisiones ya probadas en `docs/diseno/` y las pruebas locales.
- **`gh` (herramienta de línea de comandos de GitHub):** se usa para abrir cada «Pull Request» (solicitud de cambio) lanzando `gh workflow run auto-pr.yml -f rama=<rama>`, rellenar su clasificación con `gh pr edit` y esperar el resultado de las revisiones automáticas con `gh run watch`. Si trabajas desde un entorno sin `gh`, sube tu rama y sigue las instrucciones de creación de PR descritas en [AGENTS.md](../AGENTS.md).
- **Playwright (`make ui`) y `axe-core` (`make metricas`):** ejecutan pruebas de escritorio y móvil (temas claro y oscuro), capturan pantallas reales para revisión visual y comprueban los límites de [METRICAS.md](METRICAS.md).

---

## 5. Flujo estándar en 5 fases y reglas no negociables

Todo cambio completo sigue este recorrido:

1. **Definición (`requirements-analyst`):** acotar problema, alcance y criterios binarios.
2. **Arquitectura y diseño visual (`tech-architect` + `ui-ux-designer`):** contratos claros y propuesta visual aprobada (guardada en `docs/diseno/`) antes de implementar pantalla.
3. **Construcción (`backend-dev` / `frontend-dev`):** cambios mínimos y limpios sobre una rama nueva con prefijo válido (`agente/`, `fase*/`, `feat/`, `fix/`, `docs/`, `mejoras/`, `seguridad/`, `ci/`).
4. **Verificación independiente (`qa-tester` + `code-security-reviewer`):** `make check`, `make ui`, `make metricas`, revisión visual de capturas y auditoría de seguridad en verde.
5. **Entrega y seguimiento (`devops-cicd` + `gh`):** abrir PR con `auto-pr.yml`, clasificar en la plantilla (mantenimiento verificable, cambio visible o alto riesgo), subir nota en `docs/sesiones/` para disparar CI y esperar todo en verde.

### Recordatorio rápido de límites fijos

- Responde siempre en **español sencillo** (nombra y explica cualquier botón o término externo en inglés, como «Merge» —unir en GitHub— o «Pull Request» —solicitud de cambio—).
- Explica qué entendiste y tu plan antes de implementar; espera aprobación del dueño.
- Nunca hagas `push` directo a `main`.
- No cambies identificadores heredados (`LOG-n`, `DOCK-n`) ni edites migraciones ya publicadas en `internal/db/migrations/`.
- Cero secretos en código y cero `<script>`, `style=` ni `onclick=` en línea dentro de plantillas (los bloquea la CSP).
