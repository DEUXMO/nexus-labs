# Sesión 2026-12-23 — P3 Ola 5: Curso y Laboratorio de Ciberseguridad v2.5

- **Rama:** `feat/fase-3-entorno-seguridad`
- **PR:** *(pendiente de enlazar al abrir el PR)* (**Alto riesgo** — toca `internal/flags/flags.go`, `internal/web/routes.go`, `internal/guardrails/guardrails_test.go` y `.github/workflows/{ci,metricas}.yml`)
- **Estado:** Pendiente de revisión y «Merge» manual del dueño en GitHub Mobile.

## Qué se construyó

1. **Curso Ciberseguridad (`SEG-1…16`, 64 retos en 4 Partes)** en `internal/contenido/seguridad/`:
   - Parte 1 · Fundamentos y Red Aislada (`SEG-1`, `SEG-2`).
   - Parte 2 · Defensa Blue Team (`SEG-3`, `SEG-4`).
   - Parte 3 · Red Team CTF (`SEG-5`..`SEG-15`, correspondientes a `T17`–`T27`).
   - Parte 4 · Purple Team y Reporte (`SEG-16`, cálculo CVSS 3.1 y reporte estructurado).
2. **Laboratorio de Seguridad v2.5 (`internal/web/static/entornos/seguridad/`)** siguiendo las maquetas aprobadas de **Etapa 9**:
   - `ficha.json`: `perfil_csp: "estricto"`, `protocolo: 2`, `panel_propio: true`, interruptor `entorno-seguridad`.
   - `entorno.html` / `entorno.css`: contenedor unificado con barra superior compacta (`Pista (0/2)`, `Ocultar Guía`, `Reiniciar`), guía plegable en 3 bloques, pestañas móviles `Consola` / `Kill Chain`, consola `#090F1B` / `#F0F4F9` y paleta 100 % v2.5 (oscuro y claro) sin marcas comerciales (`lab$`).
   - `seguridad-sim.js`: simulador determinista puro en memoria (`Object.create(null)`), límites `64 KB` entrada/salida y `40` comandos, guardia RoE RFC 5737 (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`), bloqueo de prototipos y protección de `flag.txt` antes de completar pasos previos.
   - `comprobar.js` y `entorno.js`: 64 validadores deterministas y contrato `postMessage` v2 sin `innerHTML` ni código inline.
3. **Integración, pruebas y CI:**
   - Flag `entorno-seguridad` (`DEUXMO`, revisión `2027-06-30`) y ruta `seguridad` en `internal/web/routes.go` (`Niveles: 16`).
   - Pruebas Go (`TestCargarSeguridad`, `TestRutaSeguridadInterruptor`, `TestEntornoSeguridad`), guardrail `TestSinColoresVSCodeHeredados`.
   - Suite `tests/entornos/seguridad/probar.cjs` + `soluciones.json` (64 retos), `Makefile`, `tests/ui/smoke.mjs` (`SEGURIDAD=1`, ruta «Próximamente» actualizada a `/rutas/datos`), `tests/metricas/medir.mjs` (`ruta-seguridad`), `.github/workflows/ci.yml` y `.github/workflows/metricas.yml`.

## Qué se probó localmente

- `node --check internal/web/static/entornos/seguridad/*.js`: OK.
- `make check` (`gofmt`, `go vet`, `go test -count=1 ./...` con guardrails, y 7 suites de `entornos`: Programación `677/677`, Docker `96`, Web `12`, API `20`, Git `36`, Linux `40`, Seguridad `64` + pruebas negativas RoE RFC 5737, prototipos, `64 KB`, `MAX_CMDS`, flag protegida): OK.
- `go test -race -count=1 ./internal/...`: OK.
- `CHROME_PATH=/usr/bin/google-chrome AULA=1 DOCKER=1 WEB=1 GITLINUX=1 SEGURIDAD=1 RECUPERAR=1 node tests/ui/smoke.mjs`: OK (`0px` desborde horizontal en escritorio y móvil, salida Seguridad `336px` escritorio / `207px` móvil, XSS bloqueado, bloqueo RoE en `postMessage` verificado, `0` errores de consola).
- `medir.mjs`: `fuera_de_presupuesto: []` (`ruta-seguridad` LCP `768ms` móvil / `80ms` escritorio, CLS `0`, `79 KB`, `accesibilidad: []`).
- Revisión visual de `seguridad-escritorio.png`, `seguridad-movil.png` y `seguridad-movil-killchain.png`: tras la primera captura se corrigió el salto de línea del pie en móvil, las comillas invertidas en texto plano (`cleanText` en `entorno.js`), el plegado inicial de la guía dentro de iframes `< 1024px` y el `min-height` / `overflow` móvil, volviendo a pasar `smoke.mjs` y re-inspeccionando las 3 capturas.

## Qué queda pendiente

- Revisión y **Merge** manual de `DEUXMO` en este PR.
- Siguiente rama: **Rama 3 (Guía Rápida + Radar)** y luego **P4 (pasada fina móvil `390 px`)**.
