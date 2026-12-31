package web

import (
	"fmt"
	"net/http"
	"strings"
)

// Lo que buscadores y asistentes de IA leen del sitio: robots.txt, sitemap.xml, llms.txt,
// la dirección canónica, las etiquetas para compartir y los datos estructurados (JSON-LD).

const nombreSitio = "NEXUS LABS"

// vistaSEO va en pageData. Canonical vacío: la página no se ofrece a los buscadores.
type vistaSEO struct {
	Canonical string
	Datos     []map[string]any // bloques JSON-LD; html/template los escribe como JSON escapado
}

type pregunta struct {
	Pregunta  string
	Respuesta string
}

// preguntasPortada son las preguntas frecuentes de la portada. Las usan la página y su FAQPage,
// así lo que lee Google es exactamente lo que ve el alumno.
func preguntasPortada(primera Route, pyJs bool) []pregunta {
	p := []pregunta{
		{"¿Necesito saber algo antes de empezar?", "No. " + primera.Name + " empieza desde tu primer mensaje en pantalla y explica cada idea sin dar nada por sentado."},
		{"¿Tengo que instalar algo en mi computador?", "No. Todo se ejecuta dentro de tu navegador."},
		{"¿Cuesta algo?", "No. Crear tu cuenta es gratis."},
	}
	if pyJs {
		p = append(p, pregunta{"¿Python o JavaScript?", fmt.Sprintf("Los %d niveles enseñan lo mismo en los dos. Python suele ser más fácil para empezar; JavaScript, si te interesa la web.", primera.Niveles)})
	}
	return p
}

// baseSitio es el origen público (SITIO_URL en producción; si no, el Host validado).
func (s *Server) baseSitio(r *http.Request) string {
	o, _ := s.origenPropio(r)
	return o
}

func organizacion(base string) map[string]any {
	return map[string]any{
		"@type":       "EducationalOrganization",
		"@id":         base + "/#organizacion",
		"name":        nombreSitio,
		"url":         base + "/",
		"logo":        base + "/static/img/isotipo.svg",
		"description": "Academia para aprender a programar desde cero, escribiendo tus propios programas en el navegador.",
	}
}

func (s *Server) seoPortada(r *http.Request, preguntas []pregunta) vistaSEO {
	base := s.baseSitio(r)
	if base == "" {
		return vistaSEO{}
	}
	faq := make([]map[string]any, 0, len(preguntas))
	for _, p := range preguntas {
		faq = append(faq, map[string]any{
			"@type":          "Question",
			"name":           p.Pregunta,
			"acceptedAnswer": map[string]any{"@type": "Answer", "text": p.Respuesta},
		})
	}
	return vistaSEO{
		Canonical: base + "/",
		Datos: []map[string]any{{
			"@context": "https://schema.org",
			"@graph": []map[string]any{
				organizacion(base),
				{"@type": "WebSite", "@id": base + "/#sitio", "name": nombreSitio, "url": base + "/", "inLanguage": "es", "publisher": map[string]any{"@id": base + "/#organizacion"}},
				{"@type": "FAQPage", "@id": base + "/#preguntas", "inLanguage": "es", "mainEntity": faq},
			},
		}},
	}
}

func (s *Server) seoRuta(r *http.Request, ruta Route) vistaSEO {
	base := s.baseSitio(r)
	if base == "" {
		return vistaSEO{}
	}
	url := base + "/rutas/" + ruta.Slug
	return vistaSEO{
		Canonical: url,
		Datos: []map[string]any{{
			"@context":            "https://schema.org",
			"@type":               "Course",
			"@id":                 url + "#ruta",
			"name":                ruta.Name,
			"description":         ruta.Summary,
			"url":                 url,
			"inLanguage":          "es",
			"isAccessibleForFree": true,
			"provider":            organizacion(base),
			"offers":              map[string]any{"@type": "Offer", "category": "Free", "price": 0, "priceCurrency": "USD"},
			"hasCourseInstance":   map[string]any{"@type": "CourseInstance", "courseMode": "Online", "courseWorkload": "PT1H"},
		}},
	}
}

