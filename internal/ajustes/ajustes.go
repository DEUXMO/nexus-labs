// Package ajustes guarda qué rutas y lenguajes muestra u oculta el administrador desde /admin, y el
// registro de quién lo cambió. Es el único módulo que lee o escribe site_visibility y admin_activity.
//
// Aquí no se decide qué pasa con lo que nadie ha tocado ni qué cambios valen: eso lo sabe internal/web.
package ajustes

import (
	"context"
	"errors"
	"sync"
	"time"
)

// ErrSinCambio lo devuelve permitir cuando ya estaba así: no se guarda ni se anota nada.
var ErrSinCambio = errors.New("ajustes: ya estaba así")

// Estado es lo guardado: clave → visible. Lo que nadie ha tocado no aparece.
type Estado map[string]bool

// Cambio es una línea del registro de actividad.
type Cambio struct {
	Cuando  time.Time
	QuienID string // "" si su cuenta ya no existe
	Quien   string // el nombre que tenía al hacerlo
	Clave   string
	Activo  bool
	Sobre   string // la cuenta a la que se le cambió el rol; vacío en rutas y lenguajes
}

// Almacen es donde viven los ajustes: PostgreSQL en producción y memoria en pruebas.
type Almacen interface {
	Leer(ctx context.Context) (Estado, error)
	// Cambiar guarda el cambio y su línea en el registro, o ninguna de las dos cosas. permitir recibe lo
	// guardado en ese momento, sin que otro cambio pueda colarse en medio; si devuelve un error, no se guarda.
	Cambiar(ctx context.Context, c Cambio, permitir func(Estado) error) error
	// Anotar añade una línea al registro sin tocar ningún ajuste.
	Anotar(ctx context.Context, c Cambio) error
	// Actividad son los últimos cambios, del más reciente al más antiguo, de las claves que empiezan por prefijo.
	Actividad(ctx context.Context, prefijo string, cuantos int) ([]Cambio, error)
}

// Las páginas consultan los ajustes en cada visita, así que se leen de memoria. vigencia es lo que tarda
// en verse un cambio hecho desde otra copia del servidor; en la propia se ve al momento.
const (
	vigencia = 15 * time.Second
	espera   = 2 * time.Second // lo máximo que una visita espera por la base
)

// Servicio añade la memoria al almacén.
type Servicio struct {
	A     Almacen
	Ahora func() time.Time

	mu        sync.Mutex
	estado    Estado // nil: aún no se ha podido leer
	revisar   time.Time
	leyendo   bool
	escritura int // cambia con cada cambio propio: descarta una lectura que empezó antes
}

// NuevoServicio crea el servicio con el reloj real.
func NuevoServicio(a Almacen) *Servicio { return &Servicio{A: a, Ahora: time.Now} }

// Estado devuelve lo guardado. Si la base no responde, lo último que se supo; si nunca respondió, nada
// (y entonces cada cosa está como de fábrica). No se debe modificar lo que devuelve.
func (s *Servicio) Estado() Estado {
	s.mu.Lock()
	if s.Ahora().Before(s.revisar) || s.leyendo {
		defer s.mu.Unlock()
		return s.estado
	}
	s.leyendo = true
	primera := s.estado == nil
	s.mu.Unlock()
	if primera {
		_ = s.Cargar(context.Background())
	} else {
		go func() { _ = s.Cargar(context.Background()) }() // esta visita sigue con lo que ya se sabía
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.estado
}

// Cargar lee los ajustes ahora mismo. El servidor lo llama al arrancar.
func (s *Servicio) Cargar(ctx context.Context) error {
	s.mu.Lock()
	s.leyendo = true
	escritura := s.escritura
	s.mu.Unlock()
	ctx, cancel := context.WithTimeout(ctx, espera)
	defer cancel()
	e, err := s.A.Leer(ctx)
	s.mu.Lock()
	defer s.mu.Unlock()
	s.leyendo = false
	s.revisar = s.Ahora().Add(vigencia)
	if err != nil {
		return err
	}
	if escritura != s.escritura {
		s.revisar = time.Time{} // hubo un cambio mientras se leía: lo leído puede ser viejo
		return nil
	}
	if e == nil {
		e = Estado{}
	}
	s.estado = e
	return nil
}

// Cambiar guarda un cambio y lo aplica al momento en este servidor. Si ya estaba así, no hace nada.
func (s *Servicio) Cambiar(ctx context.Context, c Cambio, permitir func(Estado) error) error {
	c.Cuando = s.Ahora()
	var nuevo Estado
	err := s.A.Cambiar(ctx, c, func(e Estado) error {
		if err := permitir(e); err != nil {
			return err
		}
		nuevo = make(Estado, len(e)+1)
		for k, v := range e {
			nuevo[k] = v
		}
		nuevo[c.Clave] = c.Activo
		return nil
	})
	if errors.Is(err, ErrSinCambio) {
		return nil
	}
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.estado = nuevo
	s.escritura++
	return nil
}

// Anotar escribe en el registro algo que se guardó en otro módulo, como un cambio de rol.
func (s *Servicio) Anotar(ctx context.Context, c Cambio) error {
	c.Cuando = s.Ahora()
	return s.A.Anotar(ctx, c)
}

// Actividad son los últimos cambios de las claves que empiezan por prefijo ("" son todos), del más reciente al
// más antiguo.
func (s *Servicio) Actividad(ctx context.Context, prefijo string, cuantos int) ([]Cambio, error) {
	return s.A.Actividad(ctx, prefijo, cuantos)
}
