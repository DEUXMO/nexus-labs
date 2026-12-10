# Verificación Formal, Acciones Irreversibles y Estándar Anti-Slop

## 1. Reglas de Verificación Formal (cuando los tests no alcanzan)

Aplica verificación formal únicamente en zonas de alto impacto donde los tests
de ejemplo rara vez cubren todas las combinaciones posibles:
- Concurrencia y *race conditions*.
- Reintentos, idempotencia y colas distribuidas.
- Máquinas de estado (*statecharts*), protocolos y parsers.
- Código *unsafe*, permisos críticos o cálculos financieros.

### 4 reglas obligatorias
1. **Prueba de mutación negativa:** cada invariante/propiedad debe haberse visto
   **fallar al menos una vez** en una versión deliberadamente rota. Si nunca
   falló, no demuestra nada.
2. **Cero relajación del modelo:** si el código real viola la propiedad,
   reporta el **contraejemplo exacto**. Jamás debilites la propiedad ni el
   modelo para que dé verde.
3. **Alcance y supuestos explícitos:** documenta qué cubre el modelo, bajo qué
   cotas/supuestos, y recuerda que pasar solo prueba seguridad *dentro* de esas
   cotas.
4. **Rastreo de sincronización (`last-in-sync commit`):** registra qué archivos
   y funciones cubre cada verificación formal y el último commit verificado. Si
   esos archivos cambian después, la verificación formal debe re-sincronizarse
   y re-ejecutarse (distinguiendo si se desactualizó el modelo o si hay un bug
   real en el producto).

## 2. Matriz de Autonomía vs. Pausa Obligatoria

- **Ejecutar sin interrumpir (reversible):** leer código, editar en rama de
  trabajo, correr tests/linters/verificación local, abrir PR listo para
  revisión.
- **Pausar SIEMPRE para aprobación humana (irreversible):**
  1. `git push --force` en rama compartida o push directo a `main`/`master`.
  2. Deploy a producción o cambio destructivo de infraestructura.
  3. Borrado permanente de datos o migración destructiva.
  4. Envío de mensajes/acciones externas visibles a clientes o terceros.

## 3. Estándar Anti-Slop (Código, Prosa y PRs)

### Código
- **Laziness Protocol:** prefiere el cambio más pequeño y completo; borrar
  código innecesario suele ser mejor que agregar capas.
- **Subtract Before You Add:** elimina rutas muertas o redundantes antes de
  introducir un nuevo diseño.
- **No-Comments:** elimina comentarios narrativos que solo repiten lo que ya
  dice el código (conserva únicamente comentarios que explican *por qué* existe
  una restricción o decisión no obvia).

### Prosa y reportes (`unslop`)
- Frases cortas y directas, voz activa, sin relleno corporativo ni jerga de IA.
- **Etiquetado epistémico:** cada afirmación técnica lleva su evidencia o
  indica explícitamente en la misma oración si fue **medida**, **inferida** o
  **supuesta**.

### Contrato de Pull Request (≤ 40 líneas)
- **Título:** `type(scope): subject` (p.ej. `fix(auth): prevent token race on refresh`).
- **Estado:** listo para revisión (no *draft* salvo que falte aprobación previa).
- **Cuerpo (máximo 40 líneas, en este orden exacto):**
  1. `Why` — problema raíz o necesidad.
  2. `What changed` — resumen concreto del diff.
  3. `Scope` — qué entra y **qué se decidió NO tocar a propósito y por qué**.
  4. `Tradeoffs` — compromisos asumidos.
  5. `Blast Radius` — áreas vecinas evaluadas y cómo se comprobó que siguen bien.
  6. `Verification` — comandos exactos corridos y evidencia real observada.
