# Checklist de Verificación por Capas (Método 1 Completo)

Ejecuta las capas aplicables en orden, desde lo más rápido y determinista hasta
la validación completa como usuario real.

## Capa 1 — Estática y determinista
- [ ] **Compilación / Typecheck:** cero errores ni nuevos warnings críticos.
- [ ] **Linter y formateo:** pasa limpio sin deshabilitar reglas
  (`eslint-disable`, `noqa`, `@ts-ignore`) salvo justificación explícita.
- [ ] **Fronteras y dependencias:** sin imports prohibidos ni ciclos nuevos.

## Capa 2 — Tests automatizados con valor real
- [ ] **Tests que detectan errores reales:** evita tests tautológicos que solo
  repiten la lógica de implementación sin probar comportamiento.
- [ ] **Test de regresión (para bugfixes):** demostrado que fallaba antes del
  fix y pasa después.
- [ ] **Tests de integración / contrato:** validan interacción real con DB,
  APIs o servicios vecinos.

## Capa 3 — Verificación como usuario real ("Prove It Works")
- [ ] **Arranque + Readiness real:** la app se inicia con el comando oficial y
  se espera su señal real de disponibilidad (log, healthcheck o prompt; nunca
  un `sleep` ciego).
- [ ] **Ruta real del usuario:** se sigue el flujo del `feature-map` sin usar
  setters internos ni endpoints exclusivos de test.
- [ ] **Acción + Resultado + Efectos secundarios:** se valida lo visible en
  pantalla/respuesta **y** los efectos secundarios (archivos, DB, colas,
  mensajes, estado persistido).
- [ ] **Consola, stderr y red:** cero excepciones no manejadas, errores 5xx o
  warnings críticos silenciosos.
- [ ] **Auditoría de `--dry-run` (si se usó):** verificado qué omite realmente
  y que no ejecutó efectos ocultos (p.ej. red o escritura).
- [ ] **Sin debilitamiento:** si faltó un prerrequisito, se marcó como FALLO y
  se documentó la causa en lugar de suavizar el criterio.

## Capa 4 — Blast Radius (Impacto fuera del diff)
- [ ] Identifica consumidores, rutas compartidas, esquemas, migraciones o
  estados globales que dependen del código tocado.
- [ ] Ejecuta pruebas o flujos reales sobre esas áreas vecinas para demostrar
  que el cambio es seguro **fuera** de los archivos editados.

## Capa 5 — Benchmark Checklist (si se afirma mejora de rendimiento)
Antes de reportar o actuar sobre cualquier cifra de rendimiento, valida estos
7 puntos:
1. **¿Mide el flujo real del usuario** (y no un micro-benchmark artificial)?
2. **¿Se midió antes y después** en la misma máquina/entorno y con la misma
   carga?
3. **¿Se controló caché en frío vs. caliente** y ruido de fondo?
4. **¿Hay múltiples corridas** (mediana / p95, no una sola corrida afortunada)?
5. **¿El cuello de botella salió de una traza/perfil real** (CPU profile,
   flamegraph, heap snapshot, query plan) y no de una suposición?
6. **¿La ganancia supera el margen de variabilidad** del entorno?
7. **¿Se verificó que la optimización no degradó correctitud ni memoria?**

## Checklist de entrega para nuevas skills `verify-<app>`
- [ ] Corrida completa real antes de entregar: `start + readiness → doctor →
  operar 1 feature real → capturar evidencia → cleanup → verificar que la
  evidencia sigue intacta`.
- [ ] Revisión final con `git status` y `git diff` limpio (sin basura temporal).
