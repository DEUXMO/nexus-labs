package web

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

type vistaAdmin struct {
	Motores       []adminMotor // programas de verdad que corren en el navegador
	TotalUsuarios int
	TotalEstud    int
	TotalAdmins   int
	Nuevos        int // cuentas de estudiante creadas en los últimos 7 días
	RutasAbiertas int
	TotalRutas    int
	FlagsActivos  int
	TotalFlags    int

	EstadoBase  string
	DetalleBase string
	BaseActiva  bool

	Usuarios  []cuentas.Usuario
	Flags     []adminFlag
	Rutas     []adminRuta
	Actividad []adminActividad

	Candado *adminCandado // nil con «progresion-guiada» apagado

	Fuentes *vistaFuentes // nil si no se pudieron leer

	Google    *adminGoogle    // nil con «oauth-google» apagado y sin ninguna cuenta
	Traslados *adminTraslados // nil con «migracion-v1» apagado y sin ninguno

	// Página de cuentas (/admin/cuentas).
	Buscar      string
	Rol         string
	Confirmar   string // cuenta que espera confirmación
	Registro    string // filtro del registro
	Encontrados int    // cuentas que coinciden, aunque no quepan todas

	Portafolios   *adminPortafolios // /admin/portafolios
	VePortafolios bool              // el interruptor está encendido: sale su enlace

	SinBase bool // la base no responde: los interruptores de rutas y lenguajes quedan bloqueados

	Aviso string
	Error string
}

type adminFlag struct {
	Nombre      string
	Descripcion string
	Dueno       string
	Revisar     string
	Encendido   bool
}

// adminRuta es una fila de «Rutas de la academia».
type adminRuta struct {
	Route
	Clave     string
	Publicada bool   // encendida en FLAGS; si no, aquí no se puede abrir
	Activa    bool   // activa en el panel
	Confirmar bool   // se está pidiendo confirmar que se oculte
	Abierto   bool   // se ven sus lenguajes
	EsModulo  bool   // tiene lenguajes dentro
	Cosa      string // qué se elige dentro: «lenguaje» o «motor»
	Cosas     string
	Lenguajes []adminLenguaje
	Activos   int // cuántos lenguajes están activos
	Propios   int // cuántos tienen niveles propios
	Base      int // niveles que comparten los demás
}

// adminLenguaje es un lenguaje dentro de su módulo.
type adminLenguaje struct {
	*opcionLenguaje
	Clave     string
	Activo    bool
	Nuevo     bool // recién agregado: nadie lo ha activado ni desactivado todavía
	Ultimo    bool // el único activo: no se puede desactivar solo
	Confirmar bool
	Detalle   string // «19 niveles · compartidos con JavaScript» o «1 nivel propio · COB-1»
}

// adminActividad es una línea del registro.
type adminActividad struct {
	Quien, Hizo, Nombre, ID, Donde, Tipo, Dia string
	Cuando                                    time.Time
}

const (
	lineasActividad = 8   // en el resumen
	lineasRegistro  = 50  // en Cuentas y actividad
	maxCuentas      = 100 // en pantalla a la vez; el buscador llega a todas
)

// claveRolAdmin anota en el registro un cambio de rol: activo si se dio, no activo si se quitó.
const claveRolAdmin = "cuenta:" + cuentas.RolAdministrador

// prefijosRegistro son los filtros del registro.
var prefijosRegistro = map[string]string{"rutas": "ruta:", "lenguajes": "lenguaje:", "cuentas": "cuenta:", "fuentes": prefijoFuente, "orden": prefijoCandado, "portafolios": prefijoPortafolio}

