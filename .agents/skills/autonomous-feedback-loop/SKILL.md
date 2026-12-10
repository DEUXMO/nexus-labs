---
name: autonomous-feedback-loop
description: Use this skill when implementing features, fixing bugs, or setting up a self-verifying workflow where the agent must close the feedback loop by running real checks (build, types, tests, runtime behavior, feature-map navigation, blast-radius checks, and real traces/logs) before declaring a task complete.
---
# Autonomous Feedback Loop (Método 1 — Completo)

El cuello de botella del desarrollo con IA no es generar código, sino
**verificarlo**. Mientras el humano sea el verificador manual (abriendo la app,
copiando capturas/errores), es imposible escalar agentes en paralelo.

Ningún cambio está terminado hasta **demostrar con evidencia real** que
funciona, que sus efectos secundarios son correctos y que no rompió nada fuera
del diff.

## Reglas no negociables de evidencia ("Prove It Works")

1. **Cero diagnósticos "a ojo":** Antes de proponer una causa raíz, lee el
   código real involucrado (usa subagentes de lectura si el módulo es grande)
   y reproduce el fallo en runtime. Nunca afirmes una causa sin haber leído el
   código y visto la evidencia.
2. **Ruta real de usuario (cero atajos internos):** Verifica recorriendo el
   flujo real del usuario final (UI/CDP, CLI, simulador o API real). **No**
   uses setters internos, mocks artificiales ni endpoints solo-para-tests para
   fingir que funciona.
3. **Acción + Resultado + Efectos secundarios:** Recolecta evidencia del estado
   previo/acción, del estado final **y de los efectos secundarios reales**
   (archivos escritos, filas en DB, eventos/mensajes enviados, logs sin
   errores). Una sola captura final no basta.
4. **Desconfía de `--dry-run`:** Verifica qué omite realmente un modo dry-run
   antes de asumir que es seguro o inocuo (algunos igual tocan red o estado).
5. **Nunca debilites una prueba:** Si falta un prerrequisito (credencial,
   servicio, fixture), **falla explícitamente y documenta el motivo**. Jamás
   recortes ni suavices la verificación para forzar un verde.
6. **Una skill de verificación sin ejecutar es solo un borrador:** Al crear
   tooling o una skill `verify-<app>`, ejecútala completa de punta a punta
   antes de entregarla: `arranque + señal de readiness → doctor → operar 1
   feature real → recolectar evidencia → limpieza (cleanup) → confirmar que la
   evidencia sobrevivió`.

## Flujo paso a paso

1. **Define qué se va a probar (Intención + Check binario):**
   - Formula en 1 frase el comportamiento esperado y el check concreto que
     puede pasar o fallar.
2. **Línea base (Red) y lectura real:**
   - Lee el código real afectado y reproduce el fallo o mide la métrica base
     antes de editar.
3. **Implementación acotada:**
   - Aplica el cambio mínimo completo dentro del alcance acordado.
4. **Cierra el bucle por capas:**
   Ejecuta en orden (ver detalle en
   [verification-checklist.md](./references/verification-checklist.md)):
   - Capa 1: Compilación, typecheck, linter y fronteras de arquitectura.
   - Capa 2: Tests unitarios, regresión (que fallaba antes del fix) e
     integración.
   - Capa 3: Ejecución real como usuario final usando el **`Feature Map`**
     ([feature-map-guide.md](./references/feature-map-guide.md)), capturando
     acción + resultado + efectos secundarios + logs/consola.
   - Capa 4: **`blast-radius`** (revisar y ejecutar código real en módulos
     vecinos que puedan verse afectados fuera del diff) y, si toca rendimiento,
     **`benchmark-checklist`** (métricas reales antes vs. después con trazas).
5. **Auto-corrección iterativa:**
   - Si algo falla, analiza el error completo, ataca la causa raíz (sin
     deshabilitar lint ni modificar tests para pasar) y repite.
   - Si tras 3 ciclos el bloqueo persiste por ambigüedad de negocio o falta de
     entorno/credenciales, detente y reporta el bloqueo exacto con evidencia.

## Infraestructura de verificación (`Feature Map` + Mantenimiento)

Para proyectos continuos, convierte la verificación en capacidad del repo
(ver plantilla y reglas exactas en
[feature-map-guide.md](./references/feature-map-guide.md)):
- **Crear verificación:** genera `verify-<app>` (comando de arranque, señal
  exacta de *readiness*, `doctor`, limpieza) + carpeta `feature-map/` (1
  archivo Markdown por funcionalidad desde el punto de vista del usuario).
- **Mantener verificación:** ejecuta periódicamente un pase de solo lectura
  por feature contra el código fuente + ejecución en vivo. **Solo edita docs de
  verificación, nunca código del producto; jamás modifiques el mapa para
  ocultar un bug real del producto.**
- **Local primero → Nube después:** depura siempre el bucle en local observando
  `tool calls` en vivo; escala a agentes en la nube (cada uno en su propio
  `worktree` o VM) solo cuando 1 agente local sea confiable.

## Validación de cierre

Antes de declarar completada la tarea, reporta siempre:
- Comandos exactos ejecutados y su resultado.
- Evidencia de flujo real (acción, resultado y efectos secundarios verificados).
- Chequeo de `blast-radius` (qué áreas vecinas se validaron) y métricas
  antes/después si aplicó rendimiento.
- Lista explícita de cualquier verificación que **no** pudo ejecutarse y su
  causa exacta.