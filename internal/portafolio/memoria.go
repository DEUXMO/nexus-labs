package portafolio

import (
	"context"
	"sort"
	"sync"
	"time"
)

// Memoria guarda los portafolios mientras corre el proceso (pruebas y local sin base).
type Memoria struct {
	mu    sync.Mutex
	todos map[string]Portafolio // por usuario
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria { return &Memoria{todos: map[string]Portafolio{}} }

func (m *Memoria) DeUsuario(_ context.Context, usuarioID string) (Portafolio, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	p, ok := m.todos[usuarioID]
	if !ok {
		return Portafolio{}, ErrNoExiste
	}
	return p, nil
}

func (m *Memoria) buscar(alias string) (Portafolio, error) {
	for _, p := range m.todos {
		if p.Alias == alias {
			return p, nil
		}
	}
	return Portafolio{}, ErrNoExiste
}

func (m *Memoria) PorAlias(_ context.Context, alias string) (Portafolio, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.buscar(alias)
}

func (m *Memoria) Guardar(_ context.Context, p Portafolio) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if otro, err := m.buscar(p.Alias); err == nil && otro.UsuarioID != p.UsuarioID {
		return ErrAliasUsado
	}
	p.Oculto = m.todos[p.UsuarioID].Oculto
	m.todos[p.UsuarioID] = p
	return nil
}

func (m *Memoria) Privado(_ context.Context, usuarioID string, cuando time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if p, ok := m.todos[usuarioID]; ok {
		p.Publico, p.Cambiado = false, cuando
		m.todos[usuarioID] = p
	}
	return nil
}

func (m *Memoria) Ocultar(_ context.Context, alias string, oculto bool) (Portafolio, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	p, err := m.buscar(alias)
	if err == nil {
		p.Oculto = oculto
		m.todos[p.UsuarioID] = p
	}
	return p, err
}

func (m *Memoria) Listar(_ context.Context) ([]Portafolio, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Portafolio
	for _, p := range m.todos {
		if p.Publico || p.Oculto {
			out = append(out, p)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Alias < out[j].Alias })
	return out, nil
}
