package progreso

import (
	"context"
	"sort"
	"sync"
	"time"
)

// Memoria es un Almacen que vive solo mientras corre el proceso (pruebas y local sin base).
type Memoria struct {
	mu        sync.Mutex
	retos     map[string]map[string]memReto // usuario -> reto
	lenguajes map[string]string             // usuario + "/" + curso -> lenguaje
	traslados []Traslado
}

type memReto struct {
	xp     int
	cuando time.Time
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria {
	return &Memoria{retos: map[string]map[string]memReto{}, lenguajes: map[string]string{}}
}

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

func (m *Memoria) Historial(_ context.Context, usuarioID string) ([]Hecho, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var h []Hecho
	for id, r := range m.retos[usuarioID] {
		h = append(h, Hecho{Reto: id, Cuando: r.cuando})
	}
	sort.Slice(h, func(i, j int) bool {
		if h[i].Cuando.Equal(h[j].Cuando) {
			return h[i].Reto > h[j].Reto
		}
		return h[i].Cuando.After(h[j].Cuando)
	})
	return h, nil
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

func (m *Memoria) Lenguaje(_ context.Context, usuarioID, curso string) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.lenguajes[usuarioID+"/"+curso], nil
}

func (m *Memoria) GuardarLenguaje(_ context.Context, usuarioID, curso, lenguaje string, _ time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.lenguajes[usuarioID+"/"+curso] = lenguaje
	return nil
}
