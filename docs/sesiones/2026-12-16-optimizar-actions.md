# Sesión 2026-12-16 — Optimización de GitHub Actions (presupuesto $0)

## Qué se pidió

La cuenta de GitHub (`DEUXMO`) consumió ~1.800 de los 2.000 minutos gratuitos mensuales antes del 1 de enero de 2027. Se pidió auditar los workflows de `DEUXMO/nexus-labs` y optimizarlos sin costo adicional.

## Diagnóstico medido en este repositorio

- En diciembre se ejecutaron **302 corridas** (567 trabajos en `ubuntu-24.04`, ×1; 0 en Windows o macOS), sumando **724,2 minutos reales** y **~1.041 minutos facturables** por el redondeo al minuto entero de GitHub.
- El 72 % del consumo vino de `CI` (749 min), seguido de `Métricas` (115 min) y `Clasificación del PR` (61 min).
- Principales fugas encontradas:
  1. `ci.yml` corría dos veces por cada commit de PR (`push` en todas las ramas + `pull_request`), porque el grupo de concurrencia `ci-${{ github.ref }}` no coincidía entre ambos eventos (39 corridas duplicadas = 298 min).
  2. Se descargaba Playwright (`npx playwright install --with-deps`) y se compilaba `govulncheck@latest` desde cero en cada corrida, sin aprovechar `/usr/bin/google-chrome` ni caché para Firefox/WebKit o Docker.
  3. `unir-solo.yml` se disparaba en cascada tras 4 flujos y casi todos los workflows carecían de `timeout-minutes` y filtros `paths` / `paths-ignore`.

## Qué se hizo

- **`.github/workflows/ci.yml`:** limitado a `push` en `main` y `pull_request` con `paths-ignore` en notas de sesión, diseño y `.agents/`; concurrencia agrupada por número de PR; `timeout-minutes` en los 4 trabajos; detección de archivos modificados para saltar UI, Docker, Firefox/WebKit o `govulncheck` cuando no aplican; uso de `/usr/bin/google-chrome` (`CHROME_PATH`) para Chromium; unificación de Firefox y WebKit en un solo trabajo con `actions/cache@v4`; caché de capas Docker (`type=gha`).
- **`.github/workflows/metricas.yml`:** filtro `paths` para cambios de servidor, pantallas o métricas; `CHROME_PATH` preinstalado; concurrencia por PR y `timeout-minutes: 15`.
- **`.github/workflows/clasificacion.yml`:** quitado `synchronize`; añadidos `concurrency` y `timeout-minutes: 5`.
- **`.github/workflows/unir-solo.yml` y `scripts/unir-solo.sh`:** escucha solo `CI` y `Métricas`; valida la clasificación en el cuerpo del PR, exige solo las revisiones aplicables a los archivos tocados y evita pedir publicación cuando no cambia código de la app ni de despliegue.
- **`.github/workflows/deploy.yml`:** `timeout-minutes: 20` (y `5` en `sin-configurar`), espera máxima de 15 min, omite redespliegues en cambios no productivos y usa `CHROME_PATH` en la verificación.
- **`.github/workflows/auto-pr.yml` e `informe-semanal.yml`:** pasados a ejecución manual (`workflow_dispatch`) con `concurrency` y `timeout-minutes: 5`.
- **`.github/workflows/vigilar-main.yml`:** añadidos `concurrency` y `timeout-minutes: 5`.
- **`internal/guardrails/guardrails_test.go`:** añadido `TestWorkflowsStayWithinFreeBudget` para prohibir runners macOS/Windows, exigir `timeout-minutes` y evitar `push` `['**']` junto a `pull_request`.
- **`docs/METRICAS.md`:** actualizada la referencia de `informe-semanal.yml`.

## Probado

- Prueba doble de `TestWorkflowsStayWithinFreeBudget` (falla ante mutación con runner caro, sin timeout y push duplicado; pasa limpio al revertir).
- Validación de sintaxis YAML y `bash -n scripts/unir-solo.sh`.
- `make check` completo (formato, `go vet`, pruebas de Go, guardrails y 677 comprobaciones de `make entornos`).

## Sin probar

- La corrida real en GitHub Actions (se comprueba en el PR al subir esta rama).
- La unión automática (`unir-solo.yml` en `main`) y el despliegue condicional de `deploy.yml`: al tocar automatizaciones, este PR es de **Alto riesgo** y espera el **Merge** manual del dueño; su efecto completo en `main` se comprobará en el siguiente PR tras unir este.
