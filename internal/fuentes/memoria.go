package fuentes

import (
	"context"
	"maps"
	"sync"
	"time"
)

// Memoria es un Almacen que vive solo mientras corre el proceso (pruebas y local sin base).
type Memoria struct {
	mu      sync.Mutex
	estados map[string]Estado
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria { return &Memoria{estados: map[string]Estado{}} }

func (m *Memoria) Leer(context.Context) (map[string]Estado, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return maps.Clone(m.estados), nil
}

func (m *Memoria) Anotar(_ context.Context, id, version, fallo string, cuando time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	e := m.estados[id]
	e.Intento, e.Fallo = cuando, fallo
	if fallo == "" {
		e.Leida = cuando
		if e.Vista == "" {
			e.Vista = version
		}
		if e.Hallada != version {
			e.Hallada, e.HalladaEn = version, cuando
		}
	}
	m.estados[id] = e
	return nil
}

func (m *Memoria) MarcarVista(_ context.Context, id, version string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e := m.estados[id]
	if e.Hallada != version || !e.Pendiente() {
		return false, nil
	}
	e.Vista = version
	m.estados[id] = e
	return true, nil
}
