package web

import (
	"context"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// Prueba sin cuenta (interruptor prueba-sin-cuenta): quien visita hace el nivel 1 de la primera
// ruta sin registrarse. Su avance vive solo en una cookie de su navegador (nada en la base de
// datos) y pasa a su cuenta al crearla o al entrar.
//
// La cookie no va firmada a propósito: quien la altere solo puede marcarse retos del nivel 1, lo
// mismo que ya puede hacer cualquier cuenta, porque los retos se comprueban en el navegador. Por eso se lee
// con desconfianza: lenguaje de la ruta y retos del nivel 1, nada más.

const duracionPrueba = 30 * 24 * 60 * 60 // segundos

// prueba es el avance de quien aún no tiene cuenta.
type prueba struct {
	Lenguaje string // "" si aún no escogió
	Hechos   map[string]bool
	EnPausa  []pruebaEnPausa // lo que hizo en otros lenguajes que están desactivados
}

// pruebaEnPausa son los retos hechos sin cuenta en un lenguaje que el administrador desactivó. Se conservan
// en la cookie para pasarlos a la cuenta o para seguir si se reactiva.
type pruebaEnPausa struct {
	Lenguaje string
	Bits     uint64
}

// vistaPrueba es lo que las pantallas muestran del modo prueba.
type vistaPrueba struct {
	URL      string // sigue la prueba por el primer reto sin hacer
	Ruta     string
	Nivel    int
	Lenguaje string
	Hechos   int
	Total    int
	XP       int
	Completo bool // todos los retos del nivel hechos
	Barra    []nodoBarra
}

// nodoBarra es una posición de la barra de avance pequeña: un reto del nivel.
type nodoBarra struct {
	Hecho bool
	Parte bool // empieza una parte del nivel: se dibuja más grande
	Aqui  bool // el marcador: el primer reto sin hacer
}

func (s *Server) nombreCookiePrueba() string {
	if s.production {
		return "__Host-prueba"
	}
	return "prueba"
}

// cursoPrueba es el curso que se puede probar, o nil si la prueba está apagada.
func (s *Server) cursoPrueba() *contenido.Curso {
	slug := s.lista[0].Slug
	c := s.curso(slug)
	if !s.flags.On("prueba-sin-cuenta") || !s.rutaAbierta(slug) || c == nil || !c.RequiereLenguaje() || c.Primero() == nil {
		return nil
	}
	return c
}

// nivelPrueba es el nivel que se hace sin cuenta: el primero del lenguaje escogido.
func nivelPrueba(c *contenido.Curso, lenguaje string) *contenido.Nivel {
	return c.Para(lenguaje).Primero().Nivel
}

// leerPrueba interpreta la cookie («py.7»: lenguaje y retos hechos, un bit por reto en hexadecimal).
// Puede llevar más de un lenguaje («py.7~cob.3») si alguno se desactivó a mitad de la prueba.
// Lo que no se entiende se ignora.
func (s *Server) leerPrueba(r *http.Request, c *contenido.Curso) prueba {
	p := prueba{Hechos: map[string]bool{}}
	k, err := r.Cookie(s.nombreCookiePrueba())
	if err != nil {
		return p
	}
	for _, parte := range strings.SplitN(k.Value, "~", maxLenguajesPrueba) {
		lenguaje, bits, _ := strings.Cut(parte, ".")
		n, err := strconv.ParseUint(bits, 16, 64)
		if err != nil || s.cursos[c.Slug].BuscarLenguaje(lenguaje) == nil {
			continue
		}
		if p.Lenguaje != "" || c.BuscarLenguaje(lenguaje) == nil {
			if n != 0 && lenguaje != p.Lenguaje {
				p.EnPausa = append(p.EnPausa, pruebaEnPausa{lenguaje, n})
			}
			continue
		}
		p.Lenguaje = lenguaje
		for i, reto := range nivelPrueba(c, lenguaje).Retos {
			if n&(1<<i) != 0 {
				p.Hechos[reto.ID] = true
			}
		}
	}
	return p
}

// maxLenguajesPrueba limita cuántos lenguajes se leen de la cookie.
const maxLenguajesPrueba = 8

func (s *Server) ponerPrueba(w http.ResponseWriter, c *contenido.Curso, p prueba) {
	var n uint64
	for i, reto := range nivelPrueba(c, p.Lenguaje).Retos {
		if p.Hechos[reto.ID] {
			n |= 1 << i
		}
	}
	valor := p.Lenguaje + "." + strconv.FormatUint(n, 16)
	for _, o := range p.EnPausa {
		if o.Lenguaje != p.Lenguaje {
			valor += "~" + o.Lenguaje + "." + strconv.FormatUint(o.Bits, 16)
		}
	}
	s.cookiePrueba(w, valor, duracionPrueba)
}

func (s *Server) cookiePrueba(w http.ResponseWriter, valor string, segundos int) {
	http.SetCookie(w, &http.Cookie{Name: s.nombreCookiePrueba(), Value: valor, Path: "/", MaxAge: segundos, HttpOnly: true, Secure: s.production, SameSite: http.SameSiteLaxMode})
}

// enPrueba devuelve el avance de prueba de quien visita el curso c sin cuenta, o nil si no aplica.
// Quien trae una cookie de sesión (aunque haya caducado) ya tiene cuenta: se le pide entrar.
func (s *Server) enPrueba(r *http.Request, c *contenido.Curso) *prueba {
	if cp := s.cursoPrueba(); c == nil || cp == nil || c.Slug != cp.Slug {
		return nil
	}
	if k, err := r.Cookie(s.nombreCookie()); err == nil && k.Value != "" {
		return nil
	}
	p := s.leerPrueba(r, c)
	return &p
}

// pruebaDelReto es enPrueba para las peticiones del aula: exige lenguaje escogido y un reto del nivel 1.
func (s *Server) pruebaDelReto(r *http.Request, c *contenido.Curso, reto *contenido.Reto) *prueba {
	p := s.enPrueba(r, c)
	if p == nil || p.Lenguaje == "" || reto.Nivel != nivelPrueba(c, p.Lenguaje) {
		return nil
	}
	return p
}

// vistaDePrueba resume la prueba para las pantallas; nil si está apagada o ya hay sesión.
func (s *Server) vistaDePrueba(r *http.Request) *vistaPrueba {
	c := s.cursoPrueba()
	p := s.enPrueba(r, c)
	if p == nil {
		return nil
	}
	nivel := nivelPrueba(c, p.Lenguaje)
	v := &vistaPrueba{URL: "/aula/" + c.Slug, Ruta: c.Nombre, Nivel: nivel.Numero, Hechos: len(p.Hechos), Total: len(nivel.Retos)}
	if l := c.BuscarLenguaje(p.Lenguaje); l != nil {
		v.Lenguaje = l.Nombre
	}
	v.XP, v.Completo = v.Hechos*progreso.XPPorReto, v.Hechos == v.Total
	paso, marcado := 0, false
	for _, reto := range nivel.Retos {
		n := nodoBarra{Hecho: p.Hechos[reto.ID], Parte: reto.Paso != paso}
		if !n.Hecho && !marcado {
			n.Aqui, marcado = true, true
		}
		paso = reto.Paso
		v.Barra = append(v.Barra, n)
	}
	return v
}

// urlElegirPrueba es la pantalla de escoger lenguaje para quien no tiene cuenta.
func urlElegirPrueba(c *contenido.Curso) string { return "/rutas/" + c.Slug + "?probar=1" }

// seguirPrueba lleva al primer reto sin hacer del nivel 1, a escoger lenguaje o, con el nivel
// terminado, a crear la cuenta.
func (s *Server) seguirPrueba(w http.ResponseWriter, r *http.Request, c *contenido.Curso, p *prueba) {
	destino := "/crear-cuenta"
	if p.Lenguaje == "" {
		destino = urlElegirPrueba(c)
	} else {
		for _, reto := range nivelPrueba(c, p.Lenguaje).Retos {
			if !p.Hechos[reto.ID] {
				destino = urlReto(c, reto)
				break
			}
		}
	}
	w.Header().Set("Cache-Control", "private, no-store")
	http.Redirect(w, r, destino, http.StatusSeeOther)
}

// retoPrueba pinta un reto del nivel 1. Los demás niveles se abren con la cuenta.
func (s *Server) retoPrueba(w http.ResponseWriter, r *http.Request, c *contenido.Curso, reto *contenido.Reto, p *prueba) {
	w.Header().Set("Cache-Control", "private, no-store")
	if reto.Nivel != nivelPrueba(c, p.Lenguaje) {
		http.Redirect(w, r, "/crear-cuenta", http.StatusSeeOther)
		return
	}
	if p.Lenguaje == "" {
		http.Redirect(w, r, urlElegirPrueba(c), http.StatusSeeOther)
		return
	}
	lenguaje := c.BuscarLenguaje(p.Lenguaje)
	c = c.Para(p.Lenguaje)
	v := s.construirVistaAula(c, reto, lenguaje, p.Hechos, false, false)
	if sig := c.Siguiente(reto); sig == nil || sig.Nivel != reto.Nivel {
		v.Siguiente, v.SiguienteTexto = "/crear-cuenta", "Guardar mi avance"
		faltan := 0
		for _, o := range reto.Nivel.Retos {
			if o != reto && !p.Hechos[o.ID] {
				faltan++
			}
		}
		if faltan == 0 {
			v.SiguienteTexto = "Guardar mis " + strconv.Itoa(len(reto.Nivel.Retos)) + " retos"
		}
	}
	d := datosAula(c, reto, v)
	d.Prueba = s.vistaDePrueba(r)
	s.render(w, http.StatusOK, "aula", d)
}

// Direcciones cortas del acceso: llevan a la pantalla que toca según el interruptor y el avance.

// GET /empezar: escoger lenguaje para probar o, sin prueba, crear la cuenta.
func (s *Server) handleEmpezar(w http.ResponseWriter, r *http.Request) {
	destino := "/crear-cuenta"
	if u, _ := s.usuario(r); u != nil {
		destino = "/inicio"
	} else if c := s.cursoPrueba(); c != nil && s.enPrueba(r, c) != nil {
		destino = urlElegirPrueba(c)
	}
	w.Header().Set("Cache-Control", "private, no-store")
	http.Redirect(w, r, destino, http.StatusSeeOther)
}

// GET /prueba: el aula sin cuenta, por el primer reto sin hacer.
func (s *Server) handlePrueba(w http.ResponseWriter, r *http.Request) {
	c := s.cursoPrueba()
	if u, _ := s.usuario(r); u != nil || c == nil {
		s.handleEmpezar(w, r)
		return
	}
	w.Header().Set("Cache-Control", "private, no-store")
	http.Redirect(w, r, "/aula/"+c.Slug, http.StatusSeeOther)
}

// completarPrueba anota el reto en la cookie. Los XP se suman de verdad al pasar a la cuenta.
func (s *Server) completarPrueba(w http.ResponseWriter, c *contenido.Curso, reto *contenido.Reto, p *prueba) {
	nuevo := !p.Hechos[reto.ID]
	p.Hechos[reto.ID] = true
	s.ponerPrueba(w, c, *p)
	res := respuestaCompletado{Nuevo: nuevo, XP: len(p.Hechos) * progreso.XPPorReto, ComandosReales: comandosRealesDe(reto.Escenario)}
	if nuevo {
		res.Suma = progreso.XPPorReto
	}
	w.Header().Set("Cache-Control", "no-store")
	escribirJSON(w, http.StatusOK, res)
}

// elegirLenguajePrueba guarda el lenguaje en la cookie; con algún reto hecho ya no se cambia.
func (s *Server) elegirLenguajePrueba(w http.ResponseWriter, r *http.Request, c *contenido.Curso, p *prueba, lenguaje string) {
	if p.Lenguaje == "" || len(p.Hechos) == 0 {
		p.Lenguaje = lenguaje
		for _, o := range p.EnPausa { // lo que ya hizo en ese lenguaje, si se reactivó
			if o.Lenguaje == lenguaje {
				for i, reto := range nivelPrueba(c, lenguaje).Retos {
					if o.Bits&(1<<i) != 0 {
						p.Hechos[reto.ID] = true
					}
				}
			}
		}
		s.ponerPrueba(w, c, *p)
	}
	http.Redirect(w, r, "/aula/"+c.Slug, http.StatusSeeOther)
}

// Resultado de pasar la prueba a la cuenta (parámetro «prueba» del inicio).
const (
	pruebaGuardada  = "guardada"
	pruebaPendiente = "pendiente"
)

// pasarPrueba lleva a la cuenta lo hecho sin ella y borra la cookie. Repetirlo no suma XP dos veces.
// Si la base de datos falla, la cookie se queda para intentarlo la próxima vez que entre: nunca
// impide crear la cuenta ni entrar.
func (s *Server) pasarPrueba(w http.ResponseWriter, r *http.Request, usuarioID string) string {
	c := s.cursoPrueba()
	if c == nil {
		return ""
	}
	p := s.leerPrueba(r, c)
	if p.Lenguaje == "" && len(p.EnPausa) == 0 {
		return ""
	}
	if err := s.guardarPrueba(r.Context(), usuarioID, c, p); err != nil {
		s.log.Error("pasar la prueba a la cuenta", "err", err)
		if len(p.Hechos)+len(p.EnPausa) == 0 {
			return ""
		}
		return pruebaPendiente
	}
	s.cookiePrueba(w, "", -1)
	if len(p.Hechos)+len(p.EnPausa) == 0 {
		return ""
	}
	return pruebaGuardada
}

func (s *Server) guardarPrueba(ctx context.Context, usuarioID string, c *contenido.Curso, p prueba) error {
	todos := s.cursos[c.Slug]
	for _, o := range p.EnPausa {
		for i, reto := range nivelPrueba(todos, o.Lenguaje).Retos {
			if o.Bits&(1<<i) != 0 {
				if _, err := s.progreso.Completar(ctx, usuarioID, reto.ID); err != nil {
					return err
				}
			}
		}
	}
	if p.Lenguaje == "" {
		// Solo probó lenguajes que ahora están desactivados: queda anotado cuál, para seguir ahí si vuelve.
		if tenia, pausa, err := s.lenguajeDe(ctx, usuarioID, c); err != nil || tenia != "" || pausa != nil {
			return err
		}
		return s.guardarLenguaje(ctx, usuarioID, todos, p.EnPausa[0].Lenguaje)
	}
	actual, err := s.lenguajeActivo(ctx, usuarioID, c)
	if err != nil {
		return err
	}
	cambiar := actual == ""
	if !cambiar && actual != p.Lenguaje && len(p.Hechos) > 0 {
		// La cuenta manda: su lenguaje solo cambia si aún no hizo ningún reto con él.
		hechos, err := s.progreso.Completados(ctx, usuarioID, "")
		if err != nil {
			return err
		}
		cambiar = puedeCambiarLenguaje(todos, hechos) && !hizoAlguno(todos.Variantes(), hechos)
	}
	if cambiar {
		if err := s.guardarLenguaje(ctx, usuarioID, c, p.Lenguaje); err != nil {
			return err
		}
	}
	for _, reto := range nivelPrueba(c, p.Lenguaje).Retos {
		if p.Hechos[reto.ID] {
			if _, err := s.progreso.Completar(ctx, usuarioID, reto.ID); err != nil {
				return err
			}
		}
	}
	return nil
}

// hizoAlguno dice si completó algún reto de esos cursos.
func hizoAlguno(cursos []*contenido.Curso, hechos map[string]bool) bool {
	return slices.ContainsFunc(cursos, func(c *contenido.Curso) bool { return !puedeCambiarLenguaje(c, hechos) })
}
