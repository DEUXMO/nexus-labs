package web

import (
	"errors"
	"net/http"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
)

// Niveles de Programación que se muestran en el inicio personal. Los IDs LOG-n
// de la app anterior se conservan; aquí solo van los nombres de los 5 primeros.

const limiteFormulario = 16 << 10 // 16 KB: de sobra para nombre, correo y contraseña

// nombreCookie: en producción lleva el prefijo __Host-, que obliga al navegador a
// aceptarla solo por HTTPS, sin dominio y para todo el sitio.
func (s *Server) nombreCookie() string {
	if s.production {
		return "__Host-sesion"
	}
	return "sesion"
}

func (s *Server) ponerSesion(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     s.nombreCookie(),
		Value:    token,
		Path:     "/",
		MaxAge:   int(cuentas.DuracionSesion / time.Second),
		HttpOnly: true, // JavaScript no puede leerla
		Secure:   s.production,
		SameSite: http.SameSiteLaxMode,
	})
}

func (s *Server) quitarSesion(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{Name: s.nombreCookie(), Value: "", Path: "/", MaxAge: -1, HttpOnly: true, Secure: s.production, SameSite: http.SameSiteLaxMode})
}

// usuario devuelve el alumno con sesión abierta, o nil.
func (s *Server) usuario(r *http.Request) (*cuentas.Usuario, string) {
	c, err := r.Cookie(s.nombreCookie())
	if err != nil || c.Value == "" {
		return nil, ""
	}
	u, err := s.cuentas.Sesion(r.Context(), c.Value)
	if err != nil {
		if !errors.Is(err, cuentas.ErrSesionInvalida) {
			s.log.Error("leer sesión", "err", err)
		}
		return nil, ""
	}
	return &u, c.Value
}

func (s *Server) handleCrearCuentaForm(w http.ResponseWriter, r *http.Request) {
	if u, _ := s.usuario(r); u != nil {
		http.Redirect(w, r, "/inicio", http.StatusSeeOther)
		return
	}
	s.render(w, http.StatusOK, "crear-cuenta", s.datosCuenta("Crea tu cuenta"))
}

func (s *Server) handleCrearCuenta(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	reg := cuentas.Registro{Nombre: r.PostFormValue("nombre"), Correo: r.PostFormValue("correo"), Clave: r.PostFormValue("clave")}
	d := s.datosCuenta("Crea tu cuenta")
	if errs := reg.Validar(); len(errs) > 0 {
		d.Form = formCuenta{Nombre: reg.Nombre, Correo: reg.Correo}
		d.Errores = errs
		d.Aviso = "Revisa los campos marcados."
		s.render(w, http.StatusUnprocessableEntity, "crear-cuenta", d)
		return
	}
	_, tok, err := s.cuentas.Registrar(r.Context(), reg)
	if errors.Is(err, cuentas.ErrCorreoUsado) {
		d.Form = formCuenta{Nombre: reg.Nombre, Correo: reg.Correo}
		d.Errores = cuentas.ErroresCampo{"correo": "Ya hay una cuenta con este correo. Si es tuya, entra con tu contraseña."}
		d.Aviso = "Ya hay una cuenta con este correo."
		s.render(w, http.StatusConflict, "crear-cuenta", d)
		return
	}
	if err != nil {
		s.errorInterno(w, "crear cuenta", err)
		return
	}
	s.ponerSesion(w, tok)
	http.Redirect(w, r, "/inicio?bienvenida=1", http.StatusSeeOther)
}

func (s *Server) handleEntrarForm(w http.ResponseWriter, r *http.Request) {
	if u, _ := s.usuario(r); u != nil {
		http.Redirect(w, r, "/inicio", http.StatusSeeOther)
		return
	}
	s.render(w, http.StatusOK, "entrar", s.datosCuenta("Entrar"))
}

func (s *Server) handleEntrar(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	correo := cuentas.NormalizarCorreo(r.PostFormValue("correo"))
	_, tok, err := s.cuentas.Entrar(r.Context(), correo, r.PostFormValue("clave"))
	d := s.datosCuenta("Entrar")
	d.Form = formCuenta{Correo: correo}
	switch {
	case err == nil:
		s.ponerSesion(w, tok)
		http.Redirect(w, r, "/inicio", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrDemasiados):
		d.Bloqueado = true
		d.Aviso = "Has probado muchas veces. Por seguridad, espera 15 minutos antes de volver a intentarlo."
		w.Header().Set("Retry-After", "900")
		s.render(w, http.StatusTooManyRequests, "entrar", d)
	case errors.Is(err, cuentas.ErrCredenciales):
		d.Aviso = "El correo o la contraseña no coinciden. Revisa los dos y vuelve a intentarlo."
		d.Errores = cuentas.ErroresCampo{"clave": "no coincide"}
		s.render(w, http.StatusUnauthorized, "entrar", d)
	default:
		s.errorInterno(w, "entrar", err)
	}
}

func (s *Server) handleSalir(w http.ResponseWriter, r *http.Request) {
	if _, tok := s.usuario(r); tok != "" {
		if err := s.cuentas.Salir(r.Context(), tok); err != nil {
			s.log.Error("salir", "err", err)
		}
	}
	s.quitarSesion(w)
	http.Redirect(w, r, "/", http.StatusSeeOther)
}

func (s *Server) handleInicio(w http.ResponseWriter, r *http.Request) {
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	res, err := s.progreso.Resumen(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, "resumen", err)
		return
	}
	hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
	if err != nil {
		s.errorInterno(w, "completados", err)
		return
	}
	rutas := s.rutas()
	var inicio vistaInicio
	if c := s.cursos[Rutas[0].Slug]; c != nil {
		inicio = calcularInicio(c, hechos)
	}
	inicio.RetosHechosTotal = len(hechos)
	inicio.RutasProgreso = calcularProgresoRutas(rutas, s.cursos, hechos, inicio)
	for _, rp := range inicio.RutasProgreso {
		if rp.Status == "abierta" {
			inicio.RutasAbiertas++
		}
		if rp.RetosHechos > 0 {
			inicio.RutasIniciadas++
		}
	}
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "inicio", pageData{
		Title:       "Tu inicio | NEXUS LABS",
		Description: "Tu progreso en NEXUS LABS.",
		Usuario:     u,
		Bienvenida:  r.URL.Query().Get("bienvenida") == "1",
		ClaveNueva:  r.URL.Query().Get("clave") == "nueva",
		Resumen:     res,
		Inicio:      inicio,
		Rutas:       rutas,
		Primera:     Rutas[0],
		AulaAbierta: s.flags.On("aula"),
	})
}

func (s *Server) datosCuenta(titulo string) pageData {
	nav := "entrar"
	if titulo == "Entrar" {
		nav = "crear-cuenta"
	}
	return pageData{
		Title:       titulo + " | NEXUS LABS",
		Description: "Tu cuenta guarda los retos que completas, tu racha y tus XP.",
		Nav:         nav,
		Rutas:       s.rutas(),
		Errores:     cuentas.ErroresCampo{},

		RecuperarDisponible: s.recuperarDisponible(),
	}
}

func (s *Server) errorInterno(w http.ResponseWriter, donde string, err error) {
	s.log.Error(donde, "err", err)
	http.Error(w, "Algo falló en el servidor. Vuelve a intentarlo en un momento.", http.StatusInternalServerError)
}
