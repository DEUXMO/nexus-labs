# Panel de administrador: módulos y sus lenguajes

**Para Gemini (maqueta) y Claude (código).** Pedido del dueño, 2026-12-25. Actualiza la vista «Resumen y rutas» de la [Etapa 15](../diseno/15-panel-administrador/). Según `AGENTS.md`, primero va la maqueta y, cuando el dueño la apruebe y esté unida en `develop`, se programa.

## Qué pidió el dueño

- **Programación es el módulo** y cada lenguaje es un **submódulo** dentro de él, con su propio motor.
- Al abrir Programación en el panel no se apaga el módulo de golpe: **salen los lenguajes que tiene dentro**, y él activa o desactiva cada uno.
- Además puede **activar o desactivar el módulo completo**, para que el estudiante no lo vea.
- La lista sale sola: al agregar un lenguaje aparece en el panel sin rediseñar nada.

## Lenguajes

| Lenguaje | Id | Niveles | Estado |
|---|---|---|---|
| Python | `py` | 19, compartidos con JavaScript | en el curso |
| JavaScript | `js` | 19, compartidos con Python | en el curso |
| COBOL | `cob` | 8 propios (`COB-1` a `COB-8`) | en el curso |
| Ensamblador con lenguaje máquina | `asm` | 6 propios (`ASM-1` a `ASM-6`) | en el curso |
| C | `c` | 8 propios (`C-1` a `C-8`) | en el curso |
| Lua | `lua` | 8 propios (`LUA-1` a `LUA-8`) | en el curso |
| Prolog | `pro` | 8 propios (`PRO-1` a `PRO-8`) | en el curso |
| Forth | `for` | 8 propios (`FOR-1` a `FOR-8`) | en el curso, desactivado hasta que lo actives |
| Fortran | `ftn` | 8 propios (`FTN-1` a `FTN-8`) | en el curso, desactivado hasta que lo actives |
| TypeScript | `ts` | 8 propios (`TS-1` a `TS-8`) | en el curso, desactivado hasta que lo actives |

La maqueta tiene que verse bien con 7 lenguajes y también con 10.

## Qué debe mostrar la maqueta

1. **Módulo cerrado:** la fila de Programación como hoy, más cuántos lenguajes están activos («7 de 7 lenguajes activos»).
2. **Módulo abierto:** un interruptor para todo el módulo y, debajo, una fila por lenguaje con su nombre, sus niveles y su interruptor.
3. **Confirmar antes de desactivar** un lenguaje o el módulo, en la misma fila, como ya se hace al ocultar una ruta.
4. **Módulo desactivado:** sus lenguajes se ven, pero en pausa. Al volver a activarlo, cada uno recupera su estado.
5. **Último lenguaje activo:** no se puede desactivar solo; se explica que para eso está el interruptor del módulo.
6. **Base de datos sin respuesta:** los interruptores quedan bloqueados, con el aviso y el botón «Reintentar conexión» que ya existen.
7. PC (1440 px) y móvil (390 px), en claro y oscuro.

Las demás rutas siguen con un solo interruptor.

## Propuesta de comportamiento (la confirma el dueño con la maqueta)

- Desactivar un lenguaje lo quita de «¿Con qué lenguaje quieres aprender?», de Mi cuenta y de la portada.
- **Nadie pierde su avance.** Quien estaba aprendiendo ese lenguaje escoge otro mientras tanto y, si se vuelve a activar, sigue donde iba.
- Un lenguaje recién agregado llega **desactivado**: el dueño lo activa cuando quiera mostrarlo.
- Cada cambio queda en el registro de actividad: quién, qué y cuándo.

## Cómo quedó en el código

Programado a partir de la [Etapa 17](../diseno/17-panel-modulos-y-lenguajes/). Los ajustes viven en la tabla `site_visibility` y el registro en `admin_activity` (migración 0007, `internal/ajustes`). Las reglas están en `internal/web/visibles.go`.

- Se ve lo que está publicado en `FLAGS` **y** activo en el panel. Lo apagado en `FLAGS` no se puede abrir desde aquí.
- Al estrenar el panel no cambia nada de lo que ya se veía: los siete lenguajes ya publicados siguen activos, Prolog incluido. **Los siguientes llegan desactivados.**
- Quien tenía abierto un reto de un lenguaje recién desactivado puede terminarlo y se guarda.
- Si se desactiva Python a quien ya hizo retos, sigue con JavaScript mientras tanto y vuelve a Python cuando se reactiva. Igual al revés.
- Un cambio se ve al momento; con dos copias del servidor a la vez (durante un despliegue), en unos 15 segundos.
