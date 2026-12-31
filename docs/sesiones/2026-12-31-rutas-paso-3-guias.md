# 2026-12-31 · Rutas como paquetes, paso 3: la guía rápida vive con su ruta

- **Qué cambió:** las 20 guías de `internal/web/guias.go` pasan al `guia.json` de su ruta y ese archivo desaparece. `tema` es el nombre en `/guia` de las que no son un lenguaje; antes estaba aparte, en `herramientasGuia`.
- **SEO y GEO no tiene `guia.json`:** sus retos usan el entorno de Web y su guía, como antes.
- **Qué lo protege:** el servidor no arranca con una guía vacía, repetida en dos rutas o sin nombre. Las pruebas de cada motor (`make entornos`) leen el JSON y siguen ejecutando cada orden.
- **Sin cambio visible:** las 687 respuestas comparadas antes y después son iguales, incluida cada guía y el buscador.
