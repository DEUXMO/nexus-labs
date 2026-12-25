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

## Vistas, mockups y relevo entre agentes

- Trabaja siempre sobre la rama **`develop`** (en Claude Code web elige `develop` al abrir la tarea; en IDE ejecuta `git pull` en `develop`).
- Antes de tocar cualquier pantalla o plantilla, lee el bloque **«Vistas vigentes y relevo entre agentes»** en [docs/diseno/README.md](docs/diseno/README.md) y abre las imágenes `.png` (y los `.html` en `fuente/` si existen) de la etapa marcada como vigente o pendiente.
- No mezcles etapas históricas (1 a 11) ni los análisis de [docs/diseno/comparativas/](docs/diseno/comparativas/) con el diseño vigente salvo que el dueño lo pida expresamente.
- Al cerrar una vista nueva aprobada, guarda sus `.png` (y `.html` si aplica) en la siguiente carpeta numerada de `docs/diseno/`, actualiza `docs/diseno/README.md` y registra la nota en `docs/sesiones/`.

