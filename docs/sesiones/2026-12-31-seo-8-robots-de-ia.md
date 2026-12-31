# 2026-12-31 · SEO-8: robots de IA y llms.txt

**Pedido del dueño:** lista aprobada de SEO-4 a SEO-10, un PR por nivel hacia `develop`.

**Qué se hizo**
- `internal/contenido/seo/SEO-8.json`: 12 retos en 4 pasos. Robots que buscan (OAI-SearchBot, Claude-SearchBot, PerplexityBot) frente a los que entrenan (GPTBot, ClaudeBot, Google-Extended); reglas que no se pisan; el caso de Google (`Google-Extended` no te saca del buscador y `data-nosnippet`); y `llms.txt`, que presenta y no prohíbe.
- Pestaña nueva `llms.txt`. El inspector ya la enseñaba en la vista IA.
- Bloquear o no el entrenamiento se presenta como decisión de cada sitio, no como regla. No cambia el `robots.txt` del sitio de verdad.

**Fuentes:** OpenAI («Overview of OpenAI Crawlers»), Anthropic (ayuda sobre sus robots), Google Search Central (guía de funciones de IA y controles de fragmentos) y llmstxt.org. Leídas el 31 dic 2026.
