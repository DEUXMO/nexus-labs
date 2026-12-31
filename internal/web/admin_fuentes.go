package web

import (
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/fuentes"
)

const prefijoFuente = "fuente:" // claves del registro de actividad

// vistaFuentes es lo que muestra /admin/fuentes y el resumen de /admin.
type vistaFuentes struct {
	Fuentes    []fuenteAdmin
	Pendientes []fuenteAdmin
	Fallos     []fuenteAdmin
	Rutas      int       // cuántas rutas tienen alguna fuente vigilada
	Ultima     time.Time // la consulta más reciente; vacía si nunca se ha revisado
	AlDia      int       // cuántas respondieron la última vez
}

type fuenteAdmin struct {
	fuentes.Fuente
	fuentes.Estado
	NombreRuta string // «03 · Bases de datos»
}

// Sitio es el dominio donde se leen las novedades.
func (f fuenteAdmin) Sitio() string {
	u, err := url.Parse(f.Novedades)
	if err != nil {
		return ""
	}
	return strings.TrimPrefix(u.Host, "www.")
}

func (s *Server) vistaFuentes(r *http.Request) (*vistaFuentes, error) {
	estados, err := s.fuentes.Estados(r.Context())
	if err != nil {
		return nil, err
	}
	v := &vistaFuentes{}
	for i, ruta := range s.lista {
		tiene := false
		for _, f := range s.fuentes.Lista {
			if f.Ruta != ruta.Slug {
				continue
			}
			tiene = true
			x := fuenteAdmin{Fuente: f, Estado: estados[f.ID], NombreRuta: numeroModulo(i) + " · " + ruta.Name}
			v.Fuentes = append(v.Fuentes, x)
			if x.Pendiente() {
				v.Pendientes = append(v.Pendientes, x)
			}
			if x.Fallo != "" {
				v.Fallos = append(v.Fallos, x)
			} else if !x.Leida.IsZero() {
				v.AlDia++
			}
			if x.Intento.After(v.Ultima) {
				v.Ultima = x.Intento
			}
		}
		if tiene {
			v.Rutas++
		}
	}
	return v, nil
}

// GET /admin/fuentes: qué proyectos oficiales publicaron una versión nueva.
func (s *Server) handleAdminFuentes(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	f, err := s.vistaFuentes(r)
	if err != nil {
		s.errorInterno(w, r, "fuentes oficiales", err)
		return
	}
	v := &vistaAdmin{Fuentes: f}
	v.Aviso, v.Error = mensajesAdmin(r)
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "admin-fuentes", pageData{Title: "Fuentes oficiales | NEXUS LABS", Description: "Versiones nuevas de los proyectos que enseña la academia.", Usuario: u, Admin: v})
}

// POST /admin/fuentes/revisar: consulta ahora todas las fuentes, o solo la del campo «fuente».
func (s *Server) handleAdminRevisarFuentes(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requerirAdmin(w, r); !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	var ids []string
	if id := r.PostFormValue("fuente"); id != "" {
		ids = append(ids, id)
	}
	err := s.fuentes.Revisar(r.Context(), ids...)
	switch {
	case errors.Is(err, fuentes.ErrDesconocida):
		http.Redirect(w, r, "/admin/fuentes?error=fuente", http.StatusSeeOther)
	case err != nil:
		s.errorInterno(w, r, "revisar fuentes oficiales", err)
	default:
		http.Redirect(w, r, "/admin/fuentes?aviso=fuentes-revisadas", http.StatusSeeOther)
	}
}

// POST /admin/fuentes/{id}/vista: el administrador ya leyó qué trae esa versión.
func (s *Server) handleAdminFuenteVista(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	id, version := r.PathValue("id"), r.PostFormValue("version")
	cambio, err := s.fuentes.MarcarVista(r.Context(), id, version)
	switch {
	case errors.Is(err, fuentes.ErrDesconocida):
		http.Redirect(w, r, "/admin/fuentes?error=fuente", http.StatusSeeOther)
		return
	case err != nil:
		s.errorInterno(w, r, "marcar fuente revisada", err)
		return
	case !cambio: // ya lo marcó otro administrador, o salió otra versión mientras leía esta
		http.Redirect(w, r, "/admin/fuentes?error=fuente-cambio", http.StatusSeeOther)
		return
	}
	f, _ := s.fuentes.Buscar(id)
	if err := s.ajustes.Anotar(r.Context(), ajustes.Cambio{QuienID: u.ID, Quien: u.Nombre, Clave: prefijoFuente + id, Activo: true, Sobre: f.Nombre + " " + version}); err != nil {
		s.log.Error("anotar fuente revisada", "err", err) // ya quedó marcada: no se le dice que falló
	}
	http.Redirect(w, r, "/admin/fuentes?aviso=fuente-vista", http.StatusSeeOther)
}
