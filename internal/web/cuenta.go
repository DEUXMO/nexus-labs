package web

import (
	"errors"
	"net/http"
	"slices"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
)

// vistaCuenta es lo que muestra «Mi cuenta» (/cuenta).
type vistaCuenta struct {
	Catalogos []vistaCatalogo // un bloque por ruta abierta en la que se elige lenguaje o motor
	Guardada  bool            // se acaba de cambiar la contraseña

	NombreGuardado bool
	NombreEscrito  string // lo que hay en el campo del nombre

	Constancias *vistaConstancias  // nil si están apagadas
	Portafolio  *vistaMiPortafolio // nil con el interruptor «portafolio-publico» apagado
	Google      *vistaGoogle       // nil si está apagado y la cuenta no lo usa
	SinClave    bool               // cuenta creada con Google que aún no tiene contraseña
	Traslado    bool               // se puede traer el avance de la versión anterior
}

// vistaCatalogo es el bloque «Tu lenguaje en Programación» o «Tu motor en Bases de datos».
type vistaCatalogo struct {
	Curso        *contenido.Curso
	Ancla        string              // «lenguaje» o «motor»
	Lenguaje     *contenido.Lenguaje // el escogido; nil si aún no escogió
	Ficha        *opcionLenguaje     // la tarjeta del escogido
	Base         []tarjetaLenguaje   // los que comparten niveles
	Propias      []tarjetaLenguaje   // y los que tienen los suyos
	Propios      *lenguajesPropios
	PuedeCambiar bool                // aún no hizo retos de los niveles que comparten Python y JavaScript
	PyJs         bool                // se ofrecen los dos: se explica cómo se elige entre ellos
	EnPausa      *contenido.Lenguaje // el que escogió, si el administrador lo desactivó
}

// tarjetaLenguaje es un lenguaje de la lista de «Mi cuenta».
type tarjetaLenguaje struct {
	opcionLenguaje
	Actual  bool
	Fijo    bool // no se puede pasar a él: ya hizo retos con el otro que comparte niveles
	Guardar bool // es su base: vuelve a ella desde un lenguaje con niveles propios
}

// tarjetasLenguaje prepara la lista. libres son los lenguajes a los que puede cambiar ahora.
func tarjetasLenguaje(opciones []opcionLenguaje, activo, compartido string, libres []contenido.Lenguaje) []tarjetaLenguaje {
	var out []tarjetaLenguaje
	for _, o := range opciones {
		libre := slices.ContainsFunc(libres, func(l contenido.Lenguaje) bool { return l.ID == o.ID })
		out = append(out, tarjetaLenguaje{opcionLenguaje: o, Actual: o.ID == activo, Fijo: o.ID != activo && !libre, Guardar: o.ID == compartido})
	}
	return out
}

// datosMiCuenta arma la página, con lo que el alumno eligió en cada ruta que lo permite.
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
	if err := s.ponerMetodos(r, u, d.Cuenta); err != nil {
		return d, err
	}
	for _, c := range s.cursosConLenguaje() {
		v, err := s.catalogoCuenta(r, u, c)
		if err != nil {
			return d, err
		}
		d.Cuenta.Catalogos = append(d.Cuenta.Catalogos, v)
	}
	d.Cuenta.Traslado = s.flags.On("migracion-v1")
	if s.flags.On("constancias") {
		v, err := s.misConstancias(r, u)
		if err != nil {
			return d, err
		}
		v.Guardado = r.URL.Query().Get("constancias") == "guardado"
		d.Cuenta.Constancias = v
	}
	if s.flags.On("portafolio-publico") {
		v, err := s.miPortafolio(r, u)
		if err != nil {
			return d, err
		}
		d.Cuenta.Portafolio = v
	}
	return d, nil
}

func (s *Server) catalogoCuenta(r *http.Request, u *cuentas.Usuario, c *contenido.Curso) (vistaCatalogo, error) {
	v := vistaCatalogo{Curso: c, Ancla: "lenguaje", Propios: propiosDe(c), PyJs: c.BuscarLenguaje("py") != nil && c.BuscarLenguaje("js") != nil}
	if c.Motores {
		v.Ancla = "motor"
	}
	id, pausa, err := s.lenguajeDe(r.Context(), u.ID, c)
	if err != nil {
		return v, err
	}
	v.EnPausa = pausa
	if v.Lenguaje = c.BuscarLenguaje(id); v.Lenguaje != nil || pausa != nil {
		hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
		if err != nil {
			return v, err
		}
		compartido, err := s.progreso.Lenguaje(r.Context(), u.ID, c.Slug)
		if err != nil {
			return v, err
		}
		libres := lenguajesParaCambiar(c, id, compartido, hechos)
		base, propias := repartir(opcionesParaCurso(c))
		v.Base, v.Propias = tarjetasLenguaje(base, id, compartido, libres), tarjetasLenguaje(propias, id, compartido, libres)
		v.PuedeCambiar = puedeCambiarLenguaje(c, hechos)
		if v.Ficha = fichaLenguaje(id); v.Lenguaje == nil {
			v.Ficha = fichaLenguaje(pausa.ID)
		}
	}
	return v, nil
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
	if d.Cuenta.SinClave {
		err = s.cuentas.CrearClave(r.Context(), *u, tok, nueva)
	} else {
		err = s.cuentas.CambiarClave(r.Context(), *u, tok, r.PostFormValue("clave-actual"), nueva)
	}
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
