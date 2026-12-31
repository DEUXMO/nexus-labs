# 2026-12-31 · SEO-6: datos estructurados

**Pedido del dueño:** lista aprobada de SEO-4 a SEO-10, un PR por nivel hacia `develop`.

**Qué se hizo**
- `internal/contenido/seo/SEO-6.json`: 12 retos en 4 pasos. JSON-LD de `Organization`, `Course` e `ItemList`; solo se marca lo que se ve en la página; reseñas inventadas; y `FAQPage`, que ya no da resultado especial en Google.
- El corrector lee el JSON-LD y lo compara con el texto visible: no cuenta lo que está en comentarios, en `hidden` ni en `display:none`. Acepta un bloque por cosa, una lista o `@graph`.

**Fuentes:** Google Search Central (normas generales de datos estructurados, Organization, Course list con mínimo de tres cursos y novedades de la documentación: FAQ sin resultado desde el 7 de mayo de 2026) y schema.org. Leídas el 31 dic 2026.