// rutasAdmin arma las filas del panel. confirmar es la clave que espera confirmación; abrir, el módulo desplegado.
func (s *Server) rutasAdmin(confirmar, abrir string) []adminRuta {
	e := s.ajustes.Estado()
	var out []adminRuta
	for _, r := range s.rutas() {
		c := s.cursos[r.Slug]
		f := adminRuta{Route: r, Clave: claveRuta(r.Slug), Publicada: s.rutaPublicada(r.Slug), Activa: rutaActivaEn(e, r.Slug)}
		f.Confirmar = f.Activa && confirmar == f.Clave
		if c.RequiereLenguaje() {
			if f.Cosa, f.Cosas = "lenguaje", "lenguajes"; c.Motores {
				f.Cosa, f.Cosas = "motor", "motores"
			}
			f.EsModulo, f.Base, f.Abierto = true, len(c.Niveles), abrir == r.Slug || strings.HasPrefix(confirmar, claveLenguaje(r.Slug, "")) || f.Confirmar
			for _, l := range c.Opciones() {
				if lenguajeActivoEn(e, r.Slug, l.ID) {
					f.Activos++
				}
			}
			for _, l := range c.Opciones() {
				g := adminLenguaje{opcionLenguaje: fichaLenguaje(l.ID), Clave: claveLenguaje(r.Slug, l.ID), Activo: lenguajeActivoEn(e, r.Slug, l.ID)}
				if g.opcionLenguaje == nil {
					g.opcionLenguaje = &opcionLenguaje{Lenguaje: l, Codigo: strings.ToUpper(l.ID)}
				}
				_, tocado := e[g.Clave]
				g.Nuevo = !tocado && !g.Activo
				g.Ultimo = f.Activa && g.Activo && f.Activos == 1
				g.Confirmar = f.Activa && g.Activo && !g.Ultimo && confirmar == g.Clave
				if v := c.Variante(l.ID); v != nil {
					f.Propios++
					g.Detalle = nivelesPropios(v)
				} else {
					var otros []string
					for _, o := range c.Lenguajes {
						if o.ID != l.ID {
							otros = append(otros, o.Nombre)
						}
					}
					g.Detalle = fmt.Sprintf("%d niveles", len(c.Niveles))
					if len(otros) > 0 {
						g.Detalle += " · compartidos con " + strings.Join(otros, " y ")
					}
				}
				f.Lenguajes = append(f.Lenguajes, g)
			}
		}
		out = append(out, f)
	}
	return out
}

func nivelesPropios(v *contenido.Curso) string {
	if len(v.Niveles) == 1 {
		return "1 nivel propio · " + v.Niveles[0].ID
	}
	return fmt.Sprintf("%d niveles propios · %s a %s", len(v.Niveles), v.Niveles[0].ID, v.Niveles[len(v.Niveles)-1].ID)
}

// actividadAdmin traduce el registro a frases. Las líneas de algo que ya no existe se muestran con su clave.
func (s *Server) actividadAdmin(cambios []ajustes.Cambio) []adminActividad {
	var out []adminActividad
	for _, c := range cambios {
		a := adminActividad{Quien: c.Quien, Hizo: "desactivó", Nombre: c.Clave, Tipo: "Otros", Cuando: c.Cuando.UTC(), Dia: c.Cuando.UTC().Format("02/01/2006")}
		if c.Activo {
			a.Hizo = "activó"
		}
		if c.Clave == claveRolAdmin {
			a.Nombre, a.Tipo = c.Sobre, "Cuentas"
			if a.Hizo = "quitó el rol de administrador a"; c.Activo {
				a.Hizo = "hizo administrador a"
			}
		} else if strings.HasPrefix(c.Clave, prefijoPortafolio) {
			a.Nombre, a.Tipo = c.Sobre, "Portafolios"
			if a.Hizo = "ocultó el portafolio"; c.Activo {
				a.Hizo = "restauró el portafolio"
			}
		} else if strings.HasPrefix(c.Clave, prefijoFuente) {
			a.Hizo, a.Nombre, a.Tipo = "revisó las novedades de", c.Sobre, "Fuentes"
		} else if resto, ok := strings.CutPrefix(c.Clave, prefijoCandado); ok {
			a.Tipo, a.Hizo, a.Nombre = "Orden", "quitó el candado de los niveles en", "toda la academia"
			if c.Activo {
				a.Hizo = "puso el candado de los niveles en"
			}
			for i, r := range s.lista {
				if r.Slug == resto {
					a.Nombre = numeroModulo(i) + " " + r.Name
				}
			}
		} else if slug, lenguaje, ok := s.buscarClave(c.Clave); ok {
			for i, r := range s.lista {
				if r.Slug != slug {
					continue
				}
				switch {
				case lenguaje != "":
					a.Nombre, a.ID, a.Donde, a.Tipo = s.cursos[slug].BuscarLenguaje(lenguaje).Nombre, lenguaje, numeroModulo(i)+" "+r.Name, "Lenguajes"
				case s.cursos[slug].RequiereLenguaje():
					a.Hizo, a.Nombre, a.Tipo = a.Hizo+" el módulo completo", r.Name, "Módulo"
				default:
					a.Nombre, a.Tipo = numeroModulo(i)+" "+r.Name, "Rutas"
					if a.Hizo = "ocultó"; c.Activo {
						a.Hizo = "publicó"
					}
				}
			}
		}
		out = append(out, a)
	}
	return out
}

