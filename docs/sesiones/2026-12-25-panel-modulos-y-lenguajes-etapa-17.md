# 2026-12-25 · Etapa 17: Panel administrador de módulos y lenguajes

## Qué se entregó

El dueño aprobó la actualización visual de «Resumen y rutas» de la Etapa 15 siguiendo [`docs/requerimientos/panel-modulos-y-lenguajes.md`](../requerimientos/panel-modulos-y-lenguajes.md) y se publicó en `docs/diseno/17-panel-modulos-y-lenguajes/` (`2` fuentes HTML interactivas + `28` capturas PNG en tema oscuro y claro).

- **`fuente/1-admin-modulos-lenguajes-pc.html` (`1440 px`, `16 PNG`):** cubre los estados `Cerrado (5 de 5)`, `Abierto (5 lenguajes)`, `Abierto (6 con Lua)`, `Confirmar lenguaje (COBOL)`, `Confirmar módulo`, `Módulo desactivado`, `Último lenguaje activo` y `PostgreSQL sin respuesta`. La fila `01 Programación` no lleva interruptor en su cabecera cerrada (`Ver lenguajes ▾`), muestra el interruptor `Módulo completo` al desplegarse, una lista vertical dinámica de lenguajes (`Python`, `JavaScript`, `COBOL`, `Ensamblador con lenguaje máquina`, `C` y `Lua` como recién agregado y desactivado), confirmación en la misma fila, pausa que conserva los estados guardados, bloqueo del último lenguaje activo y registro de actividad en vivo.
- **`fuente/2-admin-modulos-lenguajes-movil.html` (`390 px`, `12 PNG`):** adaptación táctil con KPIs 2×2, nombres largos con salto de línea limpio, píldoras bajo el nombre, interruptores siempre alineados a la derecha, confirmaciones inline a ancho completo y `Actividad reciente`. Cubre `Cerrado (5/5)`, `Abierto (6 con Lua)`, `Confirmar COBOL`, `Módulo en pausa`, `Último activo` y `BD sin respuesta`.

## Reglas confirmadas por el dueño (para Claude Code)

1. Desactivar un lenguaje lo quita de la portada, «¿Con qué lenguaje quieres aprender?» (`/empezar`) y Mi cuenta (`/cuenta`).
2. **Nadie pierde su avance:** quien estaba aprendiendo ese lenguaje escoge otro mientras tanto y, si se vuelve a activar, retoma donde iba.
3. Todo lenguaje recién agregado llega **desactivado** hasta que el administrador lo active.
4. Cada cambio en módulos, lenguajes o rutas queda guardado en el registro de actividad (**quién, qué y cuándo**).

Nota de alineación: mientras se preparaba la subida entró también **Lua (`LUA-1`, PR #109)** en `develop`. La maqueta de 6 lenguajes ya contempla `Lua` y usa una lista vertical dinámica para que futuros lenguajes aparezcan sin rediseñar la vista.

## Verificaciones realizadas

- **Inventario y enlaces:** `221 PNG` de etapas 1–17 + `36 PNG` en `comparativas/` (`257` total), `66 HTML`, `281` enlaces verificados (`0` rotos) y `0` huérfanos en etapas 13–17.
- **Rutas de fuentes locales:** `@font-face` en ambos HTML apunta a `../../../../internal/web/static/fonts/` (`Plus Jakarta Sans` y `JetBrains Mono`); comprobado con Playwright (`0` errores de consola o página).
- **Resolución y sin desbordamiento:** las 16 capturas de PC miden `1440 px` de ancho y las 12 móviles miden `390 px`; `0 px` de scroll horizontal en `1440`, `1366`, `1024`, `390` y `360 px`.
- **Contraste WCAG AA:** mínimo `5.05:1` en claro (`.pill-modulo`) y `6.59:1` en oscuro; distintivos `.lang-cod` en `15.24:1` (claro) y `13.21:1` (oscuro).
- **Pruebas interactivas:** expandir sin apagar el módulo, confirmar desactivar `COBOL` actualizando resumen y actividad, pausar y reactivar conservando `COBOL` en `false`, bloqueo del último lenguaje activo y bloqueo total con `Reintentar conexión` al caer PostgreSQL.
- **`make check`:** formato, `go vet`, pruebas de Go, guardrails y todos los entornos en verde.

## Decisión del dueño

Aprobado el **2026-12-25** («Vale subelos para que claude trabaje»). Solo documentación y maquetas; no modifica código de la aplicación, plantillas, `AGENTS.md` ni `CLAUDE.md`.
