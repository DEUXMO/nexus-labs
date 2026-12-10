package web

import (
	"context"
	"net/http"
	"time"
)

type pageData struct {
	Title       string
	Description string
	Rutas       []Route
	Primera     Route
}

func (s *Server) handleHome(w http.ResponseWriter, r *http.Request) {
	s.render(w, http.StatusOK, "home", pageData{
		Title:       "Aprende a programar desde cero | NEXUS LABS",
		Description: "Academia para aprender programación desde cero, paso a paso y practicando.",
		Rutas:       Rutas,
		Primera:     Rutas[0],
	})
}

func (s *Server) handleNotFound(w http.ResponseWriter, r *http.Request) {
	s.render(w, http.StatusNotFound, "notfound", pageData{
		Title:       "Página no encontrada | NEXUS LABS",
		Description: "Esta dirección no existe.",
	})
}

// /healthz: el proceso está vivo. No toca la base de datos (Cloud Run lo consulta a menudo).
func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write([]byte("ok\n"))
}

// /readyz: el servidor puede atender alumnos (la base de datos responde).
func (s *Server) handleReady(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	if s.db == nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = w.Write([]byte("sin base de datos configurada\n"))
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if err := s.db.Ping(ctx); err != nil {
		s.log.Warn("readyz", "err", err)
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = w.Write([]byte("la base de datos no responde\n"))
		return
	}
	_, _ = w.Write([]byte("listo\n"))
}
