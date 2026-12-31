package web

import (
	"errors"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// Qué ve el alumno sale de dos sitios: los interruptores FLAGS del servidor (si algo está publicado) y lo
// que el administrador activa o desactiva en /admin. Hacen falta los dos.
//
//   - s.cursos son todos los cursos cargados: sirven para guardar avance y para el panel.
//   - s.curso(slug) es el curso tal como se ofrece ahora: lo que se enseña al alumno sale de aquí.

// lenguajesDeSiempre ya estaban publicados cuando llegaron los interruptores del panel: siguen activos mientras el
// administrador no los toque. Cualquier otro lenguaje llega desactivado. No añadas aquí los nuevos.
var lenguajesDeSiempre = map[string]bool{"py": true, "js": true, "cob": true, "asm": true, "c": true, "lua": true, "pro": true,
	// Los motores de Bases de datos ya se publican con su interruptor.
	"pg": true, "my": true, "mongo": true, "redis": true, "neo": true}

func claveRuta(slug string) string               { return "ruta:" + slug }
func claveLenguaje(slug, lenguaje string) string { return "lenguaje:" + slug + "/" + lenguaje }

func rutaActivaEn(e ajustes.Estado, slug string) bool {
	activa, tocada := e[claveRuta(slug)]
	return activa || !tocada
}

func lenguajeActivoEn(e ajustes.Estado, slug, lenguaje string) bool {
	if activo, tocado := e[claveLenguaje(slug, lenguaje)]; tocado {
		return activo
	}
	return lenguajesDeSiempre[lenguaje]
}

// curso es el curso con los lenguajes que se ofrecen ahora; nil si no existe o no queda ninguno activo.
func (s *Server) curso(slug string) *contenido.Curso {
	c := s.cursos[slug]
	if !c.RequiereLenguaje() {
		return c
	}
	e := s.ajustes.Estado()
	return c.Solo(func(l string) bool { return lenguajeActivoEn(e, slug, l) })
}

// rutaPublicada dice si la ruta está publicada en el servidor: el aula encendida, el curso con retos y su
// interruptor si tiene. No mira el panel: quien ya tiene un reto abierto puede terminarlo y guardarlo.
func (s *Server) rutaPublicada(slug string) bool {
	c := s.cursos[slug]
	if !s.flags.On("aula") || c == nil || c.Primero() == nil {
		return false
	}
	for _, r := range s.lista {
		if r.Slug == slug && r.Flag != "" {
			return s.flags.On(r.Flag)
		}
	}
	return true
}

// rutaAbierta dice si una ruta se puede practicar: publicada y activa en el panel.
func (s *Server) rutaAbierta(slug string) bool {
	return s.rutaPublicada(slug) && rutaActivaEn(s.ajustes.Estado(), slug) && s.curso(slug) != nil
}

// Por qué no se puede hacer un cambio en el panel.
var (
	errClaveDesconocida = errors.New("esa ruta o lenguaje no existe")
	errUltimoLenguaje   = errors.New("es el último lenguaje activo")
	errModuloEnPausa    = errors.New("el módulo está desactivado")
)

// buscarClave dice de qué ruta y lenguaje («» si es la ruta entera) es una clave del panel.
func (s *Server) buscarClave(clave string) (slug, lenguaje string, ok bool) {
	tipo, resto, _ := strings.Cut(clave, ":")
	slug, lenguaje, conLenguaje := strings.Cut(resto, "/")
	c := s.cursos[slug]
	switch {
	case c == nil:
		return "", "", false
	case tipo == "ruta" && !conLenguaje:
		return slug, "", true
	case tipo == "lenguaje" && c.RequiereLenguaje() && c.BuscarLenguaje(lenguaje) != nil:
		return slug, lenguaje, true
	}
	return "", "", false
}

// permitirCambio comprueba un cambio del panel contra lo guardado en ese momento.
func (s *Server) permitirCambio(slug, lenguaje string, activo bool) func(ajustes.Estado) error {
	return func(e ajustes.Estado) error {
		if lenguaje == "" {
			if rutaActivaEn(e, slug) == activo {
				return ajustes.ErrSinCambio
			}
			return nil
		}
		if !rutaActivaEn(e, slug) {
			return errModuloEnPausa
		}
		if lenguajeActivoEn(e, slug, lenguaje) == activo {
			return ajustes.ErrSinCambio
		}
		if activo {
			return nil
		}
		for _, l := range s.cursos[slug].Opciones() {
			if l.ID != lenguaje && lenguajeActivoEn(e, slug, l.ID) {
				return nil
			}
		}
		return errUltimoLenguaje
	}
}
