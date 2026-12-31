# Sesión 2026-12-31 · Etapa 36 · Ruta SEO y GEO (maquetas aprobadas)

## Objetivo
Incorporar las maquetas aprobadas por el dueño (`DEUXMO`) para la **Etapa 36 · Ruta `SEO y GEO` (Buscadores e IA generativa)**. Solo se añaden documentos y propuestas visuales en `docs/diseno/` y `docs/sesiones/`.

## Decisiones clave y alineación con `develop`
- **Alineación con los PRs `#210`, `#220` y `#224`:** `develop` (`86ba589`) ya incluye el `Slug: "seo"` en `internal/web/routes.go` (ubicado tras `web` con `Flag: "entorno-web"`) y los niveles `SEO-1`, `SEO-2` y `SEO-3`. Estas maquetas conservan ese `Slug` y esos niveles iniciales y aportan la identidad visual, el inspector especializado y el cierre de las 3 partes (`10` niveles · `40` retos).
- **Token visual oficial v2.5 (`--ruta-seo`):** ámbar dorado (`#facc15` en oscuro con tinta `#1a1202`; `#854d0e` en claro con tinta `#ffffff`), con contraste WCAG AA verificado y diferenciado de Git (naranja) y Linux (lima).
- **Entorno e inspector SEO/GEO:** editor multiarchivo (`index.html`, `schema.json`, `robots.txt`, `sitemap.xml`, `llms.txt`) con 4 vistas de inspección: **Buscador (SERP) + Open Graph `1200×630`**, **IA (GEO) con `llms.txt` y citabilidad**, **JSON-LD** y **Rastreo** (`robots.txt`/`noindex`), ejecutable en `entorno-web` o detrás de `FLAGS=entorno-seo` (`seo-sim.js`, CSP `estricto`, `panel_propio: true`, 100 % en memoria sin red).
- **Impacto global para 8 rutas:** cuadrícula de portada **`4×2` sin tarjetas huérfanas** y **radar octagonal de `8` ejes y `100` niveles exactos** (`90` previas + `10` de `SEO y GEO`), añadiendo `nombresCortos["seo"] = "SEO/GEO"` en `internal/web/radar.go`.
- **Accesibilidad y móvil:** pestañas `role="tablist"` en 1 fila sin `aria-controls` con subrayado por borde (`::after`), `<details>`/`<summary>` sin encabezados internos, `<progress>` nativo, copia con `command="--copy"` y hermano `[role="status"]`, tablas en `.table-wrapper[role="region"][tabindex="0"]` con `<caption>` y `<th scope="col">`, `font-variant-ligatures: none` y controles táctiles `≥ 44×44 px` en `390 px` / `360 px`.

## Archivos añadidos y actualizados
- `docs/diseno/36-seo-y-geo/` (16 capturas PNG en modo oscuro y claro).
- `docs/diseno/36-seo-y-geo/fuente/` (`1-aula-seo-geo-pc.html`, `2-ruta-radar-admin-pc.html`, `3-seo-geo-movil.html`, con `@font-face` apuntando a `../../../../internal/web/static/fonts/*.woff2`).
- `docs/diseno/README.md` (tablas, conteo verificado `563 PNG` / `126 HTML` y sección 36 con notas para Claude Code).
- `docs/sesiones/2026-12-31-etapa-36-seo-y-geo.md` (esta nota).

## Verificación realizada
- Ajustes previos aplicados tras inspección visual local:
  1. En `1-aula-seo-geo-pc.html` se añadió `.inline-err[hidden] { display: none; }` para ocultar el aviso rojo en los estados 1 y 2.
  2. En `1-aula-seo-geo-pc.html` se redujo el carril de línea a `36px`, la fuente de `.code-wrap` a `11.5px` y se partieron en dos líneas los `<meta>` largos de `index.html` (`description` y `og:image`), dejando todas las líneas enteras sin recorte horizontal.
  3. En `1-aula-seo-geo-pc.html` se alineó el aviso `#inline-err` con las líneas 2 y 8 de `robots.txt` (`Disallow: /` y `http://localhost:8080`), y en `2-ruta-radar-admin-pc.html` se movió `aria-current="page"` a `Panel admin` en el estado de administración.
- Smoke check Playwright sobre los 3 HTML de `fuente/`: fuentes locales cargadas (`JetBrains Mono` y `Plus Jakarta Sans`), `0` errores de consola/página y `0 px` de desbordamiento (`1440`/`1280` PC y `390`/`360` móvil).
- Enlaces de `docs/diseno/README.md`, conteo exacto `563 PNG` / `126 HTML`, ausencia de `.woff2` en `docs/diseno/`, glosario estricto y `.github/credenciales/revisar.sh`.

## Sin tocar
- Ningún archivo de código Go, plantillas, JS de producción, `.github/`, `scripts/`, `AGENTS.md` ni `CLAUDE.md`.
