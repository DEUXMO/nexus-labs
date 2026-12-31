# 2026-12-31 · Módulo SEO y GEO: nivel 1

**Pedido del dueño:** un módulo nuevo del curso sobre SEO y GEO (qué es, por qué, qué hacer y qué no), como Linux o Docker. Aprobó la propuesta de 10 niveles y pidió construir el primero. El diseño visual lo hace él en Antigravity: aquí solo hay contenido y comprobaciones.

**Qué se hizo**
- Ruta nueva `seo` («SEO y GEO») justo después de Web, con el interruptor `entorno-web`. Si se quiere ocultar mientras faltan niveles, se apaga en `/admin`.
- `internal/contenido/seo/`: `indice.json` y `SEO-1.json` «Cómo te encuentra un buscador», 12 retos (4 pasos de 3) en el Taller Web: texto en HTML y `<h1>`, enlaces `<a href>` que el robot puede seguir, texto de enlace que dice adónde lleva y `alt` sin relleno de palabras clave.
- `internal/web/static/entornos/web/seo.js`: corrige los retos `SEO-*` leyendo `index.html` con `DOMParser` (no ejecuta el código ni descarga nada). `comprobar.js` le pasa esos retos; `entorno.html` lo carga.
- Pruebas: `tests/entornos/seo/probar.cjs` y `soluciones.json` (68 casos), `TestCargarSeo`, bloque nuevo en `smoke.mjs` (WEB=1) y cuentas de rutas de 7 a 8 en las pruebas de Go y de pantalla.

**Fuentes de los textos:** guía de inicio de SEO, guía de enlaces, guía de imágenes y «Cómo funciona la Búsqueda» de Google Search Central (leídas el 30 y 31 dic 2026).

**PR:** #210.

**Probado:** `make check` en verde; los 68 casos también con jsdom fuera del repositorio. **Sin probar aquí:** pantallas en navegador (`make ui`), lo corre la CI.

**Efecto visible a revisar:** con 8 rutas, el radar de progreso pasa de 7 a 8 ejes y los números de módulo desde Bases de datos suben uno (03 → 04).
