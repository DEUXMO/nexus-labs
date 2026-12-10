# Playbook del Coordinador (Jerarquía y Despacho)

## Jerarquía escalable de roles

```text
Usuario (Intención, visión y aprobación final)
  └── Coordinador / Eng Lead (agrupa causas raíz, descompone, despacha, integra)
        ├── Worker de Ejecución A (slice aislado + feedback loop local)
        ├── Worker de Ejecución B (slice aislado + feedback loop local)
        └── Worker Verificador (prueba E2E / fuzzing / guardrails independiente)
```

## Plantilla de brief para cada Worker

Cada asignación despachada por el coordinador debe incluir siempre estos 5
campos:

```markdown
- **Objetivo (1 frase):** Qué comportamiento debe cambiar.
- **Alcance permitido (ownership):** Archivos/módulos que puede modificar y
  archivos explícitamente fuera de alcance.
- **Contexto mínimo:** Causa raíz identificada y contratos/interfaces que debe
  respetar.
- **Criterio de "hecho" (Feedback Loop):** Comandos exactos de build, lint,
  tests y verificación funcional que deben salir en verde.
- **Guardrails:** Restricciones no negociables (sin tocar `main`, sin secretos,
  sin deshabilitar reglas de lint).
```

## Cuándo frenar y re-agrupar

- Dos workers intentan editar el mismo archivo core → serializa o extrae una
  interfaz común antes de paralelizar.
- Un worker falla 2+ veces en el mismo check → revisa si falta tooling de
  verificación o una instrucción clara en lugar de re-lanzarlo igual.
- Costo/frecuencia excesiva (rutinas cada pocos minutos sin valor medible) →
  espacia la frecuencia o dispara solo por evento (PR, issue, release).
