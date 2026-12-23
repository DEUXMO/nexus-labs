package web

import (
	"context"
	"errors"
	"net/http"
	"sort"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

type vistaAdmin struct {
	TotalUsuarios int
	TotalEstud    int
	TotalAdmins   int
	ModulosAbrir  int
	TotalModulos  int
	FlagsActivos  int
	TotalFlags    int

	EstadoBase  string
	DetalleBase string
	BaseActiva  bool

	Usuarios []cuentas.Usuario
	Flags    []adminFlag
	Modulos  []Route
	Bandeja  []adminBandeja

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

type adminBandeja struct {
	Slug       string
	Nombre     string
	Validacion string
	Estado     string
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
			Title:       "Acceso restringido | NEXUS LABS",
			Description: "Esta sección solo está disponible para administradores.",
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
		s.errorInterno(w, "listar usuarios admin", err)
		return
	}
	var totalEstud, totalAdmins int
	for _, usr := range usuarios {
		if usr.EsAdmin() {
			totalAdmins++
		} else {
			totalEstud++
		}
	}

	rutas := s.rutas()
	modulosAbrir := 0
	bandeja := make([]adminBandeja, 0, len(rutas))
	for _, rt := range rutas {
		if rt.Status == "abierta" {
			modulosAbrir++
		}
		validacion := "En preparación"
		if rt.Status == "abierta" {
			validacion = "Automática en aula"
		}
		bandeja = append(bandeja, adminBandeja{
			Slug:       rt.Slug,
			Nombre:     rt.Name,
			Validacion: validacion,
			Estado:     "Sin cambios pendientes · Motor multi-fuente en preparación",
		})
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

	aviso := ""
	if r.URL.Query().Get("aviso") == "rol-actualizado" {
		aviso = "Rol actualizado correctamente."
	}
	errMsg := ""
	switch r.URL.Query().Get("error") {
	case "ultimo-admin":
		errMsg = "No puedes quitar el rol al último administrador de la academia."
	case "rol-invalido":
		errMsg = "El rol solicitado no es válido."
	case "usuario-no-encontrado":
		errMsg = "No se encontró la cuenta indicada."
	}

	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "admin", pageData{
		Title:       "Panel de administración | NEXUS LABS",
		Description: "Estado de la academia, módulos, interruptores y roles.",
		Usuario:     u,
		Rutas:       rutas,
		Admin: &vistaAdmin{
			TotalUsuarios: len(usuarios),
			TotalEstud:    totalEstud,
			TotalAdmins:   totalAdmins,
			ModulosAbrir:  modulosAbrir,
			TotalModulos:  len(rutas),
			FlagsActivos:  flagsActivos,
			TotalFlags:    len(listaFlags),
			EstadoBase:    estadoBase,
			DetalleBase:   detalleBase,
			BaseActiva:    baseActiva,
			Usuarios:      usuarios,
			Flags:         listaFlags,
			Modulos:       rutas,
			Bandeja:       bandeja,
			Aviso:         aviso,
			Error:         errMsg,
		},
	})
}

func (s *Server) handleAdminCambiarRol(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requerirAdmin(w, r); !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	id := r.PathValue("id")
	rol := r.PostFormValue("rol")
	err := s.cuentas.CambiarRol(r.Context(), id, rol)
	switch {
	case err == nil:
		http.Redirect(w, r, "/admin?aviso=rol-actualizado", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrUltimoAdmin):
		http.Redirect(w, r, "/admin?error=ultimo-admin", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrRolInvalido):
		http.Redirect(w, r, "/admin?error=rol-invalido", http.StatusSeeOther)
	case errors.Is(err, cuentas.ErrUsuarioNoExiste):
		http.Redirect(w, r, "/admin?error=usuario-no-encontrado", http.StatusSeeOther)
	default:
		s.errorInterno(w, "cambiar rol admin", err)
	}
}
