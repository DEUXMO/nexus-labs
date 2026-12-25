# Sesión 2026-12-25 — Panel: rutas, lenguajes, cuentas y actividad (Etapas 15 y 17)

- **Rama:** `feat/panel-modulos-y-lenguajes`, sobre `feat/etapa-16-estudiante` (PR #118). Requisitos: `docs/requerimientos/panel-modulos-y-lenguajes.md`.
- **Qué hace:** desde `/admin` se encienden y apagan rutas y lenguajes, con confirmación. `/admin/cuentas` busca, filtra y cambia roles, y enseña el registro: quién, qué y cuándo.
- **Base de datos:** migración `0007` (`admin_settings`, `admin_activity`). Solo añade tablas.
- **Lenguajes:** los 7 que ya se ofrecían siguen encendidos. **Uno nuevo llega apagado:** tras publicarlo hay que activarlo en el panel. Sin base de datos (local y pruebas) se ofrecen todos.
- **Nadie pierde avance:** si su lenguaje se apaga, el alumno escoge otro. Con Python apagado puede seguir en JavaScript aunque tenga retos hechos, y vuelve solo a Python al reactivarlo.
- **`FLAGS` manda:** una ruta apagada en Render sale «En borrador» y el panel no la enciende.
- **Sin JavaScript:** el interruptor apagado se envía directo; el encendido abre la confirmación en la misma fila.
- **Copia en memoria:** las páginas no consultan la base por cada visita. Se renueva al arrancar, al abrir `/admin` y tras cada cambio. Con más de un servidor habría que renovarla cada cierto tiempo.
- **Diferencias con la maqueta, a propósito:** no hay pestaña ni cifras de fuentes oficiales, porque todavía no existe esa revisión.
- **Falta:** `/admin/fuentes`.
- **Cómo deshacerlo:** revertir el PR. Las tablas pueden quedarse: nadie más las usa.
