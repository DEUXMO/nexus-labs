package ajustes

import (
	"context"
	"maps"
	"strings"
	"sync"
)

// Memoria es un Almacen que vive solo mientras corre el proceso (pruebas y local sin base).
type Memoria struct {
	mu      sync.Mutex
	estado  Estado
	cambios []Cambio
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria { return &Memoria{estado: Estado{}} }

func (m *Memoria) Leer(context.Context) (Estado, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return maps.Clone(m.estado), nil
}

func (m *Memoria) Cambiar(_ context.Context, c Cambio, permitir func(Estado) error) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := permitir(maps.Clone(m.estado)); err != nil {
		return err
	}
	m.estado[c.Clave] = c.Activo
	m.cambios = append(m.cambios, c)
	return nil
}

func (m *Memoria) Anotar(_ context.Context, c Cambio) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.cambios = append(m.cambios, c)
	return nil
}

func (m *Memoria) Actividad(_ context.Context, prefijo string, cuantos int) ([]Cambio, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Cambio
	for i := len(m.cambios) - 1; i >= 0 && len(out) < cuantos; i-- {
		if strings.HasPrefix(m.cambios[i].Clave, prefijo) {
			out = append(out, m.cambios[i])
		}
	}
	return out, nil
}
