# 2026-12-31 · SEO-4: robots.txt y sitemap.xml

**Pedido del dueño:** lista aprobada de SEO-4 a SEO-10, un PR por nivel hacia `develop`.

**Qué se hizo**
- `internal/contenido/seo/SEO-4.json`: 12 retos en 4 pasos (`robots.txt`, reglas con cuidado, bloquear no es esconder, `sitemap.xml`). Abre la parte 2 «Controlar qué ve el buscador».
- Taller Web: pestañas `robots.txt` y `sitemap.xml`. Cada reto dice en qué archivo abre (`comprobar.archivo`) y con qué vista del inspector (`comprobar.vista`). Los retos de SEO solo enseñan los archivos que traen; los de Web, igual que antes.
- `seo-control.js`: comprobaciones de la parte 2, cargadas aparte de `seo.js`. `robots.txt` se corrige por lo que deja pasar (`SeoInspector.puede`, RFC 9309), no por cómo está escrito.

**Fuentes:** Google Search Central (introducción a robots.txt, bloquear la indexación con `noindex`, reglas no admitidas en robots.txt, crear un sitemap) y RFC 9309. Leídas el 31 dic 2026.
