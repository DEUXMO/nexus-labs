# NEXUS LABS

Academia para aprender programación desde cero: siete rutas, de la primera línea de código
hasta desplegar y proteger una aplicación.

- **Servidor:** Go (biblioteca estándar) con plantillas HTML generadas en el servidor.
- **Base de datos:** PostgreSQL (Neon en producción).
- **Despliegue:** Render (plan gratis), automático al hacer Merge a `main`. Guía: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

## Arrancar en local

```bash
make run          # http://localhost:3000
make check        # pruebas antes de subir cambios
```

## Agentes de IA y skills

El repositorio incluye **17 skills** en [.agents/skills/](.agents/skills/), el enrutador [`nexus-mode`](.agents/skills/nexus-mode/SKILL.md) y el equipo permanente de **8 subagentes** ([`dev-team-orchestrator`](.agents/skills/dev-team-orchestrator/SKILL.md)) para que cualquier agente asimile el flujo de trabajo desde cero.

- Punto de entrada raíz: [AGENTS.md](AGENTS.md) (con punteros en [CLAUDE.md](CLAUDE.md) y [GEMINI.md](GEMINI.md)).
- Guía completa de agentes, subagentes y skills: [docs/AGENTES_Y_SKILLS.md](docs/AGENTES_Y_SKILLS.md).

Más detalle: [docs/README.md](docs/README.md) · Agentes y skills: [docs/AGENTES_Y_SKILLS.md](docs/AGENTES_Y_SKILLS.md) · Requerimientos: [docs/requerimientos/README.md](docs/requerimientos/README.md) · Diseño visual: [docs/diseno/README.md](docs/diseno/README.md) · Despliegue: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)
