# Sesión 2026-12-22 — Flujo de ramas `develop` (`rama` → `develop` → `main`)

- **Ramas tocadas:** `develop` (creada desde `main` en `e1bb830`), `feat/fase-3-entorno-datos` (PR #40 resuelto y redirigido a `develop`) y `ci/flujo-develop` (PR #42 hacia `develop`).
- **Motivo:** evitar conflictos en `main` cuando coinciden dos olas abiertas, integrando y probando primero en `develop` antes de publicar `develop` → `main` en Render.

## Qué se hizo

1. **Rama `develop` publicada en GitHub (`origin/develop`):** salió de `origin/main` (`e1bb830`, que ya incluye PR #41 Git y Linux y terminó su despliegue en Render `51217017463` con `success`).
2. **PR #40 (`feat/fase-3-entorno-datos`) resuelto sobre `develop`:**
   - Merge commit `6cd9341` preservando juntos SQL/NoSQL + protección M1 y Git/Linux + `TestEntornosEstrictosSinFuncionesPeligrosas`.
   - Base cambiada de `main` a **`develop`** (`MERGEABLE`, `0` conflictos).
   - Verificado localmente: `make check` (8 suites), `go test -race ./internal/...`, `smoke.mjs` (`AULA=1 DOCKER=1 WEB=1 DATOS=1 GITLINUX=1 RECUPERAR=1`) y `medir.mjs` (`fuera_de_presupuesto: []`).
3. **Rama `ci/flujo-develop` (PR #42 hacia `develop`, Alto riesgo):**
   - `.github/workflows/auto-pr.yml`: nuevo input `base` con valor por defecto `develop` y validación estricta (`develop` o `main`).
   - `.github/workflows/ci.yml`: corre también en `push` a `develop` sin cancelar corridas de integración de `develop` ni `main`.
   - `scripts/unir-solo.sh`: añade `develop` a `SOLO_AVISAR=true` (nunca se une solo hacia `main`), actualiza mensajes mostrando `$BASE` y sale sin llamar a `deploy.yml` cuando `BASE != "main"`.
   - `internal/guardrails/guardrails_test.go`: nuevo `TestFlujoDevelopSeguro`.
   - `AGENTS.md` y `docs/requerimientos/hoja-de-ruta.md`: flujo `rama` → `develop` → `main` documentado.
   - Verificado con `bash -n scripts/unir-solo.sh`, `make check` y `git merge-tree --write-tree feat/fase-3-entorno-datos ci/flujo-develop` (`0` conflictos en cualquier orden).
   - Auditoría en solo lectura (`code-security-reviewer`): **`APROBADO`** (0 Crítico, 0 Alto, 0 Medio).

## Pendiente

- Esperar el «Merge» (unir cambios) manual de `DEUXMO` en **PR #40** y **PR #42** (ambos hacia **`develop`**).
- Después, abrir un único PR **`develop` → `main`** (con `-f base=main`) para publicar en Render SQL/NoSQL + M1 y activar definitivamente las nuevas reglas de `auto-pr.yml` y `unir-solo.sh`.