// POST /admin/visibilidad: activa o desactiva una ruta, un módulo o un lenguaje.
func (s *Server) handleAdminVisibilidad(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	clave, activo := r.PostFormValue("clave"), r.PostFormValue("activo") == "si"
	if slug, ok := s.buscarCandado(clave); ok && (activo || r.PostFormValue("activo") == "no") {
		q := url.Values{"aviso": {"visibilidad"}}
		if err := s.ajustes.Cambiar(r.Context(), ajustes.Cambio{QuienID: u.ID, Quien: u.Nombre, Clave: clave, Activo: activo}, permitirCandado(slug, activo)); err != nil {
			s.log.Error("cambiar candado", "clave", clave, "err", err)
			q = url.Values{"error": {"sin-guardar"}}
		}
		http.Redirect(w, r, "/admin?"+q.Encode()+"#orden", http.StatusSeeOther)
		return
	}
	slug, lenguaje, existe := s.buscarClave(clave)
	err := errClaveDesconocida
	if existe && (activo || r.PostFormValue("activo") == "no") {
		err = s.ajustes.Cambiar(r.Context(), ajustes.Cambio{QuienID: u.ID, Quien: u.Nombre, Clave: clave, Activo: activo}, s.permitirCambio(slug, lenguaje, activo))
	}
	q := url.Values{}
	if existe && s.cursos[slug].RequiereLenguaje() {
		q.Set("abrir", slug)
	}
	switch {
	case err == nil:
		q.Set("aviso", "visibilidad")
	case errors.Is(err, errClaveDesconocida):
		q.Set("error", "no-existe")
	case errors.Is(err, errUltimoLenguaje):
		q.Set("error", "ultimo-lenguaje")
	case errors.Is(err, errModuloEnPausa):
		q.Set("error", "modulo-pausa")
	default:
		s.log.Error("cambiar visibilidad", "clave", clave, "err", err)
		q.Set("error", "sin-guardar")
	}
	destino := "/admin?" + q.Encode()
	if existe {
		destino += "#ruta-" + slug
	}
	http.Redirect(w, r, destino, http.StatusSeeOther)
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

func (s *Server) handleAdmin(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	usuarios, err := s.cuentas.ListarUsuarios(r.Context())
	if err != nil {
		s.errorInterno(w, r, "listar usuarios admin", err)
		return
	}
	totalEstud, totalAdmins, nuevos := contarCuentas(usuarios)

	rutas := s.rutas()
	abiertas := 0
	for _, rt := range rutas {
		if rt.Status == "abierta" {
			abiertas++
		}
	}

	nombresFlags := make([]string, 0, len(flags.Known))
	for nombre := range flags.Known {
		nombresFlags = append(nombresFlags, nombre)
	}
	sort.Strings(nombresFlags)
	listaFlags := make([]adminFlag, 0, len(nombresFlags))
	flagsActivos := 0
	for _, nombre := range nombresFlags {
		f := flags.Known[nombre]
		on := s.flags.On(nombre)
		if on {
			flagsActivos++
		}
		listaFlags = append(listaFlags, adminFlag{
			Nombre:      nombre,
			Descripcion: f.Descripcion,
			Dueno:       f.Dueno,
			Revisar:     f.Revisar,
			Encendido:   on,
		})
	}

	estadoBase := "Memoria local"
	detalleBase := "Sin DATABASE_URL configurada; los datos se reinician al apagar."
	baseActiva := false
	if s.db != nil {
		ctx, cancel := context.WithTimeout(r.Context(), time.Second)
		defer cancel()
		if err := s.db.Ping(ctx); err != nil {
			estadoBase = "PostgreSQL sin respuesta"
			detalleBase = "La conexión falló al comprobar la salud de la base."
		} else {
			estadoBase = "PostgreSQL conectada"
			detalleBase = "Base principal respondiendo con normalidad."
			baseActiva = true
		}
	}

	aviso, errMsg := mensajesAdmin(r)

	// Sin el registro, el resto del panel sirve igual.
	cambios, err := s.ajustes.Actividad(r.Context(), "", lineasActividad)
	if err != nil {
		s.log.Error("registro de actividad", "err", err)
	}

	oficiales, err := s.vistaFuentes(r)
	if err != nil {
		s.log.Error("fuentes oficiales", "err", err)
	}

	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "admin", pageData{
		Title:       "Panel de administración | NEXUS LABS",
		Description: "Estado de la academia, rutas, interruptores y cuentas.",
		Usuario:     u,
		Rutas:       rutas,
		Admin: &vistaAdmin{
			VePortafolios: s.flags.On("portafolio-publico"),
			Motores:       s.motoresReales(),
			TotalUsuarios: len(usuarios),
			TotalEstud:    totalEstud,
			TotalAdmins:   totalAdmins,
			Nuevos:        nuevos,
			RutasAbiertas: abiertas,
			TotalRutas:    len(rutas),
			FlagsActivos:  flagsActivos,
			TotalFlags:    len(listaFlags),
			EstadoBase:    estadoBase,
			DetalleBase:   detalleBase,
			BaseActiva:    baseActiva,
			Flags:         listaFlags,
			Rutas:         s.rutasAdmin(r.URL.Query().Get("confirmar"), r.URL.Query().Get("abrir")),
			Candado:       s.candadoAdmin(r.URL.Query().Get("confirmar")),
			Actividad:     s.actividadAdmin(cambios),
			Fuentes:       oficiales,
			Google:        s.googleAdmin(r),
			Traslados:     s.trasladosAdmin(r),
			SinBase:       s.db != nil && !baseActiva,
			Aviso:         aviso,
			Error:         errMsg,
		},
	})
}

