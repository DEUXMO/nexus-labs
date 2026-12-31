package web

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/constancias"
	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
)

// Constancias de ruta (Etapa 28, interruptor «constancias»). Al completar todos los niveles de una ruta, el alumno
// tiene una constancia para imprimir. Se emite la primera vez que la mira, así también la tiene quien terminó antes
// de que existieran. Quien aprende con un lenguaje de niveles propios tiene una por cada uno que termina.

const (
	pistaBase = "base" // los niveles de la ruta; en Programación, los que comparten Python y JavaScript
	pistaSQL  = "sql"  // los que comparten los motores SQL cuando Bases de datos se elige por motor
)

// siglasFolio identifica la ruta dentro del folio.
var siglasFolio = map[string]string{
	"programacion": "PROG", "web": "WEB", "seo": "SEO", "datos": "DATOS",
	"git": "GIT", "linux": "LINUX", "docker": "DOCK", "seguridad": "SEG",
}

// pistaRuta es lo que hay que completar para una constancia, con el avance del alumno.
type pistaRuta struct {
	Slug     string
	ID       string
	Lenguaje string
	Titulo   string // «01 · Programación (Python)»
	Niveles  []nivelRuta
	Hechos   int
	Retos    int
	empezada bool
}

func (p pistaRuta) Completa() bool  { return len(p.Niveles) > 0 && p.Hechos == len(p.Niveles) }
func (p pistaRuta) Faltan() int     { return len(p.Niveles) - p.Hechos }
func (p pistaRuta) Porcentaje() int { return p.Hechos * 100 / max(1, len(p.Niveles)) }
func (p pistaRuta) URL() string     { return urlConstancia(p.Slug, p.ID) }

// Sigue es el primer nivel sin completar.
func (p pistaRuta) Sigue() int {
	for _, n := range p.Niveles {
		if n.Estado != "hecho" {
			return n.Numero
		}
	}
	return 0
}

func urlConstancia(slug, pista string) string { return "/constancias/" + slug + "?de=" + pista }

// pistaDe dice a qué constancia cuentan los niveles que hace un alumno con ese lenguaje («» si la ruta no tiene).
func (s *Server) pistaDe(slug, lenguaje string) string {
	switch c := s.cursos[slug]; {
	case c.Variante(lenguaje) != nil:
		return lenguaje
	case c != nil && c.Motores:
		return pistaSQL
	}
	return pistaBase
}

// tituloPista nombra una ruta con lo que se practicó en ella.
func (s *Server) tituloPista(slug, pista, lenguaje string) string {
	con := ""
	if pista == pistaSQL {
		con = " (SQL)"
	} else if f := fichaLenguaje(lenguaje); f != nil {
		con = " (" + f.Nombre + ")"
	}
	for i, r := range s.lista {
		if r.Slug == slug {
			return fmt.Sprintf("%02d · %s%s", i+1, r.Name, con)
		}
	}
	return slug + con
}

// pistas son las constancias que se pueden conseguir ahora, con el avance del alumno en cada una.
func (s *Server) pistas(ctx context.Context, usuarioID string) ([]pistaRuta, error) {
	hechos, err := s.progreso.Completados(ctx, usuarioID, "")
	if err != nil {
		return nil, err
	}
	var out []pistaRuta
	poner := func(c *contenido.Curso, id, lenguaje string) {
		p := pistaRuta{Slug: c.Slug, ID: id, Lenguaje: lenguaje, Titulo: s.tituloPista(c.Slug, id, lenguaje)}
		p.Niveles, p.Hechos = calcularRuta(c, hechos)
		for _, n := range p.Niveles {
			p.Retos += n.Retos
			p.empezada = p.empezada || n.Hechos > 0
		}
		out = append(out, p)
	}
	for _, r := range s.lista {
		if !s.rutaAbierta(r.Slug) {
			continue
		}
		c := s.curso(r.Slug)
		if !c.RequiereLenguaje() || len(c.Lenguajes) > 0 {
			lenguaje := ""
			if c.RequiereLenguaje() && !c.Motores {
				if lenguaje, err = s.progreso.Lenguaje(ctx, usuarioID, c.Slug); err != nil {
					return nil, err
				}
			}
			poner(c, s.pistaDe(c.Slug, ""), lenguaje)
		}
		for _, v := range c.Variantes() {
			poner(v, v.Lenguajes[0].ID, v.Lenguajes[0].ID)
		}
	}
	return out, nil
}

// vistaConstancia es una constancia ya emitida.
type vistaConstancia struct {
	constancias.Constancia
	Nombre  string // de quién es
	Titulo  string
	Publica bool
	Propia  bool   // la mira su dueño
	Enlace  string // para comprobarla
}

func (v vistaConstancia) URL() string   { return urlConstancia(v.Curso, v.Pista) }
func (v vistaConstancia) Fecha() string { return fechaCorta(v.Emitida) }

var meses = [...]string{"ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"}

func fechaCorta(t time.Time) string {
	t = t.UTC()
	return fmt.Sprintf("%d %s %d", t.Day(), meses[t.Month()-1], t.Year())
}

func (s *Server) verConstancia(r *http.Request, c constancias.Constancia, nombre string, publica bool) vistaConstancia {
	origen, _ := s.origenPropio(r)
	return vistaConstancia{Constancia: c, Nombre: nombre, Titulo: s.tituloPista(c.Curso, c.Pista, c.Lenguaje),
		Publica: publica, Enlace: origen + "/verificar/" + c.Folio}
}

