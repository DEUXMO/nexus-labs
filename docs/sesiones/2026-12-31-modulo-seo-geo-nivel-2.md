# 2026-12-31 · Módulo SEO y GEO: nivel 2

**Pedido del dueño:** tras unir SEO-1 (#210), «Constrúyelo» para el siguiente nivel, SEO-2 «Título y descripción». Solo contenido y comprobaciones; el diseño lo hace él en Antigravity.

**Qué se hizo**
- `internal/contenido/seo/SEO-2.json`: 12 retos (4 pasos de 3) en el Taller Web, con la página completa (`<head>` y `<body>`): el `<title>` en `<head>`, títulos vagos («Inicio»), relleno de palabras clave, el nombre del sitio con separador, título copiado de otra página, fecha vieja en el título, meta descripción, descripción que es una lista o que no resume la página, `meta keywords` (Google no la usa) y títulos o descripciones repetidos.
- `seo.js`: comprobaciones de SEO-2. Al aprobar, el mensaje muestra cómo se vería el resultado en Google (título y descripción).
- `indice.json`: SEO-2 va en la parte 1 tras SEO-1. Pruebas: `TestCargarSeo` (2 niveles), `soluciones.json` (64 casos nuevos), `smoke.mjs` lee todos los niveles del índice.

**Fuentes:** Google Search Central: «Influencing title links», «Control your snippets» y «Meta tags that Google supports» (leídas el 30 y 31 dic 2026). Ojo: Google no usa el atributo `lang` para saber el idioma, así que el nivel no lo enseña como señal de SEO.

**PR:** #220.

**Probado:** `make check` en verde; los 132 casos de SEO con jsdom fuera del repositorio. **Sin probar aquí:** pantallas en navegador, lo corre la CI.
