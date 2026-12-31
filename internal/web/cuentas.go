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
	s.render(w, http.StatusOK, "crear-cuenta", s.datosCuenta(r, "Crea tu cuenta"))
}

func (s *Server) handleCrearCuenta(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	reg := cuentas.Registro{Nombre: r.PostFormValue("nombre"), Correo: r.PostFormValue("correo"), Clave: r.PostFormValue("clave")}
	d := s.datosCuenta(r, "Crea tu cuenta")
	if errs := reg.Validar(); len(errs) > 0 {
		d.Form = formCuenta{Nombre: reg.Nombre, Correo: reg.Correo}
		d.Errores = errs
		d.Aviso = "Revisa los campos marcados."
		s.render(w, http.StatusUnprocessableEntity, "crear-cuenta", d)
		return
	}
	u, tok, err := s.cuentas.Registrar(r.Context(), reg)
	if errors.Is(err, cuentas.ErrCorreoUsado) {
		d.Form = formCuenta{Nombre: reg.Nombre, Correo: reg.Correo}
		d.Errores = cuentas.ErroresCampo{"correo": "Ya hay una cuenta con este correo. Si es tuya, entra con tu contraseña."}
		d.Aviso, d.CorreoUsado = "Ya hay una cuenta con este correo.", true
		s.render(w, http.StatusConflict, "crear-cuenta", d)
		return
	}
	if err != nil {
		s.errorInterno(w, r, "crear cuenta", err)
		return
	}
	s.ponerSesion(w, tok)
	s.irTrasCrear(w, r, u)
}

func (s *Server) handleEntrarForm(w http.ResponseWriter, r *http.Request) {
	if u, _ := s.usuario(r); u != nil {
		http.Redirect(w, r, "/inicio", http.StatusSeeOther)
		return
	}
	s.render(w, http.StatusOK, "entrar", s.datosCuenta(r, "Entrar"))
}

func (s *Server) handleEntrar(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	correo := cuentas.NormalizarCorreo(r.PostFormValue("correo"))
	u, tok, err := s.cuentas.Entrar(r.Context(), correo, r.PostFormValue("clave"))
	d := s.datosCuenta(r, "Entrar")
	d.Form = formCuenta{Correo: correo}
	switch {
	case err == nil:
		s.ponerSesion(w, tok)
		s.irTrasEntrar(w, r, u)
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
		s.errorInterno(w, r, "entrar", err)
	}
}

// irTrasEntrar: el administrador entra a su panel; «Ver como estudiante» lo lleva al inicio de alumno.
func (s *Server) irTrasEntrar(w http.ResponseWriter, r *http.Request, u cuentas.Usuario) {
	destino := "/inicio"
	if u.EsAdmin() {
		destino = "/admin"
	}
	if p := s.pasarPrueba(w, r, u.ID); p != "" {
		destino = "/inicio?prueba=" + p
	}
	http.Redirect(w, r, destino, http.StatusSeeOther)
}

// irTrasCrear lleva al inicio de una cuenta recién creada.
func (s *Server) irTrasCrear(w http.ResponseWriter, r *http.Request, u cuentas.Usuario) {
	destino := "/inicio?bienvenida=1"
	if p := s.pasarPrueba(w, r, u.ID); p != "" {
		destino += "&prueba=" + p
	}
	http.Redirect(w, r, destino, http.StatusSeeOther)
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
		s.errorInterno(w, r, "resumen", err)
		return
	}
	historial, err := s.progreso.Historial(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, r, "historial", err)
		return
	}
	hechos := make(map[string]bool, len(historial))
	for _, h := range historial {
		hechos[h.Reto] = true
	}
	cursos, err := s.cursosDe(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, r, "leer lenguaje", err)
		return
	}
	ruta := s.rutaDondeSigue(cursos, historial, hechos)
	var inicio vistaInicio
	if c := cursos[ruta.Slug]; c != nil {
		inicio = calcularInicio(c, hechos)
	}
	inicio.Meta = calcularMeta(historial, ritmoElegido(r), s.progreso.Ahora())
	inicio.ponerActividad(historial, s.cursos, s.lista, s.progreso.Ahora())
	inicio.ponerRutas(s.rutas(), cursos, hechos)
	if s.flags.On("radar") {
		inicio.Radar = calcularRadar(inicio.Rutas, ruta.Slug)
	}
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "inicio", pageData{
		Title:        "Tu inicio | NEXUS LABS",
		Description:  "Tu progreso en NEXUS LABS.",
		Usuario:      u,
		Bienvenida:   r.URL.Query().Get("bienvenida") == "1",
		ClaveNueva:   r.URL.Query().Get("clave") == "nueva",
		Resumen:      res,
		PruebaPasada: r.URL.Query().Get("prueba"),
		Inicio:       inicio,
		Primera:      ruta,
		AulaAbierta:  ruta.Status == "abierta",

		AvisoTraslado: s.avisoTraslado(r, u.ID),
	})
}

func (s *Server) datosCuenta(r *http.Request, titulo string) pageData {
	return pageData{
		Title:       titulo + " | NEXUS LABS",
		Description: "Tu cuenta guarda los retos que completas, tu racha y tus XP.",
		Nav:         "entrar",
		Pagina:      r.URL.Path,
		Rutas:       s.rutas(),
		Errores:     cuentas.ErroresCampo{},

		GoogleDisponible: s.googleDisponible(),
		GoogleFallo:      googleFallos[r.URL.Query().Get("google")],

		RecuperarDisponible: s.recuperarDisponible(),
		Prueba:              s.vistaDePrueba(r),
	}
}
