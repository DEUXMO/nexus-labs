package web

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"path"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// Traer el avance de la versión anterior (Etapa 25, interruptor «migracion-v1»). El alumno sube el archivo que le da
// el botón «Respaldo» de esa versión, ve qué se va a sumar y confirma. Solo añade: lo que ya hizo aquí no se toca.

const (
	limiteRespaldo   = 512 << 10
	cookieSinAviso   = "aviso_progreso"
	trasladosEnPanel = 5
)

var errRespaldo = errors.New("no es un respaldo de la versión anterior")

// Los niveles que existían en la versión anterior. Los identificadores son los mismos.
var nivelAnterior = regexp.MustCompile(`^(LOG-([1-9]|1[0-8])|DOCK-[1-8])$`)

// respaldo es lo que interesa del archivo. La versión anterior guarda «progress» con cada nivel: en Programación solo
// si está aprobado entero; en Docker, también cada reto. «completados» es la lista de retos que usa esta página para
// llevar lo revisado de la vista previa a la confirmación.
type respaldo struct {
	Progress    map[string]json.RawMessage `json:"progress"`
	Completados []string                   `json:"completados"`
	Lenguaje    string                     `json:"chosenLogicLang"`
}

// leerRespaldo devuelve los retos superados que dice el archivo y que existen aquí, y el lenguaje con el que se hicieron.
func leerRespaldo(datos []byte, cursos ...*contenido.Curso) (retos []string, lenguaje string, err error) {
	var r respaldo
	datos = bytes.TrimPrefix(bytes.TrimSpace(datos), []byte("\xef\xbb\xbf"))
	if json.Unmarshal(datos, &r) != nil || (r.Progress == nil && r.Completados == nil) {
		return nil, "", errRespaldo
	}
	dichos := map[string]bool{}
	for _, id := range r.Completados {
		dichos[id] = true
	}
	for nivel, crudo := range r.Progress {
		var p struct {
			Aprobado bool `json:"approved"`
		}
		var d struct {
			Resueltos map[string]bool `json:"dockerSolved"`
		}
		// Cada parte se lee aparte: si una viene rara, no se pierde la otra ni el resto del archivo.
		if json.Unmarshal(crudo, &p) == nil && p.Aprobado {
			dichos[nivel] = true
		}
		if json.Unmarshal(crudo, &d) == nil {
			for id, si := range d.Resueltos {
				dichos[id] = dichos[id] || si
			}
		}
	}
	for _, c := range cursos {
		for _, n := range c.Niveles {
			if !nivelAnterior.MatchString(n.ID) {
				continue
			}
			for _, reto := range n.Retos {
				if dichos[n.ID] || dichos[reto.ID] {
					retos = append(retos, reto.ID)
				}
			}
		}
	}
	if r.Lenguaje == "py" || r.Lenguaje == "js" {
		lenguaje = r.Lenguaje
	}
	return retos, lenguaje, nil
}

// vistaTraslado es la página /cuenta/traer-progreso, en uno de sus pasos.
type vistaTraslado struct {
	Error string
	Texto string // lo pegado, para corregirlo

	Previa *previaTraslado
	Listo  *progreso.Traslado
}

// previaTraslado es lo que se sumaría.
type previaTraslado struct {
	Archivo string
	Rutas   []rutaTraslado
	Nuevos  int
	Hechos  int
	XP      int
	Datos   string // los retos nuevos, para confirmarlos sin volver a subir el archivo
}

type rutaTraslado struct {
	Slug   string
	Nombre string
	Rango  string
	Nuevos int
	Hechos int
}

func (s *Server) cursosAnteriores() []*contenido.Curso {
	return []*contenido.Curso{s.cursos["programacion"], s.cursos["docker"]}
}