// vistaConstancias es «Mis constancias», en Mi cuenta.
type vistaConstancias struct {
	Publicas  bool
	Guardado  bool // se acaba de cambiar la privacidad
	Obtenidas []vistaConstancia
	EnCurso   []pistaRuta

	otras []pistaRuta // sin empezar
}

// misConstancias emite las que el alumno ya se ganó y las devuelve con lo que lleva en las demás.
func (s *Server) misConstancias(r *http.Request, u *cuentas.Usuario) (*vistaConstancias, error) {
	ctx := r.Context()
	pistas, err := s.pistas(ctx, u.ID)
	if err != nil {
		return nil, err
	}
	suyas, err := s.constancias.DeUsuario(ctx, u.ID)
	if err != nil {
		return nil, err
	}
	tiene := map[string]bool{}
	for _, c := range suyas {
		tiene[c.Curso+"/"+c.Pista] = true
	}
	v := &vistaConstancias{}
	emitidas := false
	for _, p := range pistas {
		switch {
		case tiene[p.Slug+"/"+p.ID]:
		case p.Completa():
			if err := s.constancias.Emitir(ctx, constancias.Constancia{UsuarioID: u.ID, Curso: p.Slug, Pista: p.ID, Lenguaje: p.Lenguaje, Niveles: len(p.Niveles), Retos: p.Retos}, siglasFolio[p.Slug]); err != nil {
				return nil, err
			}
			emitidas = true
		case p.empezada:
			v.EnCurso = append(v.EnCurso, p)
		default:
			v.otras = append(v.otras, p)
		}
	}
	if emitidas {
		if suyas, err = s.constancias.DeUsuario(ctx, u.ID); err != nil {
			return nil, err
		}
	}
	if v.Publicas, err = s.constancias.Compartidas(ctx, u.ID); err != nil {
		return nil, err
	}
	for _, c := range suyas {
		x := s.verConstancia(r, c, u.Nombre, v.Publicas)
		x.Propia = true
		v.Obtenidas = append(v.Obtenidas, x)
	}
	return v, nil
}

// GET /constancias/{ruta}?de={pista}: la constancia del alumno o, si aún no la tiene, lo que le falta.
func (s *Server) handleConstancia(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("ruta")
	if !s.flags.On("constancias") || siglasFolio[slug] == "" {
		s.handleNotFound(w, r)
		return
	}
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	v, err := s.misConstancias(r, u)
	if err != nil {
		s.errorInterno(w, r, "constancias", err)
		return
	}
	de := r.URL.Query().Get("de")
	d := pageData{Title: "Constancia | NEXUS LABS", Description: "Tu constancia de ruta completada.", Usuario: u}
	for i, c := range v.Obtenidas {
		if c.Curso == slug && (de == "" || de == c.Pista) {
			d.Constancia = &v.Obtenidas[i]
			break
		}
	}
	if d.Constancia == nil {
		// Primero las empezadas: sin decir cuál, sale la que el alumno está haciendo.
		for _, p := range append(v.EnCurso, v.otras...) {
			if p.Slug == slug && (de == "" || de == p.ID) {
				d.Pendiente = &p
				break
			}
		}
	}
	if d.Constancia == nil && d.Pendiente == nil {
		s.handleNotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	s.render(w, http.StatusOK, "constancia", d)
}

// GET /verificar/{folio}: la comprueba cualquiera que tenga el enlace, si su dueño lo permite.
func (s *Server) handleVerificar(w http.ResponseWriter, r *http.Request) {
	if !s.flags.On("constancias") {
		s.handleNotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("X-Robots-Tag", "noindex") // tiene el nombre de una persona: no es para los buscadores
	u, _ := s.usuario(r)
	d := pageData{Title: "Comprobar una constancia | NEXUS LABS", Description: "Comprueba una constancia de NEXUS LABS.", Usuario: u, Nav: "entrar"}
	estado := http.StatusOK
	c, err := s.constancias.Publica(r.Context(), r.PathValue("folio"))
	if err == nil {
		var de cuentas.Usuario
		if de, err = s.cuentas.UsuarioPorID(r.Context(), c.UsuarioID); err == nil {
			v := s.verConstancia(r, c, de.Nombre, true)
			d.Constancia = &v
		}
	}
	if errors.Is(err, constancias.ErrNoExiste) || errors.Is(err, cuentas.ErrUsuarioNoExiste) {
		estado = http.StatusNotFound
	} else if err != nil {
		s.errorInterno(w, r, "verificar constancia", err)
		return
	}
	s.render(w, estado, "constancia", d)
}

// POST /cuenta/constancias: decide si sus constancias se pueden comprobar con el enlace.
func (s *Server) handlePrivacidadConstancias(w http.ResponseWriter, r *http.Request) {
	if !s.flags.On("constancias") {
		s.handleNotFound(w, r)
		return
	}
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
	if err := s.constancias.Compartir(r.Context(), u.ID, r.PostFormValue("publicas") == "si"); err != nil {
		s.errorInterno(w, r, "privacidad de constancias", err)
		return
	}
	http.Redirect(w, r, "/cuenta?constancias=guardado#constancias", http.StatusSeeOther)
}
