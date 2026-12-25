# Sesión 2026-12-25 — Ruta en tarjetas, aula con el mismo marco y panel

- **Rama:** `feat/ruta-aula-panel` (desde `develop`). Maquetas 8, 9, 9c, 9d y 12 aprobadas por el dueño, en un solo pull request.
- **Qué hace:** partes y niveles en tarjetas; un marco de aula igual en las 7 rutas; terminal de una línea en Git, Linux y Seguridad; panel de administración con datos reales.
- **Decisión:** la terminal repite todos los comandos desde el estado inicial. Así no cambia el formato del borrador ni los validadores, y reabrir un reto da siempre el mismo resultado.
- **Límite conocido:** en 5 retos (`GIT-5.1.1`, `GIT-6.1.1`, `LIN-1.4.1`, `LIN-2.3.1`, `LIN-6.2.1`) un comando equivocado que cambia el estado obliga a pulsar «Reiniciar». En Seguridad pasa igual al salirse del alcance, y el mensaje lo dice.
- **Pendiente:** aula con varios archivos, revisión de fuentes, encender rutas desde el panel y registro de actividad.
- **Cómo deshacerlo:** revertir el PR. No hay migraciones.