func (s *Server) prepararTraslado(archivo string, retos []string, lenguaje string, hechos map[string]bool) *previaTraslado {
	p := &previaTraslado{Archivo: archivo, Rutas: []rutaTraslado{
		{Slug: "programacion", Nombre: s.tituloPista("programacion", "", ""), Rango: "LOG-1 a LOG-18"},
		{Slug: "docker", Nombre: s.tituloPista("docker", "", ""), Rango: "DOCK-1 a DOCK-8"},
	}}
	var nuevos []string
	for _, id := range retos {
		r := &p.Rutas[0]
		if strings.HasPrefix(id, "DOCK-") {
			r = &p.Rutas[1]
		}
		if hechos[id] {
			r.Hechos++
			p.Hechos++
			continue
		}
		r.Nuevos++
		p.Nuevos++
		nuevos = append(nuevos, id)
	}
	p.XP = p.Nuevos * progreso.XPPorReto
	datos, _ := json.Marshal(respaldo{Completados: nuevos, Lenguaje: lenguaje})
	p.Datos = string(datos)
	return p
}

// pedirTraslado comprueba el interruptor y la sesión; sin ellos responde y devuelve nil.
func (s *Server) pedirTraslado(w http.ResponseWriter, r *http.Request) *cuentas.Usuario {
	if !s.flags.On("migracion-v1") {
		s.handleNotFound(w, r)
		return nil
	}
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
	}
	return u
}

func (s *Server) mostrarTraslado(w http.ResponseWriter, estado int, u *cuentas.Usuario, v *vistaTraslado) {
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, estado, "traslado", pageData{Title: "Traer mi progreso anterior | NEXUS LABS", Description: "Suma los retos que hiciste en la versión anterior.", Usuario: u, Traslado: v})
}

// GET /cuenta/traer-progreso
func (s *Server) handleTraslado(w http.ResponseWriter, r *http.Request) {
	u := s.pedirTraslado(w, r)
	if u == nil {
		return
	}
	v := &vistaTraslado{}
	if r.URL.Query().Get("listo") == "1" {
		t, err := s.progreso.UltimoTraslado(r.Context(), u.ID)
		if err != nil {
			s.errorInterno(w, r, "traslado", err)
			return
		}
		if t.Retos() > 0 {
			v.Listo = &t
		}
	}
	s.mostrarTraslado(w, http.StatusOK, u, v)
}

// POST /cuenta/traer-progreso: enseña qué se sumaría o, con confirmar=si, lo suma.
func (s *Server) handleTrasladar(w http.ResponseWriter, r *http.Request) {
	u := s.pedirTraslado(w, r)
	if u == nil {
		return
	}
	// El texto pegado viaja con sus propias marcas: se deja sitio de más y el límite se mira después.
	r.Body = http.MaxBytesReader(w, r.Body, 2*limiteRespaldo)
	falla := func(estado int, texto, mensaje string) {
		s.mostrarTraslado(w, estado, u, &vistaTraslado{Error: mensaje, Texto: texto})
	}
	const grande = "Ese archivo pasa de 512 KB. El respaldo de la versión anterior pesa mucho menos: revisa que sea el correcto."
	if err := r.ParseMultipartForm(2 * limiteRespaldo); err != nil {
		var demasiado *http.MaxBytesError
		if errors.As(err, &demasiado) {
			falla(http.StatusRequestEntityTooLarge, "", grande)
		} else {
			falla(http.StatusBadRequest, "", "No llegó el archivo completo. Inténtalo otra vez.")
		}
		return
	}
	texto, archivo := strings.TrimSpace(r.PostFormValue("texto")), "el contenido pegado"
	datos := []byte(texto)
	if f, h, err := r.FormFile("archivo"); err == nil {
		defer f.Close()
		if h.Size > 0 {
			if datos, err = io.ReadAll(f); err != nil {
				s.errorInterno(w, r, "leer respaldo", err)
				return
			}
			archivo = path.Base(h.Filename)
		}
	}
	switch {
	case len(datos) == 0:
		falla(http.StatusUnprocessableEntity, "", "Elige el archivo o pega su contenido.")
		return
	case len(datos) > limiteRespaldo:
		falla(http.StatusRequestEntityTooLarge, "", grande)
		return
	}
	retos, lenguaje, err := leerRespaldo(datos, s.cursosAnteriores()...)
	if err != nil || !utf8.Valid(datos) {
		falla(http.StatusUnprocessableEntity, texto, "No pudimos leer este respaldo. Tiene que ser el archivo que descarga el botón «Respaldo» de la versión anterior, completo: empieza con { y termina con }.")
		return
	}
	if len(retos) == 0 {
		falla(http.StatusUnprocessableEntity, texto, "El archivo se lee bien, pero no tiene niveles aprobados de Programación ni retos resueltos de Docker, así que no hay nada que traer.")
		return
	}
	if r.PostFormValue("confirmar") != "si" {
		hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
		if err != nil {
			s.errorInterno(w, r, "completados", err)
			return
		}
		s.mostrarTraslado(w, http.StatusOK, u, &vistaTraslado{Previa: s.prepararTraslado(archivo, retos, lenguaje, hechos)})
		return
	}
	if err := s.trasladar(r, u, retos, lenguaje); err != nil {
		s.errorInterno(w, r, "trasladar", err)
		return
	}
	http.Redirect(w, r, "/cuenta/traer-progreso?listo=1", http.StatusSeeOther)
}

