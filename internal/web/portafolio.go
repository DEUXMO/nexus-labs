package web

import (
	"context"
	"errors"
	"net/http"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/portafolio"
)

// Portafolio público (Etapa 35, interruptor «portafolio-publico»). El alumno escoge un alias y qué enseña, y
// cualquiera con el enlace /u/{alias} ve su avance. Nunca salen el correo, los intentos ni cuándo entró.

// prefijoPortafolio anota en el registro del panel que se ocultó o se restauró un portafolio.
const prefijoPortafolio = "portafolio:"

// vistaPortafolio es lo que ve un visitante. Lo que el alumno no enseña no llega a la plantilla.
type vistaPortafolio struct {
	Nombre  string
	Alias   string
	Titular string
	Desde   int // año en que abrió su cuenta
	Enlace  string
	Propio  bool // lo mira su dueño

	Niveles, TotalNiveles int
	Porcentaje            int

	Racha, XP   int
	VeRacha     bool
	Radar       *vistaRadar
	Constancias []vistaConstancia
	VeConst     bool
	Proyectos   []proyectoHecho
	VeProyectos bool
}

// proyectoHecho es un proyecto final con todos sus retos superados.
type proyectoHecho struct {
	Ruta, Titulo, Nombre, Resumen string
	Retos                         int
}

func (s *Server) armarPortafolio(r *http.Request, p portafolio.Portafolio, de cuentas.Usuario) (*vistaPortafolio, error) {
	ctx := r.Context()
	origen, _ := s.origenPropio(r)
	v := &vistaPortafolio{Nombre: de.Nombre, Alias: p.Alias, Titular: p.Titular, Desde: de.CreadoEn.UTC().Year(), Enlace: origen + "/u/" + p.Alias, VeRacha: p.Racha, VeProyectos: p.Proyectos}
	hechos, err := s.progreso.Completados(ctx, de.ID, "")
	if err != nil {
		return nil, err
	}
	cursos, err := s.cursosDe(ctx, de.ID)
	if err != nil {
		return nil, err
	}
	var inicio vistaInicio
	inicio.ponerRutas(s.rutas(), cursos, hechos)
	radar := calcularRadar(inicio.Rutas, "")
	v.Niveles, v.TotalNiveles, v.Porcentaje = radar.NivelesHechos, radar.TotalNiveles, radar.Porcentaje
	if p.Radar {
		v.Radar = radar
	}
	if p.Racha {
		res, err := s.progreso.Resumen(ctx, de.ID)
		if err != nil {
			return nil, err
		}
		v.Racha, v.XP = res.Racha, res.XP
	}
	if p.Constancias && s.flags.On("constancias") {
		// Solo con el enlace de las constancias activo: si no, sus folios no se pueden comprobar.
		if v.VeConst, err = s.constancias.Compartidas(ctx, de.ID); err != nil {
			return nil, err
		}
		if v.VeConst {
			suyas, err := s.constancias.DeUsuario(ctx, de.ID)
			if err != nil {
				return nil, err
			}
			for _, c := range suyas {
				v.Constancias = append(v.Constancias, s.verConstancia(r, c, de.Nombre, true))
			}
		}
	}
	if p.Proyectos {
		if v.Proyectos, err = s.proyectosHechos(ctx, de.ID); err != nil {
			return nil, err
		}
	}
	return v, nil
}

func (s *Server) proyectosHechos(ctx context.Context, usuarioID string) ([]proyectoHecho, error) {
	pistas, err := s.pistas(ctx, usuarioID)
	if err != nil {
		return nil, err
	}
	var out []proyectoHecho
	for _, p := range pistas {
		for _, n := range p.Niveles {
			if n.EsFinal() && n.Estado == "hecho" {
				out = append(out, proyectoHecho{Ruta: p.Slug, Titulo: p.Titulo, Nombre: n.Nombre, Resumen: n.Resumen, Retos: n.Retos})
			}
		}
	}
	return out, nil
}

