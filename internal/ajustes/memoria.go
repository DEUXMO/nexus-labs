package ajustes

import (
	"context"
	"maps"
	"sync"
	"time"
)

// Memoria es un Almacen que vive solo mientras corre el proceso.
type Memoria struct {
	mu      sync.Mutex
	valores map[string]bool
	sucesos []Suceso // el más viejo primero
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria { return &Memoria{valores: map[string]bool{}} }

func (m *Memoria) Leer(context.Context) (map[string]bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return maps.Clone(m.valores), nil
}

func (m *Memoria) Cambiar(_ context.Context, clave string, activo bool, s Suceso, revisar func(map[string]bool) error) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := revisar(maps.Clone(m.valores)); err != nil {
		return err
	}
	m.valores[clave] = activo
	m.anotar(s)
	return nil
}

func (m *Memoria) Anotar(_ context.Context, s Suceso) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.anotar(s)
	return nil
}

func (m *Memoria) anotar(s Suceso) {
	s.Cuando = time.Now().UTC()
	m.sucesos = append(m.sucesos, s)
}

func (m *Memoria) Actividad(_ context.Context, tipo string, limite int) ([]Suceso, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Suceso
	for i := len(m.sucesos) - 1; i >= 0 && len(out) < limite; i-- {
		if tipo == "" || m.sucesos[i].Tipo == tipo {
			out = append(out, m.sucesos[i])
		}
	}
	return out, nil
}
