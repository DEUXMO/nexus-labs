# La Pirámide Invertida de Guardrails y Protocolo `/correct`

Basado en el principio de ingeniería autónoma de Lauren Tan (SpaceX AI /
`pstack`): dedica la mayor parte del esfuerzo a la parte ancha (determinista,
rápida e imposible de olvidar) y deja la prosa como último recurso.

```text
  ===================================================================
  NIVEL 1 (MAYOR IMPACTO): Arquitectura y Restricciones Deterministas
  - Fronteras de módulos y grafo de dependencias (imports prohibidos)
  - Validación en bordes (Boundary Discipline) y tipos estrictos
  - Linters y scripts custom con mensajes que explican CÓMO corregir
  - Permisos de mínimo privilegio, sandbox y protección de ramas
  ===================================================================
        =======================================================
        NIVEL 2: Verificación Automática, Formal y CI
        - Tests unitarios, regresión, integración y E2E reales
        - Verificación formal (TLA+ / model checking / statecharts)
        - Evals ciegos de agentes y secret scanning en pre-commit/CI
        - Feature flags + dogfooding interno para cambios de UX
        =======================================================
              ===========================================
              NIVEL 3 (ÚLTIMO RECURSO): Prosa mínima
              - AGENTS.md / GEMINI.md cortos (sin duplicar CI)
              - Skills modulares bajo demanda
              ===========================================
```

## Protocolo `/correct` (paso a paso ante un error repetido)

1. **Audita el historial del proyecto** (PRs, commits, conversaciones previas)
   y clasifica los errores repetidos (2+ veces).
2. **Toma primero la categoría más frecuente** (no ataques 10 cosas a la vez).
3. **Sube lo más alto posible en la pirámide:**
   `Arquitectura → Tipos → Lint con fix accionable → Test/CI → Docs`.
4. **Si requiere script/regla custom:** redacta un mensaje de error que diga
   **qué falló, por qué existe la regla y exactamente cómo arreglarlo**.
5. **Prueba doble obligatoria:**
   - Corre el check contra el **error real** que apareció en el repo.
   - Introduce una **violación intencional** y verifica que la bloquea.
6. **Limpia la prosa (`/no-prose`):** elimina cualquier recordatorio redundante
   en `AGENTS.md` o skills que ahora esté cubierto por el check automático.

## Tabla de conversión: de comentario repetido a guardrail

| Comentario repetido en PR | Guardrail determinista recomendado |
| :--- | :--- |
| "No importes código del servidor/main en el cliente/renderer" | Regla de linter (`no-restricted-imports`) / `dependency-cruiser` en CI |
| "Nunca guardes contraseñas o datos sensibles sin cifrar" | Check estático / regla de seguridad en CI que bloquea el cambio sin preguntar |
| "No uses este patrón de framework/hook (ej. `useEffect(..., [])` indebido)" | Regla custom de ESLint/Ruff con mensaje que explica el patrón correcto |
| "Deja de escribir comentarios obvios narrando el código" | Regla de lint / revisor `no-comments` en CI |
| "Faltan tipos / dejaste `any`" | `strict: true` + `no-explicit-any` sin bypass |
| "No hardcodees credenciales ni imprimas tokens" | Pre-commit + CI secret scanner (`gitleaks` / `trufflehog`) |
| "Hay una race condition o transición inválida en estados" | Model checker / statechart / verificación formal en CI |
| "El agente tocó archivos fuera de alcance" | Validación de rutas permitidas + ownership explícito |
| "Se degradó el rendimiento / frames" | Benchmark automatizado en CI + trazas reales antes/después |
| "Esta regla ya la escribí en `AGENTS.md` y la ignoró" | Ejecutar `/no-prose` + `/correct` para moverla a código/lint |

## Arquitectura pensada para agentes (*“Dune”*) vs. “Arquitectura Orgánica”

- **Pensada para humanos (dispersa) vs. pensada para agentes:** agrupa cada
  funcionalidad en su propio sitio (`features/registro/`,
  `features/barra-lateral/`, `features/pull-requests/`) con fronteras de
  imports verificadas en CI.
- **Principio `CAMINO MÁS CORTO = CAMINO CORRECTO`:** si el atajo más rápido
  para el agente rompe una regla de imports o un check de CI, el agente
  converge automáticamente al diseño correcto sin intervención humana.
- **Riesgo Greenfield:** un prototipo *vibe-coded* sin guardrails optimiza para
  atajos locales y degenera en *arquitectura orgánica* inmanejable. Define
  tipado estricto, fronteras y CI desde el día 1.
- **Ventaja de restricciones duras:** un CI estricto puede resultar tedioso para
  humanos, pero los agentes absorben esa fricción y mantienen la tasa de
  reversión baja (~0.5%) incluso con cientos de PRs.