// GET /u/{alias}: el portafolio. Apagado, privado, oculto o inexistente responden lo mismo.
func (s *Server) handlePortafolio(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("X-Robots-Tag", "noindex") // tiene el nombre de una persona: no es para los buscadores
	u, _ := s.usuario(r)
	d := pageData{Title: "Portafolio | NEXUS LABS", Description: "Portafolio de un estudiante de NEXUS LABS.", Usuario: u, Nav: "entrar", PaginaPortafolio: true}
	err := portafolio.ErrNoExiste
	if s.flags.On("portafolio-publico") {
		var p portafolio.Portafolio
		if p, err = s.portafolios.Publico(r.Context(), r.PathValue("alias")); err == nil {
			var de cuentas.Usuario
			if de, err = s.cuentas.UsuarioPorID(r.Context(), p.UsuarioID); err == nil {
				d.Portafolio, err = s.armarPortafolio(r, p, de)
			}
			if err == nil {
				d.Title = de.Nombre + " | Portafolio en NEXUS LABS"
				d.Portafolio.Propio = u != nil && u.ID == de.ID
			}
		}
	}
	estado := http.StatusOK
	if errors.Is(err, portafolio.ErrNoExiste) || errors.Is(err, cuentas.ErrUsuarioNoExiste) {
		estado = http.StatusNotFound
	} else if err != nil {
		s.errorInterno(w, r, "portafolio", err)
		return
	}
	s.render(w, estado, "portafolio", d)
}

// vistaMiPortafolio es «Mi portafolio público», en Mi cuenta.
type vistaMiPortafolio struct {
	portafolio.Portafolio
	Aviso       string
	Enlace      string // el guardado, si se puede abrir
	Errores     portafolio.Errores
	Sugerencias []string
	Guardados   string // el alias guardado, aunque el campo tenga otro sin guardar

	SinEnlaceConstancias bool // quiere enseñarlas, pero su enlace está apagado
}

func (s *Server) miPortafolio(r *http.Request, u *cuentas.Usuario) (*vistaMiPortafolio, error) {
	p, err := s.portafolios.DeUsuario(r.Context(), u.ID)
	if err != nil {
		return nil, err
	}
	v := &vistaMiPortafolio{Portafolio: p, Guardados: p.Alias}
	if p.Visible() {
		origen, _ := s.origenPropio(r)
		v.Enlace = origen + "/u/" + p.Alias
	}
	if s.flags.On("constancias") {
		si, err := s.constancias.Compartidas(r.Context(), u.ID)
		if err != nil {
			return nil, err
		}
		v.SinEnlaceConstancias = p.Constancias && !si
	}
	switch r.URL.Query().Get("portafolio") {
	case "publicado":
		if v.Enlace != "" {
			v.Aviso = "Listo: quien tenga tu enlace puede ver tu portafolio."
		}
	case "guardado":
		v.Aviso = "Guardamos los cambios de tu portafolio."
	case "privado":
		if !p.Publico {
			v.Aviso = "Listo: tu portafolio es privado. El enlace ya no lo enseña."
		}
	}
	return v, nil
}

// alumnoConPortafolio deja pasar a quien tiene sesión, con el interruptor encendido y el formulario leído.
func (s *Server) alumnoConPortafolio(w http.ResponseWriter, r *http.Request) *cuentas.Usuario {
	if !s.flags.On("portafolio-publico") {
		s.handleNotFound(w, r)
		return nil
	}
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return nil
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return nil
	}
	return u
}

// POST /cuenta/portafolio: guarda el alias, el titular y los bloques; con accion=publicar, además lo publica.
func (s *Server) handleGuardarPortafolio(w http.ResponseWriter, r *http.Request) {
	u := s.alumnoConPortafolio(w, r)
	if u == nil {
		return
	}
	p, err := s.portafolios.DeUsuario(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, r, "leer portafolio", err)
		return
	}
	marcado := func(campo string) bool { return r.PostFormValue(campo) == "si" }
	p.Alias, p.Titular = r.PostFormValue("alias"), r.PostFormValue("titular")
	p.Radar, p.Constancias, p.Proyectos, p.Racha = marcado("radar"), marcado("constancias"), marcado("proyectos"), marcado("racha")
	aviso := "guardado"
	if r.PostFormValue("accion") == "publicar" {
		p.Publico, aviso = true, "publicado"
	}
	errores := p.Validar()
	var sugerencias []string
	if len(errores) == 0 {
		err := s.portafolios.Guardar(r.Context(), p)
		if err == nil {
			http.Redirect(w, r, "/cuenta?portafolio="+aviso+"#portafolio", http.StatusSeeOther)
			return
		}
		if errors.Is(err, portafolio.ErrAliasUsado) {
			errores["alias"] = "Ese alias ya está en uso."
			sugerencias, err = s.portafolios.Sugerir(r.Context(), p.Alias)
		}
		if err != nil {
			s.errorInterno(w, r, "guardar portafolio", err)
			return
		}
	}
	d, err := s.datosMiCuenta(r, u)
	if err != nil {
		s.errorInterno(w, r, "mi cuenta", err)
		return
	}
	// Se devuelve lo que escribió; que sea público o no sigue siendo lo guardado.
	v := d.Cuenta.Portafolio
	p.Publico = v.Publico
	v.Portafolio, v.Errores, v.Sugerencias = p, errores, sugerencias
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusUnprocessableEntity, "cuenta", d)
}

