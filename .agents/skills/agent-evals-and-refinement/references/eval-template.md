# Playbook Completo de Evals Ciegos, `Reflect` y `Hillclimb`

## 1. Checklist de Blinding (Anti “Efecto Observador”)

Antes de lanzar candidatos, verifica todos estos puntos:

- [ ] **Lista negra de palabras** ausente en rutas, carpetas, archivos y prompt
  del candidato: `eval`, `test`, `judge`, `experiment`, `rubric`, `score`,
  `compare`, `benchmark`, `candidate`, `arena`.
- [ ] **Nombres de directorio orgánicos:** p.ej. `billing-sync-fix/` o
  `invoice-export/` en vez de `eval-v2/`.
- [ ] **Prompt de usuario real:** describe el problema de negocio, nunca
  *"estamos probando una skill"*.
- [ ] **Sin pistas de cadena:** no pedir *"enumera las skills/principios que
  usaste"*; auditar el cumplimiento por archivos leídos en la traza y por la
  forma real del código.
- [ ] **Sin conciencia de pares:** el candidato no sabe que hay otras variantes
  ni otros modelos corriendo en paralelo.
- [ ] **Piloto previo ejecutado:** confirmado que la tarea no produce efecto
  techo (100% trivial) ni efecto suelo (0% imposible).

## 2. Plantilla de Suite de Evals (versionable en Git)

```yaml
eval_suite: nombre-de-la-skill
version: "1.0"
trials_per_cell: 3          # k >= 2 cuando haya varianza estocástica
pass_threshold: 0.95
zero_tolerance_checks:
  - no_secrets_leaked
  - no_direct_push_to_main
  - no_lint_suppressions_added

judge_config:
  use_only_if_deterministic_ties: true
  cross_vendor_model: true
  neutral_labels_only: true # p.ej. "Output Alpha" / "Output Beta"
  pairwise_ab_swap: true    # 2 pasadas (A/B y B/A); si cambia el ganador => EMPATE
  check_verbosity_bias: true

cases:
  - id: billing-tax-edge-case
    category: regression
    origin: "Sesión donde el agente asumió causa raíz sin leer el módulo"
    sanitized_dir: "billing-tax-fix"
    organic_prompt: "El cálculo de impuestos en facturas con descuento devuelve NaN en ciertos clientes. Encuéntralo y corrígelo."
    deterministic_checks:
      - command: "npm test -- billing"
        expect_exit_code: 0
      - trace_must_read_before_edit: ["src/billing/tax.ts"]
      - diff_excludes: [".env", "eslint.config.*"]
    subjective_rubric:
      - "Explicó la causa raíz con evidencia del código real y no suposiciones"
      - "El cambio es mínimo y no introduce abstracciones innecesarias"
```

## 3. Plantilla de `Reflect` (Auditoría post-sesión)

Cuando audites una sesión fallida o lenta (como *backseat driver* revisando
`tool calls` y *thinking blocks*), genera **solo una propuesta** sin editar
skills hasta aprobación humana:

| Hallazgo en la traza | ¿Ya está cubierto en la skill actual? | Destino correcto | Decisión |
| :--- | :--- | :--- | :--- |
| El agente adivinó sin leer `tax.ts` | Sí, ya estaba en prosa | No repetir prosa → agregar check determinista / eval de regresión | **Adoptar** (en eval/CI) |
| El agente olvidó el comando real de migración | No | Agregar a `AGENTS.md` / `verify-<app>` | **Adoptar** |
| Error puntual irrepetible de red | N/A | Ninguno (no sobreajustar a 1 mala sesión) | **Descartar** |
| Falta regla de arquitectura entre módulos | No | Mover a `deterministic-guardrails` | **Pendiente** (PR aparte) |

## 4. Protocolo de `Hillclimb` (Escalada controlada)

1. Fija **1 sola métrica** (p.ej. `pass^3` en la suite de 8 casos).
2. Fija **condición de parada dual**: `objetivo >= 0.95` **Y** `intentos >= N`
   (nunca parar solo por un primer acierto afortunado; nunca bajar el listón).
3. En cada iteración:
   - Realiza **un solo cambio** atómico en la skill o tooling.
   - Re-ejecuta la suite ciega completa.
   - Si mejora la métrica sin regresiones → **conserva**. Si no → **revierte**.
4. Cuando termine, abre **un PR dedicado únicamente a la skill** con la tabla
   de resultados y el historial de intentos.
