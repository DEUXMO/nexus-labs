# 2026-12-30 · Guardia de reglas

El dueño pidió impedir que un colaborador, o su asistente, cambie un workflow para que se apruebe su propio trabajo.

- **`guardia.yml` corre con el código de `main`** (`workflow_run`). Un PR no puede cambiar a su guardia.
- **No se usó `pull_request_target`**, lo que más se recomienda: GitHub lo bloquea por defecto en repositorios públicos y nuestras reglas ya lo prohíben.
- **No juzga la intención**, mira hechos: qué archivos se tocan, qué pruebas desaparecen o se saltan y qué permisos gana un workflow.
- **Al dueño no lo frena**; le avisa si uno de sus workflows gana permisos o deja pasar errores.
- **Se abre solo con un «Approve» del dueño** en ese commit exacto.
- Pasos en GitHub y lo que no cubre: `docs/DESPLIEGUE.md`, «Quién vigila a los vigilantes».

**Cómo deshacerlo:** quitar `Guardia de reglas` de las revisiones obligatorias y revertir el PR, en ese orden.