// POST /cuenta/portafolio/privado: el enlace deja de funcionar. Conserva el alias y lo demás.
func (s *Server) handlePortafolioPrivado(w http.ResponseWriter, r *http.Request) {
	u := s.alumnoConPortafolio(w, r)
	if u == nil {
		return
	}
	if err := s.portafolios.Privado(r.Context(), u.ID); err != nil {
		s.errorInterno(w, r, "portafolio privado", err)
		return
	}
	http.Redirect(w, r, "/cuenta?portafolio=privado#portafolio", http.StatusSeeOther)
}

// adminPortafolios es /admin/portafolios. No enseña correos.
type adminPortafolios struct {
	Publicos, Privados, Ocultos int
	Ver                         string // "", "publicos" u "ocultos"
	Filas                       []adminPortafolio
	Encontrados                 int
}

type adminPortafolio struct {
	portafolio.Portafolio
	Nombre string
}

// GET /admin/portafolios
func (s *Server) handleAdminPortafolios(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	if !s.flags.On("portafolio-publico") {
		s.handleNotFound(w, r)
		return
	}
	usuarios, err := s.cuentas.ListarUsuarios(r.Context())
	if err != nil {
		s.errorInterno(w, r, "listar cuentas admin", err)
		return
	}
	todos, err := s.portafolios.A.Listar(r.Context())
	if err != nil {
		s.errorInterno(w, r, "listar portafolios", err)
		return
	}
	nombres := make(map[string]string, len(usuarios))
	for _, x := range usuarios {
		nombres[x.ID] = x.Nombre
	}
	p := &adminPortafolios{}
	if ver := r.URL.Query().Get("ver"); ver == "publicos" || ver == "ocultos" {
		p.Ver = ver
	}
	for _, x := range todos {
		if x.Oculto {
			p.Ocultos++
		} else {
			p.Publicos++
		}
		if p.Ver == "" || (p.Ver == "ocultos") == x.Oculto {
			if p.Encontrados++; len(p.Filas) < maxCuentas {
				p.Filas = append(p.Filas, adminPortafolio{x, nombres[x.UsuarioID]})
			}
		}
	}
	p.Privados = max(0, len(usuarios)-len(todos))
	v := &vistaAdmin{Portafolios: p}
	switch r.URL.Query().Get("aviso") {
	case "oculto":
		v.Aviso = "Portafolio ocultado. Su enlace ya no lo enseña y su dueño lo ve en Mi cuenta."
	case "restaurado":
		v.Aviso = "Portafolio restaurado."
	}
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "admin-portafolios", pageData{Title: "Portafolios públicos | NEXUS LABS", Description: "Revisar los portafolios públicos.", Usuario: u, Admin: v})
}

// POST /admin/portafolios/{alias}: lo oculta (oculto=si) o lo restaura. Se puede deshacer y queda en el registro.
func (s *Server) handleAdminOcultarPortafolio(w http.ResponseWriter, r *http.Request) {
	u, ok := s.requerirAdmin(w, r)
	if !ok {
		return
	}
	if !s.flags.On("portafolio-publico") {
		s.handleNotFound(w, r)
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	oculto := r.PostFormValue("oculto") == "si"
	p, err := s.portafolios.A.Ocultar(r.Context(), r.PathValue("alias"), oculto)
	if errors.Is(err, portafolio.ErrNoExiste) {
		s.handleNotFound(w, r)
		return
	}
	if err != nil {
		s.errorInterno(w, r, "ocultar portafolio", err)
		return
	}
	c := ajustes.Cambio{QuienID: u.ID, Quien: u.Nombre, Clave: prefijoPortafolio + p.Alias, Activo: !oculto, Sobre: "/u/" + p.Alias}
	if err := s.ajustes.Anotar(r.Context(), c); err != nil {
		s.log.Error("anotar portafolio", "err", err) // ya cambió: no se le dice que falló
	}
	aviso := "restaurado"
	if oculto {
		aviso = "oculto"
	}
	http.Redirect(w, r, "/admin/portafolios?aviso="+aviso, http.StatusSeeOther)
}
