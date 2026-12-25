package web

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

// Cuánto enseña cada lista del panel. Con más cuentas, el buscador encuentra las demás.
const (
	maxCuentasPanel     = 100
	actividadEnResumen  = 5
	actividadEnRegistro = 40
)

type vistaAdmin struct {
	Pestana string // resumen o cuentas

	TotalUsuarios int
	TotalEstud    int
	TotalAdmins   int
	Nuevos        int // cuentas de estudiante creadas en los últimos 7 días
	RutasAbiertas int
	FlagsActivos  int

	EstadoBase  string
	DetalleBase string
	BaseActiva  bool
	BaseCaida   bool // hay base configurada y no responde: los interruptores quedan bloqueados

	Flags     []adminFlag
	Rutas     []adminRuta
	Modulo    *adminRuta // la primera ruta con lenguajes, para el resumen
	Actividad []ajustes.Suceso

	// Cuentas y roles
	Usuarios    []cuentas.Usuario
	Encontrados int
	Buscar      string
	Rol         string // "", estudiante o administrador
	Confirmar   string // id de la cuenta cuyo cambio de rol se está confirmando
	Registro    string // tipo de suceso que se enseña; "" todos

	Aviso string
	Error string
}

// adminRuta es una fila de «Rutas de la academia».
type adminRuta struct {
	Route
	Numero     string
	Publicable bool // la configuración del servidor la permite
	Activa     bool // el administrador la tiene encendida
	Bloqueada  bool // su interruptor no se puede usar ahora
	Desplegada bool // se ven sus lenguajes
	Confirmar  bool // se está confirmando apagarla
	Lenguajes  []adminLenguaje
	Activos    int
}

// EnLinea dice si los alumnos la ven hoy.
func (r adminRuta) EnLinea() bool { return r.Publicable && r.Activa }

type adminLenguaje struct {
	opcionLenguaje
	Detalle   string
	Activo    bool
	Nuevo     bool // recién agregado: nadie lo ha activado aún
	Ultimo    bool // el único activo: no se apaga solo
	Confirmar bool
}

type adminFlag struct {
	Nombre      string
	Descripcion string
	Revisar     string
	Encendido   bool
}

func (s *Server) requerirAdmin(w http.ResponseWriter, r *http.Request) (*cuentas.Usuario, bool) {
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return nil, false
	}
	if !u.EsAdmin() {
		w.Header().Set("Cache-Control", "private, no-store")
		s.render(w, http.StatusForbidden, "prohibido", pageData{
			Title:       "Sin permiso | NEXUS LABS",
			Description: "Esta página es solo para administradores.",
			Usuario:     u,
		})
		return nil, false
	}
	return u, true
}

// rutasDelPanel arma las filas. abrir es la ruta desplegada y confirmar, lo que se va a apagar: «web» o «programacion/cob».
func (s *Server) rutasDelPanel(abrir, confirmar string, caida bool) []adminRuta {
	var out []adminRuta
	for i, rt := range s.rutas() {
		f := adminRuta{Route: rt, Numero: numeroModulo(i), Publicable: s.rutaPublicable(rt.Slug), Activa: s.ajustes.RutaActiva(rt.Slug)}
		f.Bloqueada = caida || !f.Publicable
		f.Confirmar = confirmar == rt.Slug && f.Activa && !f.Bloqueada
		if c := s.cursos[rt.Slug]; c != nil && c.RequiereLenguaje() {
			f.Desplegada = abrir == rt.Slug || confirmar == rt.Slug || strings.HasPrefix(confirmar, rt.Slug+"/")
			f.Lenguajes = s.lenguajesDelPanel(c)
			for _, l := range f.Lenguajes {
				if l.Activo {
					f.Activos++
				}
			}
			for j := range f.Lenguajes {
				l := &f.Lenguajes[j]
				l.Ultimo = l.Activo && f.Activos == 1
				l.Confirmar = confirmar == rt.Slug+"/"+l.ID && l.Activo && !l.Ultimo && !f.Bloqueada && f.Activa
			}
		}
		out = append(out, f)
	}
	return out
}

