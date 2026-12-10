// Package web contiene el servidor HTTP: rutas, plantillas, archivos estáticos y cabeceras de seguridad.
package web

import (
	"bytes"
	"context"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"html/template"
	"io/fs"
	"log/slog"
	"net/http"
	"path"
	"sort"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/flags"
)

//go:embed templates/*.html
var templateFiles embed.FS

//go:embed static
var staticFiles embed.FS

// Pinger es lo mínimo que /readyz necesita de la base de datos.
type Pinger interface {
	Ping(ctx context.Context) error
}

// Server agrupa las dependencias del sitio.
type Server struct {
	log        *slog.Logger
	db         Pinger // puede ser nil si se arranca sin base de datos
	flags      flags.Set
	production bool
	pages      map[string]*template.Template
	assetVer   string
	static     fs.FS
}

// Options configura New.
type Options struct {
	Logger     *slog.Logger
	DB         Pinger
	Flags      flags.Set
	Production bool
}

// New prepara plantillas y estáticos. Si una plantilla tiene un error, falla al arrancar,
// no cuando un alumno abre la página.
func New(o Options) (*Server, error) {
	static, err := fs.Sub(staticFiles, "static")
	if err != nil {
		return nil, err
	}
	ver, err := hashFS(static)
	if err != nil {
		return nil, err
	}
	s := &Server{log: o.Logger, db: o.DB, flags: o.Flags, production: o.Production, assetVer: ver, static: static}
	if s.log == nil {
		s.log = slog.Default()
	}
	if s.flags == nil {
		s.flags = flags.Set{}
	}
	funcs := template.FuncMap{
		// asset añade la huella del contenido: al cambiar un CSS/JS cambia la URL y el
		// navegador descarga la versión nueva sin tener que subir números a mano.
		"asset": func(p string) string { return "/static/" + p + "?v=" + s.assetVer },
	}
	s.pages = map[string]*template.Template{}
	for _, page := range []string{"home", "notfound"} {
		t, err := template.New("layout.html").Funcs(funcs).ParseFS(templateFiles, "templates/layout.html", "templates/brand.html", "templates/"+page+".html")
		if err != nil {
			return nil, err
		}
		s.pages[page] = t
	}
	return s, nil
}

// Handler devuelve el enrutador con todo el middleware aplicado.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", s.handleHome)
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /readyz", s.handleReady)
	mux.Handle("GET /static/", s.staticHandler())
	mux.HandleFunc("GET /favicon.ico", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/static/img/isotipo.svg", http.StatusMovedPermanently)
	})
	mux.HandleFunc("/", s.handleNotFound)
	return s.logRequests(s.securityHeaders(mux))
}

func (s *Server) staticHandler() http.Handler {
	files := http.StripPrefix("/static/", http.FileServerFS(s.static))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("v") == s.assetVer {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "public, max-age=300")
		}
		files.ServeHTTP(w, r)
	})
}

// render pinta una página completa. Se escribe primero en memoria para que un error
// de plantilla dé un 500 limpio y no media página.
func (s *Server) render(w http.ResponseWriter, status int, page string, data any) {
	var buf bytes.Buffer
	if err := s.pages[page].Execute(&buf, data); err != nil {
		s.log.Error("plantilla", "page", page, "err", err)
		http.Error(w, "Error interno al preparar la página.", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.WriteHeader(status)
	_, _ = w.Write(buf.Bytes())
}

// hashFS calcula una huella corta de todos los estáticos.
func hashFS(fsys fs.FS) (string, error) {
	var names []string
	err := fs.WalkDir(fsys, ".", func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			names = append(names, p)
		}
		return err
	})
	if err != nil {
		return "", err
	}
	sort.Strings(names)
	h := sha256.New()
	for _, n := range names {
		b, err := fs.ReadFile(fsys, n)
		if err != nil {
			return "", err
		}
		h.Write([]byte(path.Clean(n)))
		h.Write(b)
	}
	return hex.EncodeToString(h.Sum(nil))[:10], nil
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(code int) {
	r.status = code
	r.ResponseWriter.WriteHeader(code)
}

func (s *Server) logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)
		if r.URL.Path == "/healthz" {
			return
		}
		s.log.Info("http", "method", r.Method, "path", r.URL.Path, "status", rec.status, "ms", time.Since(start).Milliseconds())
	})
}