// contarCuentas cuenta estudiantes, administradores y estudiantes de los últimos 7 días.
func contarCuentas(usuarios []cuentas.Usuario) (estudiantes, admins, nuevos int) {
	haceUnaSemana := time.Now().AddDate(0, 0, -7)
	for _, u := range usuarios {
		if u.EsAdmin() {
			admins++
			continue
		}
		estudiantes++
		if u.CreadoEn.After(haceUnaSemana) {
			nuevos++
		}
	}
	return estudiantes, admins, nuevos
}

// mensajesAdmin son el aviso y el error que se enseñan tras un cambio.
func mensajesAdmin(r *http.Request) (string, string) {
	aviso := ""
	switch r.URL.Query().Get("aviso") {
	case "rol-actualizado":
		aviso = "Rol actualizado correctamente."
	case "fuentes-revisadas":
		aviso = "Revisión terminada."
	case "fuente-vista":
		aviso = "Anotado como revisado."
	case "visibilidad":
		aviso = "Guardado. Los estudiantes ya lo ven así."
	}
	errMsg := ""
	switch r.URL.Query().Get("error") {
	case "ultimo-admin":
		errMsg = "No puedes quitar el rol al último administrador de la academia."
	case "rol-invalido":
		errMsg = "El rol solicitado no es válido."
	case "usuario-no-encontrado":
		errMsg = "No se encontró la cuenta indicada."
	case "fuente":
		errMsg = "Esa fuente no existe."
	case "fuente-cambio":
		errMsg = "Esa versión ya estaba revisada, o acaba de salir otra. Mira la lista de nuevo."
	case "no-existe":
		errMsg = "Eso ya no existe en la academia."
	case "ultimo-lenguaje":
		errMsg = "Es el último activo. Para ocultar la ruta entera, usa el interruptor de Módulo completo."
	case "modulo-pausa":
		errMsg = "El módulo está desactivado. Actívalo primero para cambiar lo que hay dentro."
	case "sin-guardar":
		errMsg = "No se pudo guardar el cambio y todo sigue como estaba. Vuelve a intentarlo en un momento."
	}
	return aviso, errMsg
}

