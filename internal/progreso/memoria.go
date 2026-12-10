package progreso

import (
	"context"
	"sort"
	"sync"
	"time"
)

// Memoria es un Almacen que vive solo mientras corre el proceso (pruebas y local sin base).
type Memoria struct {
	mu    sync.Mutex
	retos map[string]map[string]memReto // usuario -> reto
}

type memReto struct {
	xp     int
	cuando time.Time
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria { return &Memoria{retos: map[string]map[string]memReto{}} }

func (m *Memoria) Completar(_ context.Context, usuarioID, retoID string, xp int, cuando time.Time) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.retos[usuarioID] == nil {
		m.retos[usuarioID] = map[string]memReto{}
	}
	if _, ya := m.retos[usuarioID][retoID]; ya {
		return false, nil
	}
	m.retos[usuarioID][retoID] = memReto{xp: xp, cuando: cuando}
	return true, nil
}

func (m *Memoria) Completados(_ context.Context, usuarioID, prefijo string) ([]string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var ids []string
	for id := range m.retos[usuarioID] {
		if empiezaPor(id, prefijo) {
			ids = append(ids, id)
		}
	}
	sort.Strings(ids)
	return ids, nil
}

func (m *Memoria) DiasYXP(_ context.Context, usuarioID string, desde time.Time) (int, []time.Time, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	xp := 0
	var dias []time.Time
	for _, r := range m.retos[usuarioID] {
		xp += r.xp
		if r.cuando.After(desde) {
			dias = append(dias, r.cuando)
		}
	}
	return xp, dias, nil
}