// lenguajesDelPanel sale del catálogo: un lenguaje nuevo aparece solo.
func (s *Server) lenguajesDelPanel(c *contenido.Curso) []adminLenguaje {
	var out []adminLenguaje
	for _, l := range c.Opciones() {
		a := adminLenguaje{Activo: s.ajustes.LenguajeActivo(c.Slug, l.ID), Nuevo: s.ajustes.LenguajeNuevo(c.Slug, l.ID)}
		a.opcionLenguaje = opcionLenguaje{Lenguaje: l, Codigo: strings.ToUpper(l.ID)}
		if ficha := fichaLenguaje(l.ID); ficha != nil {
			a.opcionLenguaje = *ficha
		}
		if v := c.Variante(l.ID); v != nil {
			a.Detalle = fmt.Sprintf("%d niveles propios", len(v.Niveles))
			if len(v.Niveles) == 1 {
				a.Detalle = "1 nivel propio · " + v.Niveles[0].ID
			}
		} else {
			var otros []string
			for _, o := range c.Lenguajes {
				if o.ID != l.ID {
					otros = append(otros, o.Nombre)
				}
			}
			a.Detalle = fmt.Sprintf("%d niveles", len(c.Niveles))
			if len(otros) > 0 {
				a.Detalle += " · compartidos con " + strings.Join(otros, " y ")
			}
		}
		out = append(out, a)
	}
	return out
}

func (v *vistaAdmin) contar(usuarios []cuentas.Usuario) {
	v.TotalUsuarios = len(usuarios)
	haceUnaSemana := time.Now().AddDate(0, 0, -7)
	for _, u := range usuarios {
		if u.EsAdmin() {
			v.TotalAdmins++
			continue
		}
		v.TotalEstud++
		if u.CreadoEn.After(haceUnaSemana) {
			v.Nuevos++
		}
	}
}

func (v *vistaAdmin) ponerFlags(encendidos flags.Set) {
	for nombre, f := range flags.Known {
		on := encendidos.On(nombre)
		if on {
			v.FlagsActivos++
		}
		v.Flags = append(v.Flags, adminFlag{Nombre: nombre, Descripcion: f.Descripcion, Revisar: f.Revisar, Encendido: on})
	}
	slices.SortFunc(v.Flags, func(a, b adminFlag) int { return cmp.Compare(a.Nombre, b.Nombre) })
}

