# Sesión 2026-12-23 — Diseño Etapa 9: Ciberseguridad y Red Team v2.5

- **Rama:** `docs/diseno-seguridad-v2-5`
- **PR:** *(pendiente de enlazar al abrir el PR)* (**Cambio visible para el alumno** — propuesta visual en `docs/diseno/`, protegida para revisión y «Merge» manual del dueño en GitHub Mobile)
- **Estado:** Propuesta visual completada y verificada; pendiente de aprobación del dueño antes de implementar `feat/fase-3-entorno-seguridad`.

## Qué se diseñó

1. **Carpeta `docs/diseno/9-seguridad-redteam-v2-5/`** con 4 fuentes HTML autocontenidas (`fuente/`) y sus 4 renders PNG con fuentes locales (`Plus Jakarta Sans` + `JetBrains Mono` sin ligaduras):
   - `1-Ruta-Ciberseguridad-v2-5.png` (`1440×900`): vista maestra-detalle `/rutas/seguridad` con 4 Partes progresivas (`T0–T7` Fundamentos, `T8–T16` Blue Team, `T17–T24` Red Team CTF activa y `T25–T27` Purple Team/Reporte).
   - `2-Laboratorio-RedTeam-Escritorio-v2-5.png` (`1440×900`): contenedor unificado que adopta la ergonomía del laboratorio Red Team de `operacion-fortaleza` (barra compacta con `Pista (0/2)`, `Ocultar Guía`, `Reiniciar`; guía plegable en 3 bloques; grilla 4+8 con Objetivo, Acceso, Kill Chain y Defensa Blue Team; consola `#090F1B` con prompt `lab$`, botón único `Ejecutar` en `--senal` y pie de estado RFC 5737).
   - `3-Laboratorio-RedTeam-Movil-v2-5.png` (`920×920`, doble vista `390×844`): pestaña `Consola` al 100 % del ancho y pestaña `Kill Chain (1/4)`, ambas con barra inferior móvil fija (`Inicio · Rutas · Aula · Guía`) y sin desborde horizontal.
   - `4-Estados-y-Tema-Claro-Seguridad-v2-5.png` (`1440×900`): 4 estados obligatorios (cargando/vacío sin saltos visuales, error fuera de alcance recuperable con pista `1/2`, éxito con reporte `.md`) y vista completa en **Tema Claro oficial v2.5** (`#F5F7FA` / `#FFFFFF` / `#BE123C`).
2. **Documentación actualizada:** `docs/diseno/README.md` (sección 9) y `docs/README.md` (estado pendiente de P3 Ola 5).

## Decisiones de dirección de arte y accesibilidad

- **Sin marcas comerciales ni neón:** la consola usa el nombre genérico **Consola de Laboratorio** (`lab$`) en lugar de marcas de terceros, y mantiene únicamente tokens v2.5 (oscuros y claros) sin colores heredados de VS Code.
- **Contraste WCAG AA/AAA:** bordes interactivos con `--borde-control` (`#5E7393` en oscuro, `#64748B` en claro), un solo botón principal (`--senal`: `#38BDF8` / `#0369A1`) por pantalla y acento de ruta discreto (`--ruta-seguridad`: `#FB7185` / `#BE123C`).
- **Seguridad educativa visible:** todas las pantallas declaran explícitamente la red aislada RFC 5737 (`192.0.2.0/24`, `fortaleza.local`) y cierran cada misión con su bloque de remediación Blue Team.

## Qué se verificó

- Renderizado headless con `/usr/bin/google-chrome` sirviendo fuentes locales `.woff2` desde `127.0.0.1` en `1440×900` y `920×920`.
- Inspección visual directa de los 4 PNG; se detectó y corrigió en la primera revisión el recorte inferior de `T21`/`T22` y el salto de línea en `<span class="mono">` dentro de `1-Ruta-Ciberseguridad-v2-5.html`, tras lo cual se volvió a renderizar y comprobar.
- `make check`: OK (`gofmt`, `go vet` con Go 1.25.0, 9/9 paquetes Go con pruebas incluyendo `guardrails`, Programación `677/677`, Docker `96`, Web `12`, API `20`, Git `36`, Linux `40`).

## Qué queda pendiente

- Revisión visual y **Merge** manual de `DEUXMO` en este PR.
- Tras aprobarse, arrancar la **Rama 2 (`feat/fase-3-entorno-seguridad`)** con el contenido JSON (`internal/contenido/seguridad/`), el entorno aislado (`internal/web/static/entornos/seguridad/` con `perfil_csp: "estricto"` y `panel_propio: true`), pruebas deterministas y Playwright en 3 navegadores.
