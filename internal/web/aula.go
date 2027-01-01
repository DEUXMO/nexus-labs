package web

import (
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// vistaAula es lo que la plantilla aula.html necesita para pintar un reto.
type vistaAula struct {
	Curso             *contenido.Curso
	Nivel             *contenido.Nivel
	Reto              *contenido.Reto
	Pasos             []pasoAula          // los pasos del nivel con sus retos (los puntos de arriba)
	Archivos          []contenido.Archivo // los que acompañan al principal, si el reto es de varios archivos
	Archivo           string              // main.py o main.js (pestaña y explorador)
	Version           string              // lo que dice la barra de estado: «Python 3» o «JavaScript»
	Orden             string              // cómo se correría Archivo en una terminal de verdad
	Espacios          int                 // sangría habitual del lenguaje
	PasoAPaso         string              // qué enseña la tabla «Paso a paso»; "" si el lenguaje no la tiene
	NumeroReto        int                 // posición en el nivel, desde 1
	TotalRetos        int
	RetoEnPaso        int
	RetosPaso         int
	Completado        bool
	Siguiente         string              // URL del siguiente reto, "" si es el último publicado
	SiguienteTexto    string              // lo que dice su botón
	Abre              *nivelAbierto       // con los niveles en orden: el que se abre al completar este reto
	Lenguaje          *contenido.Lenguaje // el que escogió el alumno (nil si el curso no requiere lenguaje)
	Entorno           string              // URL de la página del entorno; "" si está apagado
	EntornoID         string              // identificador del entorno activo del reto
	LenguajeID        string              // identificador del lenguaje activo, o "" si es de herramienta única
	MotorDatos        string              // con qué base de datos se practica: «pg», «my»…; «» sin el catálogo
	PanelPropio       bool                // true si el entorno trae explorador y terminal propios dentro del iframe
	NombreTaller      string              // «Editor» o el título del entorno propio
	DetalleTaller     string              // con entorno propio, qué es: «HTTP · JSON», «SQL en memoria»…
	HechosNivel       int                 // retos de este nivel ya superados (franja de avance del teléfono)
	AvanceNivel       int                 // lo mismo, en por ciento
	XPReto            int                 // lo que suma superar un reto
	TituloMarco       string              // atributo title accesible del iframe
	EditorVacio       bool                // true si el reto se escribe desde cero (inicial vacío a propósito)
	EtiquetaReiniciar string              // «Código inicial», «Vaciar editor» o «Reiniciar»
	Guia              contenido.Guia      // lo que abre «Guía rápida»
	Explicacion       string              // explicación resuelta para el lenguaje activo
	Ejemplo           string              // ejemplo resuelto para el lenguaje activo
	Despues           string              // texto opcional tras el ejemplo resuelto
	Tarea             string              // tarea resuelta para el lenguaje activo
	Pista             string              // pista resuelta para el lenguaje activo
	Motor             *motorAula          // nil si el reto tiene un solo motor
	Carga             *motorReal          // el programa de verdad que se está abriendo; nil si su entorno enseña la carga
	Previa            string              // interruptor apagado de la ruta, si solo la ve quien administra
}

// pasoAula es un grupo de puntos: el nombre del paso (para lectores de pantalla) y un punto por reto.
type pasoAula struct {
	Numero int
	Nombre string
	Actual bool
	Retos  []nodoReto
}

// nodoReto es el punto de un reto.
type nodoReto struct {
	URL      string
	Etiqueta string
	Hecho    bool
	Actual   bool
	Numero   int
}

// aulaCurso comprueba el interruptor del aula, del curso y que exista. Si algo falla responde 404:
// con el interruptor apagado, el aula no existe para nadie.
func (s *Server) aulaCurso(w http.ResponseWriter, r *http.Request) *contenido.Curso {
	slug := r.PathValue("curso")
	c := s.curso(slug)
	if (!s.rutaAbierta(slug) && !s.previaDeRuta(r, slug)) || c == nil {
		if s.rutaPublicada(slug) {
			// El administrador la desactivó: su página dice que está en pausa y que el avance sigue ahí.
			w.Header().Set("Cache-Control", "private, no-store")
			http.Redirect(w, r, "/rutas/"+slug, http.StatusSeeOther)
			return nil
		}
		s.handleNotFound(w, r)
		return nil
	}
	return c
}

// aulaParaGuardar es aulaCurso para quien ya tiene un reto abierto: aunque el administrador acabe de
// desactivar su lenguaje o la ruta, puede cargarlo, terminarlo y guardarlo. Así nadie pierde su avance.
func (s *Server) aulaParaGuardar(w http.ResponseWriter, r *http.Request) *contenido.Curso {
	slug := r.PathValue("curso")
	if !s.rutaPublicada(slug) && !s.previaDeRuta(r, slug) {
		s.handleNotFound(w, r)
		return nil
	}
	return s.cursos[slug]
}

// previaDeRuta dice si quien pide la página es administrador y puede probar esa ruta con su interruptor apagado
// («previa_admin» en su indice.json). Es la forma de probarla en un teléfono antes de encenderla.
func (s *Server) previaDeRuta(r *http.Request, slug string) bool {
	c := s.cursos[slug]
	if c == nil || !c.Ficha.PreviaAdmin || !s.flags.On("aula") || s.rutaPublicada(slug) {
		return false
	}
	u, _ := s.usuario(r)
	return u != nil && u.EsAdmin()
}

// entornoAbierto dice si el entorno de un reto está disponible para quien lo pide.
func (s *Server) entornoAbierto(r *http.Request, c *contenido.Curso, reto *contenido.Reto) bool {
	_, ok := s.entornoURL(c.EntornoDe(reto))
	return ok || s.previaDeRuta(r, c.Slug)
}

// lenguajeDelCurso devuelve el lenguaje que el alumno escogió cuando el curso ofrece varios.
// Si aún no escogió, lo manda a la página del curso y devuelve ok=false.
// Si el curso no requiere elegir lenguaje, devuelve ok=true sin consultar la base de datos.
func (s *Server) lenguajeDelCurso(w http.ResponseWriter, r *http.Request, c *contenido.Curso, usuarioID string) (*contenido.Lenguaje, bool) {
	if !c.RequiereLenguaje() {
		if len(c.Lenguajes) == 1 {
			return &c.Lenguajes[0], true
		}
		return nil, true
	}
	id, err := s.lenguajeActivo(r.Context(), usuarioID, c)
	if err != nil {
		s.errorInterno(w, r, "leer lenguaje", err)
		return nil, false
	}
	l := c.BuscarLenguaje(id)
	if l == nil {
		w.Header().Set("Cache-Control", "private, no-store")
		http.Redirect(w, r, "/rutas/"+c.Slug+"#lenguaje", http.StatusSeeOther)
		return nil, false
	}
	return l, true
}

func urlReto(c *contenido.Curso, r *contenido.Reto) string {
	return "/aula/" + c.Slug + "/" + r.ID
}

// GET /aula/{curso}: lleva al primer reto que el alumno no ha completado.
func (s *Server) handleAulaCurso(w http.ResponseWriter, r *http.Request) {
	c := s.aulaCurso(w, r)
	if c == nil {
		return
	}
	u, _ := s.usuario(r)
	if u == nil {
		if p := s.enPrueba(r, c); p != nil {
			s.seguirPrueba(w, r, c, p)
			return
		}
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	l, ok := s.lenguajeDelCurso(w, r, c, u.ID)
	if !ok {
		return
	}
	if l != nil {
		c = c.Para(l.ID)
	}
	hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
	if err != nil {
		s.errorInterno(w, r, "completados", err)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	http.Redirect(w, r, urlReto(c, c.PrimeroPendiente(hechos)), http.StatusSeeOther)
}

// entornoSustituto devuelve el entorno de prueba que abre este reto en lugar del suyo, si lo hay y está encendido.
// Lo dice la ficha de la ruta («motor_real» en su indice.json); el simulador se queda para los demás retos.
// admin indica si quien abre el reto es administrador.
func (s *Server) entornoSustituto(entornoID, retoID string, admin bool) (string, string, bool) {
	p, ok := s.motores[entornoID]
	if !ok {
		return "", "", false
	}
	for _, pre := range p.Retos {
		if strings.HasPrefix(retoID, pre) {
			if u, encendido := s.entornoURL(p.Entorno); encendido {
				return p.Entorno, u, true
			}
			if admin && p.SoloAdmin {
				if u, existe := s.entornoURLSinInterruptor(p.Entorno); existe {
					return p.Entorno, u, true
				}
			}
			return "", "", false
		}
	}
	return "", "", false
}

// motorAula dice con qué motor se abre un reto que tiene dos: el simulador ligero o el programa de verdad.
type motorAula struct {
	Real      bool   // se abrió el real
	Previa    bool   // solo se ve por ser administrador: su interruptor está apagado
	Bandera   string // interruptor del real
	URLCambio string // la misma página con el otro motor
	Ficha     *motorReal
}

// Quien prefiere el simulador ligero (menos datos, menos memoria) lo elige una vez: vale para todos los retos de ese motor.
func galletaLigero(otro string) string { return "ligero-" + otro }

func (s *Server) prefiereLigero(r *http.Request, entornoID string) bool {
	p, ok := s.motores[entornoID]
	if !ok {
		return false
	}
	c, err := r.Cookie(galletaLigero(p.Entorno))
	return err == nil && c.Value == "1"
}

// cambiarMotor atiende «?motor=ligero» y «?motor=real»: lo recuerda en este navegador y vuelve al reto.
func (s *Server) cambiarMotor(w http.ResponseWriter, r *http.Request, entornoID string) bool {
	m := r.URL.Query().Get("motor")
	p, ok := s.motores[entornoID]
	if !ok || (m != "ligero" && m != "real") {
		return false
	}
	c := &http.Cookie{Name: galletaLigero(p.Entorno), Value: "1", Path: "/aula/", MaxAge: 365 * 24 * 3600, HttpOnly: true, Secure: s.production, SameSite: http.SameSiteLaxMode}
	if m == "real" {
		c.Value, c.MaxAge = "", -1
	}
	http.SetCookie(w, c)
	w.Header().Set("Cache-Control", "private, no-store")
	http.Redirect(w, r, r.URL.Path, http.StatusSeeOther)
	return true
}

// admin: quien abre el reto es administrador (ve los prototipos marcados «solo_admin» aunque estén apagados).
func (s *Server) construirVistaAula(c *contenido.Curso, reto *contenido.Reto, lenguaje *contenido.Lenguaje, hechos map[string]bool, admin, ligero bool) *vistaAula {
	langID, motorDatos := "", ""
	if c.Motores && lenguaje != nil {
		// Un motor no es un lenguaje: el reto, el borrador y la guía son los mismos.
		motorDatos, lenguaje = lenguaje.ID, nil
	}
	if lenguaje != nil {
		langID = lenguaje.ID
	}
	entornoID := c.EntornoDe(reto)
	entornoURL, _ := s.entornoURL(entornoID)
	previa := ""
	if f := s.entornos[entornoID]; admin && c.Ficha.PreviaAdmin && !s.flags.On(f.Interruptor) {
		previa = f.Interruptor
		entornoURL, _ = s.entornoURLSinInterruptor(entornoID)
	}
	ficha, tieneFicha := s.entornos[entornoID]
	// Prototipo: con su interruptor encendido, el mismo reto se abre en otro entorno (la terminal Linux
	// real o la consola SQL con PostgreSQL real, en el navegador). Los retos, la guía y lo guardado por
	// el alumno no cambian.
	var motor *motorAula
	if otro, u, ok := s.entornoSustituto(entornoID, reto.ID, admin); ok && motorDatos != "my" { // el real es PostgreSQL
		real := s.entornos[otro]
		motor = &motorAula{Real: !ligero, Previa: !s.flags.On(real.Interruptor), Bandera: real.Interruptor, URLCambio: urlReto(c, reto) + "?motor=ligero", Ficha: real.MotorReal}
		if ligero {
			motor.URLCambio = urlReto(c, reto) + "?motor=real"
		} else {
			entornoURL, ficha, tieneFicha = u, real, true
		}
	}
	panelPropio := tieneFicha && ficha.PanelPropio

	v := &vistaAula{
		Curso:             c,
		Nivel:             reto.Nivel,
		Reto:              reto,
		NumeroReto:        reto.Indice + 1,
		TotalRetos:        len(reto.Nivel.Retos),
		Completado:        hechos[reto.ID],
		Lenguaje:          lenguaje,
		Entorno:           entornoURL,
		EntornoID:         entornoID,
		LenguajeID:        langID,
		MotorDatos:        motorDatos,
		PanelPropio:       panelPropio,
		NombreTaller:      "Editor",
		TituloMarco:       "Editor de código",
		EtiquetaReiniciar: "Código inicial",
		Explicacion:       reto.Explicacion.Texto(langID),
		Ejemplo:           reto.Ejemplo.Texto(langID),
		Despues:           reto.Despues.Texto(langID),
		Tarea:             reto.Tarea.Texto(langID),
		Pista:             reto.Pista.Texto(langID),
		Motor:             motor,
		Previa:            previa,
	}
	if m := ficha.MotorReal; m != nil && (motor != nil && motor.Real || m.EnAula) {
		v.Carga = m
	}
	if panelPropio {
		v.NombreTaller = ficha.Titulo
		if v.NombreTaller == "" {
			v.NombreTaller = c.Nombre
		}
		v.TituloMarco = v.NombreTaller
		v.EtiquetaReiniciar = "Reiniciar"
		v.Version = "Simulador"
		v.DetalleTaller = ficha.Version
		if ficha.MotorReal != nil {
			v.Version = "En tu navegador"
		}
	}
	if !panelPropio && reto.Inicial.Vacio(langID) {
		v.EditorVacio = true
		v.EtiquetaReiniciar = "Vaciar editor"
	}
	v.Guia = s.guias[entornoID]
	if g, ok := s.guias[langID]; ok {
		v.Guia = g
	}
	v.RetoEnPaso, v.RetosPaso = reto.NumeroEnPaso()
	if sig := c.Siguiente(reto); sig != nil {
		v.Siguiente, v.SiguienteTexto = urlReto(c, sig), "Siguiente reto"
	}
	if l := fichaLenguaje(langID); l != nil {
		v.Archivo, v.Version, v.Orden, v.Espacios, v.PasoAPaso = l.Archivo, l.Version, l.Orden, l.Espacios, l.Pasos
		v.Archivos = reto.Archivos[langID]
	} else if l := fichaLenguaje("py"); l != nil && tieneFicha && slices.Contains(ficha.Lenguajes, "py") && c.Entorno != entornoID && reto.Inicial[""] != "" {
		// Retos de otra ruta que se programan (SEG-20, SEO-10): son de Python y no se escoge lenguaje.
		v.Archivo, v.Version, v.Orden, v.Espacios = l.Archivo, l.Version, l.Orden, l.Espacios
	} else {
		if strings.TrimSpace(reto.Inicial[""]) == "" && len(reto.Inicial) > 0 {
			claves := make([]string, 0, len(reto.Inicial))
			for k := range reto.Inicial {
				if k != "" {
					claves = append(claves, k)
				}
			}
			if slices.Contains(claves, "index.html") {
				v.Archivo = "index.html"
			} else if slices.Contains(claves, "Dockerfile") {
				v.Archivo = "Dockerfile"
			} else if len(claves) > 0 {
				slices.Sort(claves)
				v.Archivo = claves[0]
			}
		}
		if v.Archivo == "" {
			v.Archivo = c.Nombre
		}
		if v.Archivo == "" {
			v.Archivo = entornoID
		}
		if v.Version == "" {
			v.Version = c.Nombre
			if tieneFicha && v.Version == "" {
				v.Version = ficha.Titulo
			}
		}
	}
	for i, nombre := range reto.Nivel.Pasos {
		v.Pasos = append(v.Pasos, pasoAula{Numero: i + 1, Nombre: nombre, Actual: reto.Paso == i+1})
	}
	for i, o := range reto.Nivel.Retos {
		estado := "pendiente"
		if hechos[o.ID] {
			v.HechosNivel++
			estado = "completado"
		}
		if o.Paso < 1 || o.Paso > len(v.Pasos) {
			continue
		}
		p := &v.Pasos[o.Paso-1]
		p.Retos = append(p.Retos, nodoReto{
			URL:      urlReto(c, o),
			Etiqueta: fmt.Sprintf("Reto %d: %s (%s)", i+1, o.Titulo, estado),
			Hecho:    hechos[o.ID],
			Actual:   o == reto,
			Numero:   i + 1,
		})
	}
	v.XPReto = progreso.XPPorReto
	v.AvanceNivel = v.HechosNivel * 100 / v.TotalRetos
	return v
}

// GET /aula/{curso}/{reto}: la pantalla del reto.
func (s *Server) handleAulaReto(w http.ResponseWriter, r *http.Request) {
	c := s.aulaCurso(w, r)
	if c == nil {
		return
	}
	reto := c.BuscarReto(r.PathValue("reto"))
	if reto == nil {
		if s.cursos[c.Slug].BuscarReto(r.PathValue("reto")) != nil {
			// Es de un lenguaje desactivado: la página de la ruta lo explica y ofrece los demás.
			w.Header().Set("Cache-Control", "private, no-store")
			http.Redirect(w, r, "/rutas/"+c.Slug, http.StatusSeeOther)
			return
		}
		s.handleNotFound(w, r)
		return
	}
	u, _ := s.usuario(r)
	if u == nil {
		if p := s.enPrueba(r, c); p != nil {
			s.retoPrueba(w, r, c, reto, p)
			return
		}
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	var lenguaje *contenido.Lenguaje
	if c.Motores {
		// Un enlace a un reto de otro motor se abre con ese motor, sin cambiar el que escogió.
		suyo, err := s.lenguajeActivo(r.Context(), u.ID, c)
		if err != nil {
			s.errorInterno(w, r, "leer motor", err)
			return
		}
		lenguaje = c.BuscarLenguaje(c.MotorDe(reto, suyo))
	} else {
		var ok bool
		if lenguaje, ok = s.lenguajeDelCurso(w, r, c, u.ID); !ok {
			return
		}
	}
	if lenguaje != nil {
		// El reto puede ser de otro lenguaje con niveles propios: se le lleva a los suyos.
		if c = c.Para(lenguaje.ID); c.Reto(reto.ID) == nil {
			w.Header().Set("Cache-Control", "private, no-store")
			http.Redirect(w, r, "/rutas/"+c.Slug, http.StatusSeeOther)
			return
		}
	}
	if s.cambiarMotor(w, r, c.EntornoDe(reto)) {
		return
	}
	enOrden, prefijo := s.candadoPuesto(c.Slug) && !u.EsAdmin(), reto.Nivel.ID+"."
	if enOrden {
		prefijo = "" // hace falta el avance de toda la ruta
	}
	hechos, err := s.progreso.Completados(r.Context(), u.ID, prefijo)
	if err != nil {
		s.errorInterno(w, r, "completados", err)
		return
	}
	if enOrden && s.nivelCerrado(w, u, c, reto, hechos) {
		return
	}
	res, err := s.progreso.Resumen(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, r, "resumen", err)
		return
	}

	v := s.construirVistaAula(c, reto, lenguaje, hechos, u.EsAdmin(), s.prefiereLigero(r, c.EntornoDe(reto)))
	if enOrden {
		v.seguirEnOrden(c, hechos)
	}

	w.Header().Set("Cache-Control", "private, no-store")
	d := datosAula(c, reto, v)
	d.Usuario, d.Resumen = u, res
	s.render(w, http.StatusOK, "aula", d)
}

func datosAula(c *contenido.Curso, reto *contenido.Reto, v *vistaAula) pageData {
	return pageData{
		Title:       reto.Titulo + " · Nivel " + fmt.Sprint(reto.Nivel.Numero) + " | NEXUS LABS",
		Description: "Reto de " + c.Nombre + ": " + reto.Titulo + ".",
		Aula:        v,
	}
}

// datosReto es lo que el aula le pasa al entorno: el código inicial y cómo comprobarlo.
// Nunca incluye la solución (no está en el servidor).
type datosReto struct {
	ID        string                         `json:"id"`
	Entorno   string                         `json:"entorno"`
	Inicial   map[string]string              `json:"inicial"`
	Archivos  map[string][]contenido.Archivo `json:"archivos,omitempty"`
	Escenario json.RawMessage                `json:"escenario,omitempty"`
	Comprobar json.RawMessage                `json:"comprobar"`
	Exito     string                         `json:"exito"`
}

// escenarioParaAlumno omite comandos_reales mientras el alumno no haya completado el reto,
// para no entregar comandos de solución antes de tiempo en la pestaña Red /datos.
func escenarioParaAlumno(raw json.RawMessage, completado bool) json.RawMessage {
	if len(raw) == 0 || completado {
		return raw
	}
	var m map[string]json.RawMessage
	if err := json.Unmarshal(raw, &m); err != nil {
		return nil
	}
	if _, tiene := m["comandos_reales"]; !tiene {
		return raw
	}
	delete(m, "comandos_reales")
	if len(m) == 0 {
		return nil
	}
	filtrado, err := json.Marshal(m)
	if err != nil {
		return nil
	}
	return filtrado
}

func comandosRealesDe(raw json.RawMessage) []string {
	if len(raw) == 0 {
		return nil
	}
	var parsed struct {
		ComandosReales []string `json:"comandos_reales"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil || len(parsed.ComandosReales) == 0 {
		return nil
	}
	return parsed.ComandosReales
}

// GET /aula/{curso}/{reto}/datos
func (s *Server) handleAulaDatos(w http.ResponseWriter, r *http.Request) {
	c := s.aulaParaGuardar(w, r)
	if c == nil {
		return
	}
	reto := c.BuscarReto(r.PathValue("reto"))
	u, _ := s.usuario(r)
	var p *prueba
	if u == nil && reto != nil {
		p = s.pruebaDelReto(r, c, reto)
	}
	if u == nil && p == nil {
		http.Error(w, "Tu sesión terminó. Vuelve a entrar para cargar el reto.", http.StatusUnauthorized)
		return
	}
	if reto == nil {
		http.Error(w, "No encontrado.", http.StatusNotFound)
		return
	}
	if !s.entornoAbierto(r, c, reto) {
		http.Error(w, "Este entorno está en mantenimiento.", http.StatusServiceUnavailable)
		return
	}
	var hechos map[string]bool
	if p != nil {
		hechos = p.Hechos
	} else {
		var err error
		if hechos, err = s.progreso.Completados(r.Context(), u.ID, reto.ID); err != nil {
			s.errorInterno(w, r, "progreso", err)
			return
		}
	}
	w.Header().Set("Cache-Control", "private, no-store")
	escribirJSON(w, http.StatusOK, datosReto{
		ID:        reto.ID,
		Entorno:   c.EntornoDe(reto),
		Inicial:   reto.Inicial,
		Archivos:  reto.Archivos,
		Escenario: escenarioParaAlumno(reto.Escenario, hechos[reto.ID]),
		Comprobar: reto.Comprobar,
		Exito:     reto.Exito,
	})
}

type respuestaCompletado struct {
	Nuevo          bool     `json:"nuevo"`
	XP             int      `json:"xp"`
	Racha          int      `json:"racha"`
	Suma           int      `json:"suma"`
	ComandosReales []string `json:"comandos_reales,omitempty"`
}

// POST /aula/{curso}/{reto}/completado: el entorno aprobó el reto en el navegador del alumno.
// Repetirlo no suma XP otra vez. La protección contra otras webs (CSRF) la pone Handler().
func (s *Server) handleAulaCompletado(w http.ResponseWriter, r *http.Request) {
	c := s.aulaParaGuardar(w, r)
	if c == nil {
		return
	}
	reto := c.BuscarReto(r.PathValue("reto"))
	u, _ := s.usuario(r)
	var p *prueba
	if u == nil && reto != nil {
		p = s.pruebaDelReto(r, c, reto)
	}
	if u == nil && p == nil {
		http.Error(w, "Tu sesión terminó. Vuelve a entrar para guardar tu progreso.", http.StatusUnauthorized)
		return
	}
	if reto == nil {
		http.Error(w, "No encontrado.", http.StatusNotFound)
		return
	}
	if !s.entornoAbierto(r, c, reto) {
		http.Error(w, "Este entorno está en mantenimiento.", http.StatusServiceUnavailable)
		return
	}
	if p != nil {
		s.completarPrueba(w, c, reto, p)
		return
	}
	nuevo, err := s.progreso.Completar(r.Context(), u.ID, reto.ID)
	if err != nil {
		s.errorInterno(w, r, "completar", err)
		return
	}
	res, err := s.progreso.Resumen(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, r, "resumen", err)
		return
	}
	suma := 0
	if nuevo {
		suma = progreso.XPPorReto
	}
	w.Header().Set("Cache-Control", "no-store")
	escribirJSON(w, http.StatusOK, respuestaCompletado{
		Nuevo:          nuevo,
		XP:             res.XP,
		Racha:          res.Racha,
		Suma:           suma,
		ComandosReales: comandosRealesDe(reto.Escenario),
	})
}

func escribirJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
