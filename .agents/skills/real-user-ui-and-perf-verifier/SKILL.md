---
name: real-user-ui-and-perf-verifier
description: Use this skill when verifying an application like a real user, running exploratory UI/API fuzzing to catch regressions before merge, or diagnosing and proving performance improvements with real traces, benchmarks, or memory snapshots instead of guessing.
---
# Real-User UI, Fuzzing & Performance Verifier

Los tests unitarios no bastan cuando un bug solo aparece al usar la app como
una persona real o bajo carga. Esta skill obliga a verificar con evidencia
observable en runtime.

## Principios

1. **Nunca diagnostiques rendimiento a ojo:** Si un agente analiza un problema
   de velocidad o memoria sin medir, suele equivocarse con total confianza.
   Siempre captura métricas/trazas reales antes y después.
2. **Prueba como usuario real:** Navega flujos reales (UI, CLI o API), combina
   acciones inesperadas (*fuzzing*) y revisa errores silenciosos en consola,
   red o logs.
3. **Invierte en tooling reproducible:** Si el agente no puede navegar o medir
   la app de forma confiable, construye primero un script o harness de prueba
   reproducible.

## Flujo paso a paso

1. **Define el escenario de usuario y la métrica:**
   - Flujo crítico a recorrer (p.ej. login → acción principal → guardado) o
     métrica objetivo (latencia p95, tiempo de arranque, uso de RAM, FPS).
2. **Captura la línea base real:**
   - Ejecuta el flujo real y guarda la evidencia inicial (logs, respuestas,
     tiempos, CPU profile o heap snapshot).
3. **Ejecuta verificación exploratoria (Fuzzing acotado):**
   - Prueba entradas vacías, caracteres especiales, doble clic/reintentos,
     estados límite, desconexiones o cambios rápidos de vista.
   - Registra cualquier excepción, warning crítico, estado corrupto o regresión
     visual.
4. **Compara antes vs. después (cuando es optimización o fix):**
   - Repite el mismo benchmark o recorrido en igualdad de condiciones.
   - Confirma que la mejora es real y no rompió funcionalidad vecina.
5. **Convierte el hallazgo en protección permanente:**
   - Todo bug real encontrado durante la verificación debe quedar cubierto por
     un test de regresión o check automatizado.

## Validación de cierre

Reporta siempre:
- Flujos recorridos y casos límite probados.
- Métricas/evidencia **antes vs. después** (o confirmación de cero errores en
  consola/logs/red).
- Nuevos tests de regresión agregados para los bugs descubiertos.