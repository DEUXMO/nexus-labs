package web

import (
	"errors"
	"net/http"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
)

// vistaCuenta es lo que muestra «Mi cuenta» (/cuenta).
type vistaCuenta struct {
	Curso        *contenido.Curso     // primer curso abierto con elección de lenguaje; nil si no hay ninguno
	Lenguaje     *contenido.Lenguaje  // el escogido; nil si aún no escogió
	Otros        []contenido.Lenguaje // a los que puede cambiar ahora
	Propios      *lenguajesPropios
	PuedeCambiar bool                // aún no hizo retos de los niveles que comparten Python y JavaScript
	PyJs         bool                // se ofrecen los dos: se explica cómo se elige entre ellos
	EnPausa      *contenido.Lenguaje // el que escogió, si el administrador lo desactivó
	Guardada     bool                // se acaba de cambiar la contraseña

	NombreGuardado bool
	NombreEscrito  string // lo que hay en el campo del nombre
}

// datosMiCuenta arma la página con el lenguaje del alumno en el primer curso que permite elegirlo.
func (s *Server) datosMiCuenta(r *http.Request, u *cuentas.Usuario) (pageData, error) {
	d := pageData{
		Title:       "Mi cuenta | NEXUS LABS",
		Description: "Tus datos, tu lenguaje y tu contraseña.",
		Usuario:     u,
		Errores:     cuentas.ErroresCampo{},
		Cuenta: &vistaCuenta{
			Guardada:       r.URL.Query().Get("clave") == "guardada",
			NombreGuardado: r.URL.Query().Get("nombre") == "guardado",
			NombreEscrito:  u.Nombre,
		},
	}
	c := s.cursoConLenguaje()
	if c == nil {
		return d, nil
	}
	d.Cuenta.Curso, d.Cuenta.Propios = c, propiosDe(c)
	d.Cuenta.PyJs = c.BuscarLenguaje("py") != nil && c.BuscarLenguaje("js") != nil
	id, pausa, err := s.lenguajeDe(r.Context(), u.ID, c)
	if err != nil {
		return d, err
	}
	d.Cuenta.EnPausa = pausa
	if d.Cuenta.Lenguaje = c.BuscarLenguaje(id); d.Cuenta.Lenguaje != nil {
		hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
		if err != nil {
			return d, err
		}
		compartido, err := s.progreso.Lenguaje(r.Context(), u.ID, c.Slug)
		if err != nil {
			return d, err
		}
		d.Cuenta.Otros, d.Cuenta.PuedeCambiar = lenguajesParaCambiar(c, id, compartido, hechos), puedeCambiarLenguaje(c, hechos)
	}
	return d, nil
}

// GET /cuenta: «Mi cuenta». Se llega pulsando el nombre en la cabecera.
func (s *Server) handleCuenta(w http.ResponseWriter, r *http.Request) {
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	d, err := s.datosMiCuenta(r, u)
	if err != nil {
		s.errorInterno(w, r, "mi cuenta", err)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "cuenta", d)
}

// POST /cuenta/nombre: cambia el nombre con el que se saluda al alumno.
func (s *Server) handleCambiarNombre(w http.ResponseWriter, r *http.Request) {
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	nombre := cuentas.NormalizarNombre(r.PostFormValue("nombre"))
	if m := cuentas.ValidarNombre(nombre); m != "" {
		d, err := s.datosMiCuenta(r, u)
		if err != nil {
			s.errorInterno(w, r, "mi cuenta", err)
			return
		}
		d.Cuenta.NombreEscrito = nombre
		d.Errores = cuentas.ErroresCampo{"nombre": m}
		w.Header().Set("Cache-Control", "private, no-store")
		s.render(w, http.StatusUnprocessableEntity, "cuenta", d)
		return
	}
	if err := s.cuentas.CambiarNombre(r.Context(), u.ID, nombre); err != nil {
		s.errorInterno(w, r, "cambiar nombre", err)
		return
	}
	http.Redirect(w, r, "/cuenta?nombre=guardado", http.StatusSeeOther)
}

// POST /cuenta/clave: cambia la contraseña. Pide la actual y cierra las sesiones de los demás
// dispositivos (la de este sigue abierta).
func (s *Server) handleCambiarClave(w http.ResponseWriter, r *http.Request) {
	u, tok := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	d, err := s.datosMiCuenta(r, u)
	if err != nil {
		s.errorInterno(w, r, "mi cuenta", err)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	nueva := r.PostFormValue("clave")
	if m := cuentas.ValidarClave(nueva); m != "" {
		d.Errores = cuentas.ErroresCampo{"clave": m}
		d.Aviso = "Revisa la contraseña nueva."
		s.render(w, http.StatusUnprocessableEntity, "cuenta", d)
		return
	}
	err = s.cuentas.CambiarClave(r.Context(), *u, tok, r.PostFormValue("clave-actual"), nueva)
	switch {
	case err == nil:
		http.Redirect(w, r, "/cuenta?clave=guardada", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrDemasiados):
		d.Bloqueado = true
		d.Aviso = "Has probado muchas veces. Por seguridad, espera 15 minutos antes de volver a intentarlo."
		w.Header().Set("Retry-After", "900")
		s.render(w, http.StatusTooManyRequests, "cuenta", d)
	case errors.Is(err, cuentas.ErrCredenciales):
		d.Errores = cuentas.ErroresCampo{"clave-actual": "No coincide con tu contraseña actual."}
		d.Aviso = "La contraseña actual no coincide."
		s.render(w, http.StatusUnauthorized, "cuenta", d)
	default:
		s.errorInterno(w, r, "cambiar contraseña", err)
	}
}
