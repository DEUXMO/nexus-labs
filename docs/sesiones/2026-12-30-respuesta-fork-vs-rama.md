# 2026-12-30 · Respuesta a la investigación «Fork vs. rama propia»

Responde a `2026-12-30-investigacion-colaborador-fork-vs-rama.md` (PR #193).

**Decisión del dueño:** Mario trabaja en su rama dentro del repositorio, como en un equipo. El fork es más cerrado y sigue siendo la opción para gente de fuera.

| Punto | Resultado |
|---|---|
| 1. `tests/metricas/` en `DELICADAS` | Hecho |
| 2. Dependencias y `docs/METRICAS.md` en `PROTEGIDO` | Hecho |
| 3. `CODEOWNERS` | Hecho, solo como aviso. Exigir la revisión bloquearía los PR del dueño: nadie aprueba los suyos |
| 4a. Exigir «Guardia de reglas» en las dos reglas | Sí, cuando el Guardia esté en `main` |
| 4b. Exigir también `Go` y `medir` en `develop` | No: se saltan en los PR de solo documentos, y esos PR esperarían para siempre |
| 4c. Quitar a Actions la aprobación de PR | No: es la misma casilla que le deja crearlos, y la publicación depende de ella |
| 5. Retirar #182 y `solo-mario` | No aplica con rama propia |
