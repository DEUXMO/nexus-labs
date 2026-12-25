package web

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/DEUXMO/nexus-labs/internal/correo"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
)

// vistaRecuperar es lo que muestran /recuperar y /nueva-clave.
type vistaRecuperar struct {
	Enviado        bool   // /recuperar: ya se pidió el enlace
	Codigo         string // /nueva-clave: el código del enlace (va en un campo oculto del formulario)
	EnlaceInvalido bool   // /nueva-clave: el enlace no existe, ya se usó o caducó
	Minutos        int
	CorreoTapado   string // a•••@correo.com
}

// recuperarDisponible: interruptor encendido y un modo de enviar correos configurado.
func (s *Server) recuperarDisponible() bool {
	return s.flags.On("recuperar-clave") && s.correo != nil && s.sitioURL != ""
}

func (s *Server) datosRecuperar(r *http.Request, titulo string) pageData {
	d := s.datosCuenta(r, titulo)
	d.Recuperar.Minutos = int(cuentas.DuracionEnlace / time.Minute)
	return d
}

// GET /recuperar: pide el correo.
func (s *Server) handleRecuperarForm(w http.ResponseWriter, r *http.Request) {
	if !s.recuperarDisponible() {
		s.handleNotFound(w, r)
		return
	}
	if u, _ := s.usuario(r); u != nil {
		http.Redirect(w, r, "/inicio", http.StatusSeeOther)
		return
	}
	s.render(w, http.StatusOK, "recuperar", s.datosRecuperar(r, "Recupera tu contraseña"))
}

// POST /recuperar: si hay cuenta, envía el enlace. La respuesta es la misma haya cuenta o no.
func (s *Server) handleRecuperar(w http.ResponseWriter, r *http.Request) {
	if !s.recuperarDisponible() {
		s.handleNotFound(w, r)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	d := s.datosRecuperar(r, "Recupera tu contraseña")
	dir := cuentas.NormalizarCorreo(r.PostFormValue("correo"))
	if m := cuentas.ValidarCorreo(dir); m != "" {
		d.Form = formCuenta{Correo: dir}
		d.Errores = cuentas.ErroresCampo{"correo": m}
		s.render(w, http.StatusUnprocessableEntity, "recuperar", d)
		return
	}
	u, codigo, err := s.cuentas.PedirRecuperacion(r.Context(), dir)
	if err != nil {
		s.errorInterno(w, r, "pedir recuperación", err)
		return
	}
	if u != nil {
		enlace := s.sitioURL + "/nueva-clave?codigo=" + url.QueryEscape(codigo)
		m, err := correo.Recuperacion(u.Correo, u.Nombre, enlace, d.Recuperar.Minutos)
		if err != nil {
			s.errorInterno(w, r, "armar correo", err)
			return
		}
		// Se envía en segundo plano: así la respuesta tarda lo mismo haya cuenta o no, y nadie
		// puede averiguar por el tiempo qué correos están registrados.
		go s.enviarCorreo(m, u.ID)
	}
	d.Form = formCuenta{Correo: dir}
	d.Recuperar.Enviado = true
	d.Recuperar.CorreoTapado = taparCorreo(dir)
	s.render(w, http.StatusOK, "recuperar", d)
}

// taparCorreo deja la primera letra y el dominio, por si alguien más mira la pantalla.
func taparCorreo(correo string) string {
	nombre, dominio, _ := strings.Cut(correo, "@")
	letra, _ := utf8.DecodeRuneInString(nombre)
	return string(letra) + "•••@" + dominio
}

func (s *Server) enviarCorreo(m correo.Mensaje, usuarioID string) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	// En los registros nunca va el enlace (con él se podría cambiar la contraseña) ni el correo.
	if err := s.correo.Enviar(ctx, m); err != nil {
		s.log.Error("enviar correo de recuperación", "usuario", usuarioID, "err", err)
		return
	}
	s.log.Info("correo de recuperación enviado", "usuario", usuarioID)
}

// cabecerasEnlace: la página del enlace no se guarda en caché ni envía su dirección (con el
// código dentro) a otras webs.
func cabecerasEnlace(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Referrer-Policy", "no-referrer")
}

// GET /nueva-clave?codigo=...: formulario de la contraseña nueva. Mirar el enlace no lo gasta.
func (s *Server) handleNuevaClaveForm(w http.ResponseWriter, r *http.Request) {
	if !s.recuperarDisponible() {
		s.handleNotFound(w, r)
		return
	}
	cabecerasEnlace(w)
	d := s.datosRecuperar(r, "Crea tu contraseña nueva")
	codigo := r.URL.Query().Get("codigo")
	valido, err := s.cuentas.EnlaceValido(r.Context(), codigo)
	if err != nil {
		s.errorInterno(w, r, "comprobar enlace", err)
		return
	}
	if !valido {
		d.Recuperar.EnlaceInvalido = true
		s.render(w, http.StatusGone, "nueva-clave", d)
		return
	}
	d.Recuperar.Codigo = codigo
	s.render(w, http.StatusOK, "nueva-clave", d)
}

// POST /nueva-clave: guarda la contraseña, gasta el enlace y deja al alumno dentro.
func (s *Server) handleNuevaClave(w http.ResponseWriter, r *http.Request) {
	if !s.recuperarDisponible() {
		s.handleNotFound(w, r)
		return
	}
	cabecerasEnlace(w)
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	d := s.datosRecuperar(r, "Crea tu contraseña nueva")
	codigo, clave := r.PostFormValue("codigo"), r.PostFormValue("clave")
	errores := cuentas.ErroresCampo{}
	if m := cuentas.ValidarClave(clave); m != "" {
		errores["clave"] = m
	} else if r.PostFormValue("clave-repetida") != clave {
		errores["clave-repetida"] = "Las dos contraseñas no coinciden. Escríbelas otra vez."
	}
	if len(errores) > 0 {
		d.Recuperar.Codigo = codigo
		d.Errores = errores
		s.render(w, http.StatusUnprocessableEntity, "nueva-clave", d)
		return
	}
	u, tok, err := s.cuentas.Restablecer(r.Context(), codigo, clave)
	if errors.Is(err, cuentas.ErrEnlaceInvalido) {
		d.Recuperar.EnlaceInvalido = true
		s.render(w, http.StatusGone, "nueva-clave", d)
		return
	}
	if err != nil {
		s.errorInterno(w, r, "restablecer contraseña", err)
		return
	}
	s.ponerSesion(w, tok)
	destino := "/inicio?clave=nueva"
	if p := s.pasarPrueba(w, r, u.ID); p != "" {
		destino += "&prueba=" + p
	}
	http.Redirect(w, r, destino, http.StatusSeeOther)
}

// GET /pruebas/ultimo-correo?para=...: solo fuera de producción y con el buzón de prueba. La prueba
// de pantalla lo usa para seguir el enlace sin enviar correos reales.
func (s *Server) handleUltimoCorreo(w http.ResponseWriter, r *http.Request) {
	if s.production || s.buzon == nil {
		s.handleNotFound(w, r)
		return
	}
	m, err := s.buzon.Ultimo(cuentas.NormalizarCorreo(r.URL.Query().Get("para")))
	if err != nil {
		http.Error(w, "No hay correos para esa dirección.", http.StatusNotFound)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	_, _ = w.Write([]byte(m.Texto))
}
