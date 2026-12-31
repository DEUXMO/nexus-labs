# 2026-12-31 · Módulo SEO y GEO: nivel 3

**Pedido del dueño:** tras unir SEO-2 (#220), «Constrúyelo» para SEO-3 «Estructura que se entiende». Solo contenido y comprobaciones; el diseño lo hace él en Antigravity.

**Qué se hizo**
- `internal/contenido/seo/SEO-3.json`: 12 retos (4 pasos de 3) en el Taller Web: títulos `<h2>`/`<h3>` en orden y sin saltos; `<nav>`, `<main>`, `<article>` y `<footer>`; texto puesto solo con `content` en CSS (Google no lo lee); listas `<ul>`/`<ol>` y tablas `<table>`; `width` y `height` en las imágenes (cambios de diseño, CLS) y `loading="lazy"` solo en las de abajo.
- `seo.js`: comprobaciones de SEO-3; ahora reciben también los archivos, para revisar styles.css en el reto del texto en CSS. `probar.cjs` compara cada caso completo, no archivo por archivo.
- `indice.json`: SEO-3 en la parte 1 tras SEO-2. `TestCargarSeo` pide 3 niveles.

**Fuentes:** Google Search Central («Guía de SEO para desarrolladores web»: HTML semántico y texto de `content` en CSS; «Guía de inicio de SEO»: títulos), web.dev («Optimize CLS» y «The performance effects of too much lazy loading»). Leídas el 30 y 31 dic 2026. Google no pide un solo `<h1>`: el nivel no lo enseña como regla.

**PR:** #224.

**Probado:** `make check` en verde; los 199 casos de SEO con jsdom fuera del repositorio. **Sin probar aquí:** pantallas en navegador, lo corre la CI.
