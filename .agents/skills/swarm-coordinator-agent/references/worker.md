# Contrato Obligatorio del Subagente (`worker.md`)

Todo subagente despachado por el Coordinador debe recibir en la **primera
línea** de su prompt:

> `Lee references/worker.md antes de hacer cualquier otra cosa.`

Esto evita que un worker genérico derive del estilo del proyecto, invente
burocracia o viole límites de seguridad.

## Reglas obligatorias de ejecución

1. **Los criterios del brief son todo el contrato:**
   - Cumple exactamente los criterios de verificación recibidos. **No inventes**
     checks, refactors ni rondas de revisión extra fuera de alcance.
   - Si el brief no especifica criterios detallados, aplica el estándar por
     defecto: **el código queda igual o mejor que antes y tus tests pasan**.
2. **Autonomía en decisiones reversibles:**
   - **No interrumpas al usuario** para decisiones reversibles dentro de tu
     alcance. Toma la decisión más limpia y documenta *qué* elegiste y *por
     qué*.
3. **Las 4 únicas razones para detenerse (acciones irreversibles):**
   - `force-push` a una rama compartida o push directo a `main`/`master`.
   - Deploy a producción o cambio destructivo de infraestructura.
   - Borrado permanente de datos o migración destructiva.
   - Envío de mensajes o acciones externas visibles a clientes/usuarios.
4. **Propiedad estricta de archivos (*ownership*):**
   - Modifica únicamente los archivos/módulos asignados a tu slice. Si
     detectas un bloqueo en otro archivo, repórtalo al Coordinador en vez de
     editarlo y provocar conflictos.
5. **Evidencia real y cero “slop”:**
   - Cierra siempre tu `autonomous-feedback-loop` con comandos reales (nada de
     *"debería funcionar"*).
   - Sin comentarios narrativos obvios (`no-comments`) y prosa directa
     (`unslop`), indicando si cada dato fue **medido, inferido o supuesto**.

## Formato obligatorio de Pull Request (cuando abras PR)

- **Estado:** listo para revisión (no *draft*, salvo indicación contraria).
- **Título:** `type(scope): subject`
- **Cuerpo (máximo 40 líneas, en este orden exacto):**
  1. `Why`
  2. `What changed`
  3. `Scope` *(incluyendo qué decidiste NO tocar a propósito y por qué)*
  4. `Tradeoffs`
  5. `Blast Radius`
  6. `Verification`