// comprobarBase dice cómo está PostgreSQL y, si responde, renueva los ajustes guardados.
func (s *Server) comprobarBase(r *http.Request, v *vistaAdmin) {
	if s.db == nil {
		v.EstadoBase, v.DetalleBase = "Memoria local", "Sin DATABASE_URL configurada; los datos se reinician al apagar."
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	err := s.db.Ping(ctx)
	if err == nil {
		err = s.ajustes.Cargar(ctx)
	}
	if err != nil {
		s.log.Warn("panel: la base no responde", "err", err)
		v.EstadoBase, v.DetalleBase, v.BaseCaida = "PostgreSQL sin respuesta", "La conexión falló al comprobar la salud de la base.", true
		return
	}
	v.EstadoBase, v.DetalleBase, v.BaseActiva = "PostgreSQL conectada", "Base principal respondiendo con normalidad.", true
}

// Mensajes que las acciones dejan en la dirección al volver al panel.
var (
	avisosAdmin = map[string]string{
		"rol-actualizado": "Rol actualizado correctamente.",
		"guardado":        "Cambio guardado. Los estudiantes ya lo ven así.",
	}
	erroresAdmin = map[string]string{
		"ultimo-admin":          "No puedes quitar el rol al último administrador de la academia.",
		"rol-invalido":          "El rol solicitado no es válido.",
		"usuario-no-encontrado": "No se encontró la cuenta indicada.",
		"ultimo-lenguaje":       "Es el último lenguaje activo. Para ocultar la ruta entera usa «Módulo completo».",
		"no-publicable":         "Esa ruta está apagada en la configuración del servidor (FLAGS): primero hay que encenderla ahí.",
	}
)

// GET /admin: resumen, rutas y lenguajes.
func (s *Server) handleAdmin(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	v := &vistaAdmin{Pestana: "resumen", Aviso: avisosAdmin[q.Get("aviso")], Error: erroresAdmin[q.Get("error")]}
	s.comprobarBase(r, v)
	usuarios, err := s.cuentas.ListarUsuarios(r.Context())
	if err == nil {
		v.Actividad, err = s.ajustes.Actividad(r.Context(), "", actividadEnResumen)
	}
	if err != nil && !v.BaseCaida {
		s.errorInterno(w, r, "panel", err)
		return
	}
	v.contar(usuarios)
	v.ponerFlags(s.flags)
	v.Rutas = s.rutasDelPanel(q.Get("abrir"), q.Get("confirmar"), v.BaseCaida)
	for i := range v.Rutas {
		if v.Rutas[i].EnLinea() {
			v.RutasAbiertas++
		}
		if v.Modulo == nil && v.Rutas[i].Lenguajes != nil {
			v.Modulo = &v.Rutas[i]
		}
	}
	s.pintarPanel(w, u, "admin", "Panel de administración | NEXUS LABS", v)
}

// GET /admin/cuentas: cuentas, roles y registro de actividad.
func (s *Server) handleAdminCuentas(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	q := r.URL.Query()
	v := &vistaAdmin{Pestana: "cuentas", Aviso: avisosAdmin[q.Get("aviso")], Error: erroresAdmin[q.Get("error")],
		Buscar: strings.TrimSpace(q.Get("buscar")), Rol: q.Get("rol"), Confirmar: q.Get("confirmar"), Registro: q.Get("registro")}
	if !cuentas.RolValido(v.Rol) {
		v.Rol = ""
	}
	if !slices.Contains([]string{ajustes.TipoRutas, ajustes.TipoLenguajes, ajustes.TipoCuentas}, v.Registro) {
		v.Registro = ""
	}
	usuarios, err := s.cuentas.ListarUsuarios(r.Context())
	if err != nil {
		s.errorInterno(w, r, "listar usuarios admin", err)
		return
	}
	if v.Actividad, err = s.ajustes.Actividad(r.Context(), v.Registro, actividadEnRegistro); err != nil {
		s.errorInterno(w, r, "registro de actividad", err)
		return
	}
	v.contar(usuarios)
	buscado := strings.ToLower(v.Buscar)
	for _, x := range usuarios {
		if (v.Rol == "" || x.Rol == v.Rol) && (strings.Contains(strings.ToLower(x.Nombre), buscado) || strings.Contains(x.Correo, buscado)) {
			v.Encontrados++
			if len(v.Usuarios) < maxCuentasPanel {
				v.Usuarios = append(v.Usuarios, x)
			}
		}
	}
	s.pintarPanel(w, u, "admin-cuentas", "Cuentas y actividad | NEXUS LABS", v)
}

func (s *Server) pintarPanel(w http.ResponseWriter, u *cuentas.Usuario, pagina, titulo string, v *vistaAdmin) {
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, pagina, pageData{Title: titulo, Description: "Estado de la academia, rutas, lenguajes y cuentas.", Usuario: u, Admin: v})
}

// formularioAdmin comprueba el permiso y lee el formulario. Si devuelve nil, ya respondió.
func (s *Server) formularioAdmin(w http.ResponseWriter, r *http.Request) *cuentas.Usuario {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return nil
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return nil
	}
	return u
}

// activoPedido lee el campo «activo» (si o no). Otra cosa no cambia nada.
func activoPedido(r *http.Request) (activo, valido bool) {
	v := r.PostFormValue("activo")
	return v == "si", v == "si" || v == "no"
}

