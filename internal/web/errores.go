package web

import (
	"net/http"
	"strings"
)

// vistaFallo es lo que muestra la página de error 500.
type vistaFallo struct {
	Envio      bool   // falló al enviar un formulario, no al abrir una página
	Reintentar string // a dónde volver a intentarlo
}

// errorInterno anota el fallo y responde 500: una página si la pidió una persona y texto si la pidió el
// aula (fetch). No consulta la sesión: el fallo suele ser justo de la base de datos.
func (s *Server) errorInterno(w http.ResponseWriter, r *http.Request, donde string, err error) {
	s.log.Error(donde, "err", err)
	w.Header().Set("Cache-Control", "no-store")
	if !strings.Contains(r.Header.Get("Accept"), "text/html") {
		http.Error(w, "Algo falló en el servidor. Vuelve a intentarlo en un momento.", http.StatusInternalServerError)
		return
	}
	s.render(w, http.StatusInternalServerError, "fallo", pageData{
		Title:       "Algo salió mal | NEXUS LABS",
		Description: "No pudimos cargar esta página.",
		Fallo:       &vistaFallo{Envio: r.Method != http.MethodGet && r.Method != http.MethodHead, Reintentar: volverAIntentar(r)},
	})
}

// volverAIntentar da la dirección para repetir: la misma página, o la del formulario que falló.
func volverAIntentar(r *http.Request) string {
	if strings.HasPrefix(r.URL.Path, "//") { // el navegador lo leería como otra web
		return "/"
	}
	if r.Method == http.MethodGet || r.Method == http.MethodHead {
		return r.URL.RequestURI()
	}
	p := r.URL.Path
	switch {
	case strings.HasPrefix(p, "/cuenta/"):
		return "/cuenta"
	case strings.HasPrefix(p, "/inicio/"):
		return "/inicio"
	case strings.HasPrefix(p, "/admin/"):
		return "/admin"
	case p == "/nueva-clave": // el enlace del correo no viaja en el formulario: se pide otro
		return "/recuperar"
	}
	return strings.TrimSuffix(p, "/lenguaje")
}
