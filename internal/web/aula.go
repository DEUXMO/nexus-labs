package web

import (
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// vistaAula es lo que la plantilla aula.html necesita para pintar un reto.
type vistaAula struct {
	Curso      *contenido.Curso
	Nivel      *contenido.Nivel
	Reto       *contenido.Reto
	Pasos      []pasoAula // los pasos del nivel con sus retos (franja de arriba del editor)
	Tipo       string     // «Base», «Trampa» o «Caso real», como en la app anterior
	Archivo    string     // main.py o main.js (pestaña y explorador)
	Version    string     // lo que dice la barra de estado: «Python 3» o «JavaScript»
	NumeroReto int        // posición en el nivel, desde 1
	TotalRetos int
	RetoEnPaso int
	RetosPaso  int
	Completado bool
	Siguiente  string              // URL del siguiente reto, "" si es el último publicado
	Lenguaje   *contenido.Lenguaje // el que escogió el alumno: el aula solo muestra ese
	Entorno    string              // URL de la página del entorno; "" si está apagado
}

// pasoAula es un paso del nivel en la franja de pasos: su nombre y una rayita por reto.
type pasoAula struct {
	Numero int
	Nombre string
	Actual bool
	Retos  []nodoReto
}

// nombresTipo: cómo se llama cada tipo de reto en pantalla (los nombres de la app anterior).
var nombresTipo = map[string]string{"base": "Base", "trampa": "Trampa", "caso": "Caso real"}

// nodoReto es un reto en la franja de pasos.
type nodoReto struct {
	URL      string
	Etiqueta string
	Hecho    bool
	Actual   bool
	Numero   int
}

// aulaCurso comprueba el interruptor y que el curso exista. Si algo falla responde 404:
// con el interruptor apagado, el aula no existe para nadie.
func (s *Server) aulaCurso(w http.ResponseWriter, r *http.Request) *contenido.Curso {
	c := s.cursos[r.PathValue("curso")]
	if !s.flags.On("aula") || c == nil || c.Primero() == nil {
		s.handleNotFound(w, r)
		return nil
	}
	return c
}

// lenguajeOElegir devuelve el lenguaje que el alumno escogió en el curso. Si aún no escogió, lo
// manda a la página del curso para que escoja, y devuelve nil.
func (s *Server) lenguajeOElegir(w http.ResponseWriter, r *http.Request, c *contenido.Curso, usuarioID string) *contenido.Lenguaje {
	id, err := s.progreso.Lenguaje(r.Context(), usuarioID, c.Slug)
	if err != nil {
		s.errorInterno(w, "leer lenguaje", err)
		return nil
	}
	l := buscarLenguaje(id)
	if l == nil {
		w.Header().Set("Cache-Control", "private, no-store")
		http.Redirect(w, r, "/rutas/"+c.Slug+"#lenguaje", http.StatusSeeOther)
	}
	return l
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
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	if s.lenguajeOElegir(w, r, c, u.ID) == nil {
		return
	}
	hechos, err := s.progreso.Completados(r.Context(), u.ID, "")
	if err != nil {
		s.errorInterno(w, "completados", err)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	http.Redirect(w, r, urlReto(c, c.PrimeroPendiente(hechos)), http.StatusSeeOther)
}

// GET /aula/{curso}/{reto}: la pantalla del reto.
func (s *Server) handleAulaReto(w http.ResponseWriter, r *http.Request) {
	c := s.aulaCurso(w, r)
	if c == nil {
		return
	}
	reto := c.Reto(r.PathValue("reto"))
	if reto == nil {
		s.handleNotFound(w, r)
		return
	}
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	lenguaje := s.lenguajeOElegir(w, r, c, u.ID)
	if lenguaje == nil {
		return
	}
	hechos, err := s.progreso.Completados(r.Context(), u.ID, reto.Nivel.ID+".")
	if err != nil {
		s.errorInterno(w, "completados", err)
		return
	}
	res, err := s.progreso.Resumen(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, "resumen", err)
		return
	}

	v := &vistaAula{
		Curso: c, Nivel: reto.Nivel, Reto: reto,
		NumeroReto: reto.Indice + 1, TotalRetos: len(reto.Nivel.Retos),
		Completado: hechos[reto.ID],
		Lenguaje:   lenguaje,
	}
	v.RetoEnPaso, v.RetosPaso = reto.NumeroEnPaso()
	if sig := c.Siguiente(reto); sig != nil {
		v.Siguiente = urlReto(c, sig)
	}
	if s.flags.On("entorno-programacion") {
		v.Entorno = "/static/entornos/programacion/entorno.html?v=" + s.assetVer
	}
	v.Tipo = nombresTipo[reto.Tipo]
	v.Archivo, v.Version = "main.py", "Python 3"
	if lenguaje.ID == "js" {
		v.Archivo, v.Version = "main.js", "JavaScript"
	}
	for i, nombre := range reto.Nivel.Pasos {
		v.Pasos = append(v.Pasos, pasoAula{Numero: i + 1, Nombre: nombre, Actual: reto.Paso == i+1})
	}
	for i, o := range reto.Nivel.Retos {
		estado := "pendiente"
		if hechos[o.ID] {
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

	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "aula", pageData{
		Title:       reto.Titulo + " · Nivel " + fmt.Sprint(reto.Nivel.Numero) + " | NEXUS LABS",
		Description: "Reto de " + c.Nombre + ": " + reto.Titulo + ".",
		Usuario:     u,
		Resumen:     res,
		Aula:        v,
	})
}

// datosReto es lo que el aula le pasa al entorno: el código inicial y cómo comprobarlo.
// Nunca incluye la solución (no está en el servidor).
type datosReto struct {
	ID        string            `json:"id"`
	Inicial   map[string]string `json:"inicial"`
	Comprobar json.RawMessage   `json:"comprobar"`
	Exito     string            `json:"exito"`
}

// GET /aula/{curso}/{reto}/datos
func (s *Server) handleAulaDatos(w http.ResponseWriter, r *http.Request) {
	c := s.aulaCurso(w, r)
	if c == nil {
		return
	}
	reto := c.Reto(r.PathValue("reto"))
	u, _ := s.usuario(r)
	if reto == nil || u == nil {
		http.Error(w, "No encontrado.", http.StatusNotFound)
		return
	}
	w.Header().Set("Cache-Control", "private, no-cache")
	escribirJSON(w, http.StatusOK, datosReto{ID: reto.ID, Inicial: reto.Inicial, Comprobar: reto.Comprobar, Exito: reto.Exito})
}

type respuestaCompletado struct {
	Nuevo bool `json:"nuevo"`
	XP    int  `json:"xp"`
	Racha int  `json:"racha"`
	Suma  int  `json:"suma"`
}

// POST /aula/{curso}/{reto}/completado: el entorno aprobó el reto en el navegador del alumno.
// Repetirlo no suma XP otra vez. La protección contra otras webs (CSRF) la pone Handler().
func (s *Server) handleAulaCompletado(w http.ResponseWriter, r *http.Request) {
	c := s.aulaCurso(w, r)
	if c == nil {
		return
	}
	reto := c.Reto(r.PathValue("reto"))
	u, _ := s.usuario(r)
	if u == nil {
		http.Error(w, "Tu sesión terminó. Vuelve a entrar para guardar tu progreso.", http.StatusUnauthorized)
		return
	}
	if reto == nil {
		http.Error(w, "No encontrado.", http.StatusNotFound)
		return
	}
	nuevo, err := s.progreso.Completar(r.Context(), u.ID, reto.ID)
	if err != nil {
		s.errorInterno(w, "completar", err)
		return
	}
	res, err := s.progreso.Resumen(r.Context(), u.ID)
	if err != nil {
		s.errorInterno(w, "resumen", err)
		return
	}
	suma := 0
	if nuevo {
		suma = progreso.XPPorReto
	}
	w.Header().Set("Cache-Control", "no-store")
	escribirJSON(w, http.StatusOK, respuestaCompletado{Nuevo: nuevo, XP: res.XP, Racha: res.Racha, Suma: suma})
}

func escribirJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
