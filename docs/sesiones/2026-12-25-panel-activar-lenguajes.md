# 2026-12-25 · Activar y desactivar rutas y lenguajes desde el panel

Programa la [Etapa 17](../diseno/17-panel-modulos-y-lenguajes/), que el dueño aprobó hoy. Requisitos y reglas: [panel-modulos-y-lenguajes.md](../requerimientos/panel-modulos-y-lenguajes.md).

## Qué cambia

- `/admin` abre Programación y enseña sus lenguajes, cada uno con su interruptor, más el del módulo completo. Las demás rutas tienen uno. Apagar pide confirmación en la misma fila.
- El registro de actividad dice quién, qué y cuándo.
- Migración `0007_visibilidad.sql`: dos tablas nuevas. No toca ninguna existente.
- `s.curso(slug)` es el curso tal como se ofrece ahora; `s.cursos` son todos. Lo que se enseña al alumno sale del primero.

## Diferencias con la maqueta

- «Fuentes» sigue «En preparación» y las cuentas siguen en esta página: sus vistas propias son de la Etapa 15 y aún no existen.
- Una ruta apagada en `FLAGS` dice «Sin publicar» y explica qué encender en el servidor.
- El interruptor de apagar recarga la página con la confirmación en su fila; así funciona sin JavaScript.

## Pendiente

- La elección de lenguaje queda larga con siete tarjetas o más: conviene una maqueta con tarjetas más compactas.