// GET /admin/cuentas: cuentas con buscador y filtro por rol, y el registro completo.
func (s *Server) handleAdminCuentas(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	usuarios, err := s.cuentas.ListarUsuarios(r.Context())
	if err != nil {
		s.errorInterno(w, r, "listar cuentas admin", err)
		return
	}
	q := r.URL.Query()
	v := &vistaAdmin{VePortafolios: s.flags.On("portafolio-publico"), TotalUsuarios: len(usuarios), Buscar: strings.TrimSpace(q.Get("buscar")), Confirmar: q.Get("confirmar")}
	v.TotalEstud, v.TotalAdmins, v.Nuevos = contarCuentas(usuarios)
	v.Aviso, v.Error = mensajesAdmin(r)
	if rol := q.Get("rol"); rol == cuentas.RolEstudiante || rol == cuentas.RolAdministrador {
		v.Rol = rol
	}
	if prefijosRegistro[q.Get("registro")] != "" {
		v.Registro = q.Get("registro")
	}
	cambios, err := s.ajustes.Actividad(r.Context(), prefijosRegistro[v.Registro], lineasRegistro)
	if err != nil {
		s.errorInterno(w, r, "registro de actividad", err)
		return
	}
	v.Actividad = s.actividadAdmin(cambios)
	buscado := strings.ToLower(v.Buscar)
	for _, x := range usuarios {
		if (v.Rol == "" || x.Rol == v.Rol) && (strings.Contains(strings.ToLower(x.Nombre), buscado) || strings.Contains(x.Correo, buscado)) {
			v.Encontrados++
			if len(v.Usuarios) < maxCuentas {
				v.Usuarios = append(v.Usuarios, x)
			}
		}
	}
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "admin-cuentas", pageData{Title: "Cuentas y actividad | NEXUS LABS", Description: "Cuentas, roles y registro de actividad.", Usuario: u, Admin: v})
}

func (s *Server) handleAdminCambiarRol(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	id := r.PathValue("id")
	rol := r.PostFormValue("rol")
	usuarios, err := s.cuentas.ListarUsuarios(r.Context())
	if err != nil {
		s.errorInterno(w, r, "cambiar rol admin", err)
		return
	}
	err = s.cuentas.CambiarRol(r.Context(), id, rol)
	switch {
	case err == nil:
		if i := slices.IndexFunc(usuarios, func(x cuentas.Usuario) bool { return x.ID == id }); i >= 0 && usuarios[i].Rol != rol {
			c := ajustes.Cambio{QuienID: u.ID, Quien: u.Nombre, Clave: claveRolAdmin, Activo: rol == cuentas.RolAdministrador, Sobre: usuarios[i].Nombre}
			if err := s.ajustes.Anotar(r.Context(), c); err != nil {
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

// adminMotor es la ficha de un motor real en el panel: qué cuesta encenderlo y quién lo ve ahora.
type adminMotor struct {
	motorReal
	Bandera string
	Estado  string
	Clase   string // de la etiqueta: admin-pill-ok, admin-pill-pend o admin-pill-apagado
	URL     string // un reto para probarlo, si el administrador puede abrirlo ahora
}

func (s *Server) motoresReales() []adminMotor {
	out := []adminMotor{}
	for _, r := range slices.Backward(s.lista) { // Linux, Git y SQL: el orden que siempre tuvo el panel
		c := s.cursos[r.Slug]
		p := c.Ficha.MotorReal
		if p == nil { // sin simulador que sustituir: el entorno de la ruta ya es el programa de verdad
			p = &contenido.MotorReal{Entorno: c.Entorno, Retos: c.Ficha.Prefijos, SoloAdmin: c.Ficha.PreviaAdmin}
		}
		f, ok := s.entornos[p.Entorno]
		if !ok || f.MotorReal == nil {
			continue
		}
		m := adminMotor{motorReal: *f.MotorReal, Bandera: f.Interruptor, Estado: "Apagado", Clase: "admin-pill-apagado"}
		reto := ""
		if x := c.PrimeroCon(p.Retos); x != nil {
			reto = urlReto(c, x)
		}
		switch {
		case s.flags.On(f.Interruptor):
			m.Estado, m.Clase, m.URL = "Lo ven todos", "admin-pill-ok", reto
		case p.SoloAdmin:
			m.Estado, m.Clase, m.URL = "Solo administradores", "admin-pill-pend", reto
		}
		out = append(out, m)
	}
	return out
}
