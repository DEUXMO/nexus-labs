# Sesión 2026-12-25 — Relevo y reparto entre agentes

- **Rama:** `ci/relevo-entre-agentes` (desde `develop`). Lleva `ci/` para que no se una sola: cambia las instrucciones de los agentes y la une el dueño.
- **Por qué:** las reglas de maquetas del PR #75 estaban en `CLAUDE.md`, que solo lee Claude, y «trabaja siempre sobre `develop`» se podía entender como hacer commits directos ahí.
- **Qué cambia:**
  - `AGENTS.md`: nuevo apartado «Maquetas y reparto entre agentes» en la sección 2, para todos los agentes.
  - `CLAUDE.md`: queda solo la rama de partida, aclarada, y el enlace a `AGENTS.md`.
- **Decisión del dueño:** Gemini hace las maquetas y Claude programa; primero se aprueba y se une la maqueta, después se programa.
- **Revisión:** Claude revisa las maquetas de Gemini y corrige lo que falte; el dueño aprueba el resultado.
- **Probado:** enlaces de los archivos cambiados. No cambia código de la aplicación.
- **Sin probar:** `make check` en local (Go no está instalado en este equipo); lo ejecuta la CI del PR.
- **Cómo deshacerlo:** revertir el PR.
