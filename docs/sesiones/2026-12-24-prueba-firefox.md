# Sesión 2026-12-24 — Aviso normal de Firefox en la prueba «desde cero»

- **Rama:** `fix/prueba-firefox-descarga-cancelada` (desde `develop`). Mantenimiento: solo cambia una prueba.
- **Qué pasaba:** al cambiar de reto, Firefox anota `NS_BINDING_ABORTED` porque canceló la descarga de Python. Es normal y las demás pruebas ya lo ignoraban; la nueva, no. Dejó en rojo el PR #52.
- **Qué se probó:** prueba de pantalla completa en Chromium. Firefox y WebKit los prueba la CI.
- **Cómo deshacerlo:** revertir el commit.
