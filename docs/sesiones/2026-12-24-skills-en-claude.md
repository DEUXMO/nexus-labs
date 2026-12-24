# Sesión 2026-12-24 — Skills del repositorio en Claude Code

- **Rama:** `mejoras/skills-en-claude` (desde `develop`). Mantenimiento: la app no cambia.
- **Qué se hizo:** `.claude/skills` enlaza a `.agents/skills` y `CLAUDE.md` traduce los nombres de herramientas de otros agentes. No se editó ninguna skill.
- **Control ajustado:** `internal/guardrails` fallaba al leer un enlace a carpeta. Ahora solo salta esos enlaces; los archivos se siguen revisando.
- **Pendiente:** los controles de secretos no revisan `.agents/`. Era así antes de este cambio.
- **Cómo deshacerlo:** revertir el PR.
