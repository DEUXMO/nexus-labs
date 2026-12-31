# 2026-12-31 · Rutas como paquetes: la regla que impide volver a las listas a mano

Es el paso 7 del plan. Se adelanta al 6 (dividir `internal/web`) porque no depende de él y deja protegido lo ya hecho.

- **Regla nueva:** `TestWebNoNombraRutas` falla si un archivo de `internal/web` o una plantilla nombra una ruta. Las rutas se leen de las carpetas, así que también vale para las que vengan.
- **Lo que queda fuera, a propósito:** el icono (`partes.html`) y el color (`app.css`), que son diseño aprobado, y `traslado.go`, porque la app anterior solo tenía dos cursos. `TestCadaRutaTieneColor` avisa si a una ruta le falta el color.
- **Programación sin descripción en sus tarjetas:** la plantilla preguntaba por `programacion`. Ahora lo dice su ficha (`niveles_sin_resumen`).
- **Documentos:** `ARQUITECTURA.md` explica qué trae el paquete de una ruta.
- **Sin cambio visible:** las 687 respuestas comparadas antes y después son iguales.
