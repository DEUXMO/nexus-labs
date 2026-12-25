// Package ajustes guarda lo que el administrador enciende o apaga desde el panel (rutas y lenguajes) y el
// registro de actividad: quién, qué y cuándo. Es el único módulo que usa admin_settings y admin_activity.
//
// Apagar algo solo lo esconde: el avance de los alumnos no se toca y vuelve a verse al encenderlo.
package ajustes

import (
	"context"
	"errors"
	"sync/atomic"
	"time"
)

// Tipos de suceso, para filtrar el registro.
const (
	TipoRutas     = "rutas"
	TipoLenguajes = "lenguajes"
	TipoCuentas   = "cuentas"
)

// ErrUltimoLenguaje: apagarlo dejaría el módulo sin ninguno; para eso está el interruptor del módulo.
var ErrUltimoLenguaje = errors.New("es el último lenguaje activo")

var errSinCambio = errors.New("ya estaba así")

// Suceso es una línea del registro.
type Suceso struct {
	Cuando  time.Time
	ActorID string
	Actor   string // nombre de quien lo hizo, copiado en ese momento
	Tipo    string
	Accion  string // «activó», «desactivó», «hizo administrador a»…
	Objeto  string
}

// Almacen es donde viven los datos: PostgreSQL en producción y memoria en pruebas o en local sin base.
type Almacen interface {
	Leer(ctx context.Context) (map[string]bool, error)
	// Cambiar guarda el valor y anota el suceso a la vez. Antes llama a revisar con lo guardado en ese
	// momento, sin que otro cambio pueda colarse; si devuelve un error, no cambia nada.
	Cambiar(ctx context.Context, clave string, activo bool, s Suceso, revisar func(map[string]bool) error) error
	Anotar(ctx context.Context, s Suceso) error
	Actividad(ctx context.Context, tipo string, limite int) ([]Suceso, error) // tipo "": todos; el más nuevo primero
}

// Servicio responde qué está encendido sin consultar la base en cada página: guarda una copia, que se
// renueva al arrancar, al abrir el panel y después de cada cambio.
type Servicio struct {
	A Almacen
	// TodosLosLenguajes: un lenguaje sin ajuste se ofrece igual. Solo sin base de datos, para ver en local
	// lo que se está preparando.
	TodosLosLenguajes bool

	copia atomic.Pointer[map[string]bool]
}

// NuevoServicio crea el servicio. Con una base de datos hay que llamar a Cargar antes de atender alumnos.
func NuevoServicio(a Almacen) *Servicio { return &Servicio{A: a} }

// EnMemoria es el servicio para pruebas y para local sin base: todo encendido al empezar.
func EnMemoria() *Servicio { return &Servicio{A: NuevaMemoria(), TodosLosLenguajes: true} }

// Cargar renueva la copia. Si la base falla, se sigue con la anterior.
func (s *Servicio) Cargar(ctx context.Context) error {
	m, err := s.A.Leer(ctx)
	if err != nil {
		return err
	}
	s.copia.Store(&m)
	return nil
}

func (s *Servicio) actual() map[string]bool {
	if m := s.copia.Load(); m != nil {
		return *m
	}
	return nil
}

func claveRuta(slug string) string          { return "ruta:" + slug }
func claveLenguaje(curso, id string) string { return "lenguaje:" + curso + "/" + id }

// RutaActiva dice si el administrador no la ha apagado.
func (s *Servicio) RutaActiva(slug string) bool { return rutaEn(s.actual(), slug) }

// LenguajeActivo dice si el administrador lo ofrece. Uno recién agregado no, hasta que lo active.
func (s *Servicio) LenguajeActivo(curso, id string) bool { return s.lenguajeEn(s.actual(), curso, id) }

func rutaEn(m map[string]bool, slug string) bool {
	v, hay := m[claveRuta(slug)]
	return v || !hay
}

func (s *Servicio) lenguajeEn(m map[string]bool, curso, id string) bool {
	v, hay := m[claveLenguaje(curso, id)]
	return v || !hay && s.TodosLosLenguajes
}

// LenguajeNuevo dice si nadie ha decidido todavía sobre ese lenguaje.
func (s *Servicio) LenguajeNuevo(curso, id string) bool {
	_, hay := s.actual()[claveLenguaje(curso, id)]
	return !hay && !s.TodosLosLenguajes
}

func verbo(activo bool) string {
	if activo {
		return "activó"
	}
	return "desactivó"
}

// CambiarRuta enciende o apaga una ruta completa. Los lenguajes conservan su estado.
func (s *Servicio) CambiarRuta(ctx context.Context, slug string, activo bool, quien Suceso) error {
	quien.Tipo, quien.Accion = TipoRutas, verbo(activo)
	return s.cambiar(ctx, claveRuta(slug), activo, quien, func(m map[string]bool) error {
		if rutaEn(m, slug) == activo {
			return errSinCambio
		}
		return nil
	})
}

// CambiarLenguaje enciende o apaga un lenguaje. todos son los del módulo: siempre queda al menos uno.
func (s *Servicio) CambiarLenguaje(ctx context.Context, curso, id string, todos []string, activo bool, quien Suceso) error {
	quien.Tipo, quien.Accion = TipoLenguajes, verbo(activo)
	return s.cambiar(ctx, claveLenguaje(curso, id), activo, quien, func(m map[string]bool) error {
		if s.lenguajeEn(m, curso, id) == activo {
			return errSinCambio
		}
		if activo {
			return nil
		}
		for _, otro := range todos {
			if otro != id && s.lenguajeEn(m, curso, otro) {
				return nil
			}
		}
		return ErrUltimoLenguaje
	})
}

func (s *Servicio) cambiar(ctx context.Context, clave string, activo bool, quien Suceso, revisar func(map[string]bool) error) error {
	if err := s.A.Cambiar(ctx, clave, activo, quien, revisar); err != nil && !errors.Is(err, errSinCambio) {
		return err
	}
	return s.Cargar(ctx)
}

// Anotar añade al registro algo que se guarda en otro sitio (por ejemplo, un cambio de rol).
func (s *Servicio) Anotar(ctx context.Context, x Suceso) error { return s.A.Anotar(ctx, x) }

// Actividad devuelve lo último del registro, de un tipo o de todos ("").
func (s *Servicio) Actividad(ctx context.Context, tipo string, limite int) ([]Suceso, error) {
	return s.A.Actividad(ctx, tipo, limite)
}