// indexable dice qué direcciones se ofrecen a los buscadores. Las demás (cuenta, panel, aula,
// formularios) llevan X-Robots-Tag: noindex.
func indexable(p string) bool {
	switch {
	case p == "/", p == "/robots.txt", p == "/sitemap.xml", p == "/llms.txt", p == "/favicon.ico":
		return true
	case strings.HasPrefix(p, "/static/"):
		return true
	case strings.HasPrefix(p, "/rutas/"):
		return !strings.Contains(strings.TrimPrefix(p, "/rutas/"), "/")
	}
	return false
}

func (s *Server) noIndexar(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !indexable(r.URL.Path) {
			w.Header().Set("X-Robots-Tag", "noindex")
		}
		next.ServeHTTP(w, r)
	})
}

func escribirTexto(w http.ResponseWriter, tipo, cuerpo string) {
	w.Header().Set("Content-Type", tipo)
	w.Header().Set("Cache-Control", "public, max-age=3600")
	_, _ = w.Write([]byte(cuerpo))
}

// handleRobots deja entrar a todos los rastreadores (también los de asistentes de IA) a lo público.
func (s *Server) handleRobots(w http.ResponseWriter, r *http.Request) {
	var b strings.Builder
	b.WriteString("User-agent: *\n")
	for _, p := range []string{"/admin", "/cuenta", "/inicio", "/aula/", "/pruebas/", "/nueva-clave", "/recuperar"} {
		b.WriteString("Disallow: " + p + "\n")
	}
	b.WriteString("Allow: /\n")
	if base := s.baseSitio(r); base != "" {
		b.WriteString("\nSitemap: " + base + "/sitemap.xml\n")
	}
	escribirTexto(w, "text/plain; charset=utf-8", b.String())
}

func (s *Server) handleSitemap(w http.ResponseWriter, r *http.Request) {
	base := s.baseSitio(r)
	if base == "" {
		http.NotFound(w, r)
		return
	}
	var b strings.Builder
	b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n")
	b.WriteString(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` + "\n")
	b.WriteString("  <url><loc>" + base + "/</loc></url>\n")
	for _, ru := range s.rutas() {
		b.WriteString("  <url><loc>" + base + "/rutas/" + ru.Slug + "</loc></url>\n")
	}
	b.WriteString("</urlset>\n")
	escribirTexto(w, "application/xml; charset=utf-8", b.String())
}

// handleLLMs sirve /llms.txt: un resumen en Markdown para asistentes de IA (llmstxt.org).
func (s *Server) handleLLMs(w http.ResponseWriter, r *http.Request) {
	base := s.baseSitio(r)
	rutas := s.rutas()
	var b strings.Builder
	b.WriteString("# " + nombreSitio + "\n\n")
	b.WriteString("> Academia gratuita en español para aprender a programar desde cero. Cada reto se resuelve escribiendo código en el navegador, también desde el teléfono, sin instalar nada.\n\n")
	b.WriteString("## Rutas, en orden recomendado\n\n")
	for _, ru := range rutas {
		estado := ""
		if ru.Status != "abierta" {
			estado = " (pronto)"
		}
		b.WriteString(fmt.Sprintf("- [%s](%s/rutas/%s): %s%s\n", ru.Name, base, ru.Slug, ru.Summary, estado))
	}
	b.WriteString("\n## Preguntas frecuentes\n\n")
	c := s.curso(rutas[0].Slug)
	pyJs := c != nil && c.BuscarLenguaje("py") != nil && c.BuscarLenguaje("js") != nil
	for _, p := range preguntasPortada(rutas[0], pyJs) {
		b.WriteString("- " + p.Pregunta + " " + p.Respuesta + "\n")
	}
	escribirTexto(w, "text/markdown; charset=utf-8", b.String())
}