func (s *Server) trasladar(r *http.Request, u *cuentas.Usuario, retos []string, lenguaje string) error {
	ctx := r.Context()
	if _, err := s.progreso.Trasladar(ctx, u.ID, retos); err != nil {
		return err
	}
	// Quien aún no había escogido lenguaje aquí sigue con el que usaba allí.
	if lenguaje == "" || !slices.ContainsFunc(retos, func(id string) bool { return strings.HasPrefix(id, "LOG-") }) {
		return nil
	}
	c := s.curso("programacion")
	actual, err := s.progreso.Lenguaje(ctx, u.ID, "programacion")
	if err != nil || actual != "" || c == nil || c.BuscarLenguaje(lenguaje) == nil {
		return err
	}
	variante, err := s.progreso.Lenguaje(ctx, u.ID, c.Slug+claveVariante)
	if err != nil || variante != "" {
		return err
	}
	return s.guardarLenguaje(ctx, u.ID, c, lenguaje)
}

// avisoTraslado dice si el inicio ofrece traer el avance: hasta que el alumno lo trae o lo oculta.
func (s *Server) avisoTraslado(r *http.Request, usuarioID string) bool {
	if !s.flags.On("migracion-v1") {
		return false
	}
	if c, err := r.Cookie(cookieSinAviso); err == nil && c.Value == "oculto" {
		return false
	}
	t, err := s.progreso.UltimoTraslado(r.Context(), usuarioID)
	if err != nil {
		s.log.Error("aviso de traslado", "err", err) // es solo una sugerencia: el inicio sale igual
		return false
	}
	return t.Retos() == 0
}

// POST /inicio/ocultar-aviso
func (s *Server) handleOcultarAviso(w http.ResponseWriter, r *http.Request) {
	if s.pedirTraslado(w, r) == nil {
		return
	}
	http.SetCookie(w, &http.Cookie{Name: cookieSinAviso, Value: "oculto", Path: "/inicio", MaxAge: int((365 * 24 * time.Hour).Seconds()), HttpOnly: true, Secure: s.production, SameSite: http.SameSiteLaxMode})
	http.Redirect(w, r, "/inicio", http.StatusSeeOther)
}

// adminTraslados es el bloque del panel. Las cuentas salen por sus iniciales.
type adminTraslados struct {
	Encendido bool
	Cuentas   int
	Retos     int
	Recientes []adminTraslado
}

type adminTraslado struct {
	Nombre string // la página solo enseña las iniciales
	Fecha  string
	progreso.Traslado
}

// trasladosAdmin devuelve nil si está apagado y nadie trajo nada.
func (s *Server) trasladosAdmin(r *http.Request) *adminTraslados {
	t, err := s.progreso.Traslados(r.Context(), trasladosEnPanel)
	if err != nil {
		s.log.Error("traslados", "err", err) // el resto del panel sirve igual
		return nil
	}
	v := &adminTraslados{Encendido: s.flags.On("migracion-v1"), Cuentas: t.Cuentas, Retos: t.Retos}
	if !v.Encendido && v.Cuentas == 0 {
		return nil
	}
	for _, x := range t.Recientes {
		u, err := s.cuentas.UsuarioPorID(r.Context(), x.UsuarioID)
		if err != nil {
			continue // la cuenta se acaba de borrar
		}
		v.Recientes = append(v.Recientes, adminTraslado{Nombre: u.Nombre, Fecha: fechaCorta(x.Cuando), Traslado: x})
	}
	return v
}
