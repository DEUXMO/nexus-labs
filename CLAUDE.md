Lee y sigue [AGENTS.md](AGENTS.md): son las instrucciones de este repositorio.

## Skills en Claude Code

`.claude/skills` es un enlace a `.agents/skills`: las 17 skills se detectan solas. Toda tarea no trivial empieza cargando `nexus-mode`.

Algunas skills nombran herramientas de otros agentes. Aquí equivalen a:

| En la skill | En Claude Code |
|---|---|
| `lookup_skill` | `Skill` |
| `define_subagent`, `invoke_subagent` | `Agent`, solo si el dueño pide usar subagentes |
| `generative_ui` | maqueta HTML con capturas |
| `modern-web-guidance` | si no está disponible, `docs/diseno/` y las pruebas locales |
