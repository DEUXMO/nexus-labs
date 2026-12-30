# 2026-12-30 · Limpiar ramas con la regla «solo-mario»

La limpieza de ramas unidas fallaba: «solo-mario» no deja borrar a `GITHUB_TOKEN`.

- Ahora borra con `UNIR_TOKEN`, el token del dueño del entorno `unir`. Sin él no falla: dice qué borraría.
- **La rama `Mario` no se borra nunca.** Es la única que la regla deja borrar, así que se habría perdido al unir su primer PR. Las ramas `mario/...`, una por tarea, sí se limpian.
- Corre desde `main` cuando cambia `develop` o `main`, y una vez al día.

**Cómo deshacerlo:** revertir el PR.
