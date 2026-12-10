# Instrucciones para agentes de IA — NEXUS LABS (`DEUXMO/nexus-labs`)

Reconstrucción de NEXUS LABS desde cero: servidor en **Go** (biblioteca estándar), **PostgreSQL**, pantallas
generadas en el servidor con el sistema visual v2, despliegue en **Google Cloud Run**.
La app anterior (`DEUXMO/operacion-fortaleza`) sigue en producción hasta que esta la sustituya.

## 1. Antes de cambiar algo

1. Lee [docs/README.md](docs/README.md) (estado y fases) y [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md) (qué se construye y por qué).
2. Lee la última sesión en `docs/sesiones/`.
3. Comprueba el estado real con `git status`, `git log -n 5 --oneline` y el código.

## 2. Reglas no negociables

- **Idioma:** responde siempre en español y en lenguaje sencillo.
- **Alineación antes de actuar:** explica qué entendiste y tu plan, y espera la aprobación explícita del dueño antes de implementar.
- **Propuestas visuales primero:** para rediseños o cambios visuales, muestra la propuesta (mockup o captura) y espera el veredicto.
- **Enfoque docente desde cero:** cada curso se explica como a alguien que no sabe nada, de lo básico a lo avanzado. Solo el curso de Ciberseguridad se enfoca desde la seguridad.
- **Ramas:** nunca hagas push a `main` (un Merge a `main` despliega). Prefijos: `agente/`, `fase*/`, `feat/`, `fix/`, `docs/`, `mejoras/`, `seguridad/`, `ci/`. Al subir la rama se abre el PR solo.
- **IDs de retos:** nunca cambies `LOG-n` ni `DOCK-n`; el progreso de la app anterior se migra con ellos.
- **Migraciones:** nunca edites ni borres una migración publicada; crea `000N_descripcion.sql` nuevo.
- **Sin secretos en el repo:** la conexión a la base vive en Secret Manager; los datos de GitHub Actions en variables.
- **Sin código en línea:** nada de `<script>` con código, `style=` ni `onclick=` en plantillas (la CSP lo bloquea).
- **Cierre verificado:** ejecuta `make check` y la prueba de pantalla, revisa las capturas y reporta qué probaste y qué no.

## 3. Enrutador de tareas y skills (`.agents/skills/`)

Las skills se copiaron de `operacion-fortaleza`; donde nombran comandos `npm`, aquí se usan los de la sección 4.

| Si la tarea es… | Skill | Verificación mínima |
|---|---|---|
| Feature, bugfix o refactor | `intent-first-spec` + `autonomous-feedback-loop` | `make check` |
| Cambio visual, UI, móvil o rendimiento | `director-arte-disenador-grafico-senior` + `real-user-ui-and-perf-verifier` | `make ui` + revisar capturas |
| Regla recurrente, CI, seguridad | `deterministic-guardrails` | `go test ./internal/guardrails` |
| Función nueva arriesgada | `safe-shipping-feature-flags` (`internal/flags`) | prueba con el interruptor encendido y apagado |
| Varios frentes en paralelo | `swarm-coordinator-agent` | `make check` tras integrar |
| Métricas, presupuesto o auditoría de PRs | `pr-sampling-and-system-audit` + `trust-ladder-orchestrator` | `make metricas` + `docs/METRICAS.md` |

## 4. Comandos

```bash
make run                 # servidor en http://localhost:3000 (sin DATABASE_URL: solo pantallas)
make check               # formato + vet + pruebas de Go + guardrails
TEST_DATABASE_URL=postgres://... make test-db   # incluye migraciones contra PostgreSQL real
npm ci && make ui        # prueba de pantalla (escritorio y móvil, tema claro y oscuro)
make metricas            # LCP, CLS, peso, accesibilidad y p95 contra el presupuesto
```
