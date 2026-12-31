package web

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// Niveles en orden con candado (Etapa 27). El interruptor «progresion-guiada» publica la función; el
// administrador la enciende en /admin, en general y ruta por ruta.
//
// La regla: un nivel se abre al completar el anterior. El primero está siempre abierto y uno que el alumno ya
// empezó no se vuelve a cerrar, así que encender el candado no le quita nada a nadie.
//
// Es una ayuda para ir en orden, no una medida de seguridad: quien ya tenía un reto abierto puede cargarlo y
// guardarlo (aulaParaGuardar), igual que al desactivar una ruta.

const (
	prefijoCandado = "candado:"
	candadoGeneral = prefijoCandado + "todas"
)

func claveCandado(slug string) string { return prefijoCandado + slug }

// candadoRutaEn dice si la ruta va en orden cuando el candado general está puesto: sí, mientras nadie la pase a libre.
func candadoRutaEn(e ajustes.Estado, slug string) bool {
	puesto, tocado := e[claveCandado(slug)]
	return puesto || !tocado
}

// candadoPuesto dice si ahora mismo los niveles de la ruta van en orden.
func (s *Server) candadoPuesto(slug string) bool {
	if !s.flags.On("progresion-guiada") {
		return false
	}
	e := s.ajustes.Estado()
	return e[candadoGeneral] && candadoRutaEn(e, slug)
}

// buscarCandado dice de qué ruta es una clave de candado; «» si es la general.
func (s *Server) buscarCandado(clave string) (slug string, ok bool) {
	resto, es := strings.CutPrefix(clave, prefijoCandado)
	if !es || !s.flags.On("progresion-guiada") {
		return "", false
	}
	if clave == candadoGeneral {
		return "", true
	}
	return resto, s.cursos[resto] != nil
}

func permitirCandado(slug string, puesto bool) func(ajustes.Estado) error {
	return func(e ajustes.Estado) error {
		ahora := e[candadoGeneral]
		if slug != "" {
			ahora = candadoRutaEn(e, slug)
		}
		if ahora == puesto {
			return ajustes.ErrSinCambio
		}
		return nil
	}
}

// requisito es lo que falta para abrir un nivel.
type requisito struct {
	Anterior nivelRuta // el que hay que completar
	Ir       nivelRuta // adónde ir ahora: el anterior, o donde va el alumno si el anterior también está cerrado
}

// Faltan son los retos que quedan en el nivel al que hay que ir.
func (r requisito) Faltan() int { return r.Ir.Retos - r.Ir.Hechos }

// Cerca dice si lo que falta es solo el nivel anterior.
func (r requisito) Cerca() bool { return r.Ir.Numero == r.Anterior.Numero }

// ponerCandados marca los niveles que todavía no están abiertos. Al administrador le quedan los enlaces.
func ponerCandados(niveles []nivelRuta, admin bool) {
	var anterior, sigue *nivelRuta // sigue: el primero sin completar, que siempre está abierto
	for i := range niveles {
		n := &niveles[i]
		if n.Retos == 0 {
			continue
		}
		if anterior != nil && anterior.Estado != "hecho" && n.Hechos == 0 {
			q := requisito{Anterior: *anterior, Ir: *anterior}
			if anterior.Candado != nil {
				q.Ir = *sigue
			}
			n.Candado = &q
			if n.Ver = n.URL; !admin {
				n.URL = ""
			}
		}
		if sigue == nil && n.Estado != "hecho" {
			sigue = n
		}
		anterior = n
	}
}

// vistaBloqueado es la página que ve quien abre el enlace de un nivel que aún tiene el candado.
type vistaBloqueado struct {
	Ruta  string
	Slug  string
	Nivel nivelRuta
}

// nivelCerrado enseña esa página si el nivel del reto aún no está abierto para este alumno. hechos son todos los suyos.
func (s *Server) nivelCerrado(w http.ResponseWriter, u *cuentas.Usuario, c *contenido.Curso, reto *contenido.Reto, hechos map[string]bool) bool {
	niveles, _ := calcularRuta(c, hechos)
	ponerCandados(niveles, false)
	for _, n := range niveles {
		if n.Numero != reto.Nivel.Numero || n.Candado == nil {
			continue
		}
		w.Header().Set("Cache-Control", "private, no-store")
		s.render(w, http.StatusForbidden, "bloqueado", pageData{
			Title:       "Nivel bloqueado todavía | NEXUS LABS",
			Description: "Este nivel se abre al completar el anterior.",
			Usuario:     u,
			Candado:     &vistaBloqueado{Ruta: c.Nombre, Slug: c.Slug, Nivel: n},
		})
		return true
	}
	return false
}

// seguirEnOrden ajusta el final del reto: si al nivel le falta algún otro reto, el botón lleva a ese y no a un
// nivel cerrado; si este es el último que faltaba, la pantalla dice qué nivel se abre.
func (v *vistaAula) seguirEnOrden(c *contenido.Curso, hechos map[string]bool) {
	sig := c.Siguiente(v.Reto)
	if sig == nil {
		return
	}
	cambiaDeNivel := sig.Nivel != v.Reto.Nivel
	for _, r := range v.Reto.Nivel.Retos {
		if r != v.Reto && !hechos[r.ID] {
			if cambiaDeNivel {
				v.Siguiente, v.SiguienteTexto = urlReto(c, r), "Ir a un reto que te falta"
			}
			return
		}
	}
	retos := v.Reto.Nivel.Retos
	if sig = c.Siguiente(retos[len(retos)-1]); sig == nil || v.Completado {
		return
	}
	for _, r := range sig.Nivel.Retos {
		if hechos[r.ID] {
			return // ya lo había empezado: no estaba cerrado
		}
	}
	v.Siguiente, v.SiguienteTexto = urlReto(c, sig), "Abrir el nivel "+strconv.Itoa(sig.Nivel.Numero)
	v.Abre = &nivelAbierto{Numero: v.Reto.Nivel.Numero, XP: len(v.Reto.Nivel.Retos) * progreso.XPPorReto, Siguiente: sig.Nivel.Numero, Nombre: sig.Nivel.Nombre}
}

// nivelAbierto es lo que se dice al completar un nivel y abrir el siguiente.
type nivelAbierto struct {
	Numero, XP, Siguiente int
	Nombre                string
}

// adminCandado es la sección «Niveles en orden» del panel.
type adminCandado struct {
	Puesto    bool
	Confirmar bool
	Rutas     []adminCandadoRuta
	ConOrden  int // rutas que van en orden con el candado general puesto
}

type adminCandadoRuta struct {
	Numero  string
	Nombre  string
	Slug    string
	Clave   string
	Niveles int
	Puesto  bool
}

func (s *Server) candadoAdmin(confirmar string) *adminCandado {
	if !s.flags.On("progresion-guiada") {
		return nil
	}
	e := s.ajustes.Estado()
	v := &adminCandado{Puesto: e[candadoGeneral]}
	v.Confirmar = v.Puesto && confirmar == candadoGeneral
	for i, r := range s.rutas() {
		c := s.cursos[r.Slug]
		if c == nil {
			continue
		}
		f := adminCandadoRuta{Numero: numeroModulo(i), Nombre: r.Name, Slug: r.Slug, Clave: claveCandado(r.Slug), Niveles: len(c.Niveles), Puesto: candadoRutaEn(e, r.Slug)}
		if f.Puesto {
			v.ConOrden++
		}
		v.Rutas = append(v.Rutas, f)
	}
	return v
}
