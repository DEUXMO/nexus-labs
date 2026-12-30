# Relevo 2026-12-30 · Investigación para Claude: Colaborador en Fork vs. rama propia (`Write`)

> **Instrucción del dueño (`DEUXMO`):** el dueño pidió compartir esta investigación con Claude Code para evaluar y cerrar los puntos pendientes tras su confirmación/Merge (siguiendo la regla «Solo manda el dueño» de `AGENTS.md`). Este PR es solo documentación en `docs/sesiones/`; no modifica código ni automatizaciones.

---

## 1. Conclusión ejecutiva

Para un repositorio **público** como `DEUXMO/nexus-labs` (`allow_forking: true`), la opción **más segura, simple y fácil de mantener** es que el colaborador trabaje en un **Fork (sin permiso `Write`)** y abra Pull Requests hacia `develop`.

Sin embargo, **ni el Fork ni la rama propia impiden por sí solos** que un PR altere las métricas (`presupuesto.json`, `medir.mjs`, `metricas.yml` o `ci.yml`), porque `on: pull_request` ejecuta los archivos de `refs/pull/<N>/merge`. La protección real surge de combinar **permisos mínimos + `guardia.yml` desde `main` + `CODEOWNERS` + Rulesets estrictos + `DELICADAS` en `unir-solo.sh`**.

---

## 2. Estado real verificado en `DEUXMO/nexus-labs` (2026-12-30)

- **Visibilidad:** público (`allow_forking: true`), rama por defecto `main`.
- **Colaboradores:** solo `DEUXMO` (`admin: true`).
- **Rulesets activos:**
  - `Proteger develop` (`30450573`): `deletion`, `non_fast_forward`, `pull_request` (`required_approving_review_count: 0`, `require_code_owner_review: false`, `require_extra_approval_for_unattributed_changes: true`). Check obligatorio: **solo `Sin credenciales`**.
  - `Proteger main` (`30456145`): `pull_request` (`required_approving_review_count: 0`, `require_code_owner_review: false`). Checks obligatorios: `Sin credenciales`, `Go (formato, vet, pruebas con PostgreSQL)`, `Pantallas (escritorio y móvil)`, `Pantallas en Firefox y WebKit`, `Imagen de producción`.
  - `solo-mario` (`30655899`): incluye `~ALL`, excluye `refs/heads/Mario`; excepción `Repository admin`.
- **`.github/CODEOWNERS`:** no existe.
- **Permisos de GitHub Actions:** `default_workflow_permissions: "read"`, **`can_approve_pull_request_reviews: true`**.
- **Entornos:** `main - nexus-labs` (sin reglas) y `produccion` (con `branch_policy`).

---

## 3. Lo que Claude ya adelantó en PRs abiertos (**#187** y **#188**)

- **PR #187 (`ci/metricas-desde-un-fork`):** adapta `.github/workflows/metricas.yml` para que en PRs desde un Fork (`FORK=true`) la tabla de métricas quede en `GITHUB_STEP_SUMMARY` sin fallar por `GITHUB_TOKEN` de solo lectura.
- **PR #188 (`ci/guardia-de-reglas`):** añade `.github/workflows/guardia.yml` + `scripts/guardia.sh` corriendo siempre desde **`main`** (`workflow_run` sobre `Sin credenciales`), frenando en rojo cualquier PR de no-dueño que toque `.github/`, `scripts/`, `internal/guardrails/`, `tests/metricas/`, `.agents/`, `.claude`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `CODEOWNERS`, `Makefile`, `Dockerfile`, `render.yaml`, `package.json`, `.npmrc`, `.gitattributes`, o borre/salte pruebas. Solo se abre con un `Approve` de `@DEUXMO` en ese mismo commit.

---

## 4. Comparativa resumida: Fork vs. rama propia (`Write` + PR #182)

| Criterio | Opción A · **Fork sin `Write`** (recomendada) | Opción B · **Mismo repo con rama `Mario` (`Write`)** |
|---|---|---|
| Superficie de ataque | Mínima: no puede lanzar `workflow_dispatch`, tocar caché de Actions, etiquetas ni PRs ajenos. | Media-alta: cuenta con `Write` (o su agente de IA) actúa dentro del repo real. |
| Tokens del dueño | Ninguno extra. | Requiere `UNIR_TOKEN` en entorno `unir` (solo `main`) y rotación anual (PR **#182**). |
| Ramas cortas paralelas | Sí, libres en su fork. | No: `solo-mario` limita a una única rama `refs/heads/Mario`. |
| Unión automática | Ya frenada por `unir-solo.sh` (línea 52: `.head.repo.full_name != $REPO`). | Requiere excepción `COLABORADOR=true` del PR **#182**. |
| Costo en GitHub | Gratis (repo público). | Gratis (repo público). |

---

## 5. Cinco puntos pendientes para cerrar el blindaje (para evaluación de Claude tras aprobación de `DEUXMO`)

1. **Añadir `tests/metricas/` a `DELICADAS` en `scripts/unir-solo.sh`:** `guardia.sh` (PR **#188**) protege `tests/metricas/` frente a colaboradores externos, pero `unir-solo.sh` aún no frena la unión automática si un PR del propio repositorio o un agente modifica `tests/metricas/presupuesto.json`.
2. **Revisar si `go.mod`, `go.sum`, `package-lock.json` y `docs/METRICAS.md` deben entrar en `PROTEGIDO` de `scripts/guardia.sh`:** hoy no están en `PROTEGIDO`; incluirlos evita cambios silenciosos de dependencias o de la documentación del presupuesto en PRs externos.
3. **Crear `.github/CODEOWNERS` y activar `Require review from Code Owners`** en `Proteger develop` y `Proteger main` como segunda capa nativa de GitHub independiente de Actions:
   ```text
   /.github/              @DEUXMO
   /.agents/              @DEUXMO
   /AGENTS.md             @DEUXMO
   /CLAUDE.md             @DEUXMO
   /GEMINI.md             @DEUXMO
   /tests/metricas/       @DEUXMO
   /internal/guardrails/  @DEUXMO
   /scripts/              @DEUXMO
   /docs/METRICAS.md      @DEUXMO
   ```
4. **Endurecer Rulesets y ajustes en GitHub (acciones manuales del dueño en navegador):**
   - En `Proteger develop`: añadir **`Guardia de reglas`** (cuando PR **#188** llegue a `main`), `Go (formato, vet, pruebas con PostgreSQL)` y `medir` a `required_status_checks`. Exigir también `Guardia de reglas` evita cualquier intento de eludir `Sin credenciales` renombrando `credenciales.yml` en un fork.
   - En *Settings → Actions → General*: desactivar `can_approve_pull_request_reviews` (hoy sigue en `true`) y confirmar `Require approval for all outside collaborators` para Forks.
5. **Simplificar si el dueño elige Fork:** con PR **#187** + PR **#188**, el flujo **Fork sin `Write`** queda completo sin crear/rotar `UNIR_TOKEN`. Si `DEUXMO` lo confirma, se puede cerrar PR **#182** y retirar el ruleset `solo-mario`.

## Nota de verificación
- Investigación elaborada mediante lectura directa de Rulesets, permisos de Actions, entornos, `scripts/unir-solo.sh`, `ci.yml`, `metricas.yml`, `credenciales.yml`, `clasificacion.yml` y PRs **#182**, **#187** y **#188**.
- Glosario limpio; no se modifica ningún archivo fuera de `docs/sesiones/`.
