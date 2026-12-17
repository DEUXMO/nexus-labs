# Sesión 2026-12-17 — P0: Blindar auto-merge, guardrails y CSP de entornos

## Qué se pidió

Tras el diagnóstico completo del equipo (`dev-team-orchestrator`) sobre `DEUXMO/nexus-labs` y `DEUXMO/operacion-fortaleza`, el dueño dejó a nuestro criterio arrancar con el primer bloque seguro (**P0**) en una rama aparte, antes de la reestructura visual v2.5 y la migración de nuevos entornos.

## Qué se hizo

- **Rama segura:** creada `seguridad/blindar-unir-solo-y-guardrails` desde `main`.
- **`scripts/unir-solo.sh`:** corregido `DELICADAS` para sustituir el nombre inexistente `internal/web/seguridad` por `internal/web/security.go` y añadir `internal/guardrails/`, `internal/web/entornos.go` y `internal/web/server.go`. Así ningún PR que toque seguridad, CSP de entornos o guardrails puede unirse solo sin la revisión del dueño.
- **`internal/web/entornos.go` y `internal/web/aula_test.go`:** en producción (`Production: true` con `SITIO_URL` válido), `origenPropio` ahora prioriza `SITIO_URL` en vez de confiar en la cabecera `Host`; cuando sí usa `Host`, añade `Vary: Host`. Ampliado `TestCSPEntornoNombraElOrigen`.
- **`internal/web/static/js/aula.js`:** añadida la comprobación `e.origin !== 'null'` junto a `e.source === marco.contentWindow` al recibir mensajes `postMessage` desde la caja aislada.
- **`internal/guardrails/guardrails_test.go`:**
  - Nuevo `TestAutoMergeDelicatePathsCoverSecurity`: verifica que `DELICADAS` en `scripts/unir-solo.sh` cubre las 18 rutas críticas reales y que cada ruta nombrada existe en el disco.
  - Ampliado `TestTemplatesHaveNoInlineCode` a `<script` insensible a mayúsculas (`(?i)`), comillas simples, `javascript:` y archivos `.html` de `internal/web/static/entornos/` (saltando `pyodide-*`).
  - Ampliado `TestEntornosAislados` para exigir `sandbox="allow-scripts"` en todos los `<iframe>` de plantillas, verificar `e.source` y `e.origin === 'null'` en `aula.js`, y prohibir `allow-same-origin` también en `.html` y código `.js` activo bajo `internal/web/static/` (añadiendo manejo de literales regex en `sinComentariosJS` + `TestSinComentariosJS`).
  - Ampliado `TestNoSecretsCommitted` con patrones de claves Brevo (`xkeysib-`) y tokens GitHub (`gh[pousr]_`, `github_pat_`).
- **Documentación sincronizada:** actualizados `docs/README.md` (estado real en `main`, 4 migraciones y paquetes `contenido`/`progreso`), `docs/ESPECIFICACION.md` (marcador de fase) y `docs/FEATURE_MAP.md`.

## Probado

- **Prueba doble de guardrails (6 mutaciones negativas verificadas y revertidas):**
  1. Quitar temporalmente `internal/web/security.go` de `DELICADAS` → `TestAutoMergeDelicatePathsCoverSecurity` falló y al revertir pasó.
  2. Insertar temporalmente `onclick='x()'` en `entorno.html` → `TestTemplatesHaveNoInlineCode` falló y al revertir pasó.
  3. Insertar temporalmente `<a href="javascript:void(0)">x</a>` en `entorno.html` → `TestTemplatesHaveNoInlineCode` falló y al revertir pasó.
  4. Insertar temporalmente `allow-same-origin` en `aula.js` → `TestEntornosAislados` falló y al revertir pasó.
  5. Quitar temporalmente `|| e.origin !== 'null'` en `aula.js` → `TestEntornosAislados` falló y al revertir pasó.
  6. Crear temporalmente un archivo con prefijo sintético `xkeysib-...` → `TestNoSecretsCommitted` falló y al borrarlo pasó.
- **`bash -n scripts/unir-solo.sh`:** sin errores.
- **`make fmt && make check`:** `gofmt`, `go vet ./...`, los 9 paquetes de `go test -count=1 ./...` (incluido `TestSinComentariosJS`) y `677/677` comprobaciones de `make entornos` en verde.
- **Prueba de pantalla (`smoke.mjs` con Chromium en escritorio y móvil, `AULA=1 RECUPERAR=1`):** `157/157` comprobaciones en verde y capturas del aula revisadas.
- **Auditoría independiente (`code-security-reviewer`):** revisó todos los cambios y re-auditó las correcciones antes de abrir el PR.

## Sin probar

- La ejecución de `make ui` en Firefox y WebKit en local (la CI de GitHub la ejecuta en el PR).
- Las pruebas contra PostgreSQL real (`make test-db`, la CI de GitHub levanta PostgreSQL para validar migraciones).