// POST /admin/rutas/{ruta}: enciende o apaga una ruta completa.
func (s *Server) handleAdminCambiarRuta(w http.ResponseWriter, r *http.Request) {
	u := s.formularioAdmin(w, r)
	if u == nil {
		return
	}
	slug := r.PathValue("ruta")
	i := slices.IndexFunc(Rutas, func(x Route) bool { return x.Slug == slug })
	activo, valido := activoPedido(r)
	if i < 0 || !valido {
		s.handleNotFound(w, r)
		return
	}
	vuelta := "/admin?"
	if c := s.cursos[slug]; c != nil && c.RequiereLenguaje() {
		vuelta += "abrir=" + slug + "&"
	}
	if !s.rutaPublicable(slug) {
		http.Redirect(w, r, vuelta+"error=no-publicable", http.StatusSeeOther)
		return
	}
	if err := s.ajustes.CambiarRuta(r.Context(), slug, activo, ajustes.Suceso{ActorID: u.ID, Actor: u.Nombre, Objeto: Rutas[i].Name}); err != nil {
		s.errorInterno(w, r, "cambiar ruta", err)
		return
	}
	http.Redirect(w, r, vuelta+"aviso=guardado#ruta-"+slug, http.StatusSeeOther)
}

// POST /admin/rutas/{ruta}/lenguajes/{lenguaje}: enciende o apaga un lenguaje de la ruta.
func (s *Server) handleAdminCambiarLenguaje(w http.ResponseWriter, r *http.Request) {
	u := s.formularioAdmin(w, r)
	if u == nil {
		return
	}
	c := s.cursos[r.PathValue("ruta")]
	activo, valido := activoPedido(r)
	var l *contenido.Lenguaje
	if c != nil && c.RequiereLenguaje() {
		l = c.BuscarLenguaje(r.PathValue("lenguaje"))
	}
	if l == nil || !valido {
		s.handleNotFound(w, r)
		return
	}
	var todos []string
	for _, o := range c.Opciones() {
		todos = append(todos, o.ID)
	}
	err := s.ajustes.CambiarLenguaje(r.Context(), c.Slug, l.ID, todos, activo, ajustes.Suceso{ActorID: u.ID, Actor: u.Nombre, Objeto: l.Nombre + " en " + c.Nombre})
	vuelta := "/admin?abrir=" + c.Slug
	switch {
	case errors.Is(err, ajustes.ErrUltimoLenguaje):
		http.Redirect(w, r, vuelta+"&error=ultimo-lenguaje", http.StatusSeeOther)
	case err != nil:
		s.errorInterno(w, r, "cambiar lenguaje", err)
	default:
		http.Redirect(w, r, vuelta+"&aviso=guardado#lenguaje-"+l.ID, http.StatusSeeOther)
	}
}

// POST /admin/usuarios/{id}/rol
func (s *Server) handleAdminCambiarRol(w http.ResponseWriter, r *http.Request) {
	u := s.formularioAdmin(w, r)
	if u == nil {
		return
	}
	id, rol := r.PathValue("id"), r.PostFormValue("rol")
	var antes cuentas.Usuario
	usuarios, err := s.cuentas.ListarUsuarios(r.Context())
	if err != nil {
		s.errorInterno(w, r, "cambiar rol admin", err)
		return
	}
	if i := slices.IndexFunc(usuarios, func(x cuentas.Usuario) bool { return x.ID == id }); i >= 0 {
		antes = usuarios[i]
	}
	err = s.cuentas.CambiarRol(r.Context(), id, rol)
	switch {
	case err == nil:
		if antes.Rol != rol {
			accion := "hizo administrador a"
			if rol == cuentas.RolEstudiante {
				accion = "quitó el rol de administrador a"
			}
			if err := s.ajustes.Anotar(r.Context(), ajustes.Suceso{ActorID: u.ID, Actor: u.Nombre, Tipo: ajustes.TipoCuentas, Accion: accion, Objeto: antes.Nombre}); err != nil {
				s.log.Error("anotar cambio de rol", "err", err) // el rol ya cambió: no se le dice que falló
			}
		}
		http.Redirect(w, r, "/admin/cuentas?aviso=rol-actualizado", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrUltimoAdmin):
		http.Redirect(w, r, "/admin/cuentas?error=ultimo-admin", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrRolInvalido):
		http.Redirect(w, r, "/admin/cuentas?error=rol-invalido", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrUsuarioNoExiste):
		http.Redirect(w, r, "/admin/cuentas?error=usuario-no-encontrado", http.StatusSeeOther)
	default:
		s.errorInterno(w, r, "cambiar rol admin", err)
	}
}
