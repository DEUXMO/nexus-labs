package constancias

import (
	"context"
	"slices"
	"sync"
	"time"
)

// Memoria es un Almacen que vive solo mientras corre el proceso (pruebas y local sin base).
type Memoria struct {
	mu       sync.Mutex
	todas    []Constancia
	publicas map[string]bool
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria { return &Memoria{publicas: map[string]bool{}} }

func (m *Memoria) Emitir(_ context.Context, c Constancia) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if slices.ContainsFunc(m.todas, func(x Constancia) bool {
		return x.UsuarioID == c.UsuarioID && x.Curso == c.Curso && x.Pista == c.Pista
	}) {
		return nil
	}
	if slices.ContainsFunc(m.todas, func(x Constancia) bool { return x.Folio == c.Folio }) {
		return ErrFolioUsado
	}
	m.todas = append(m.todas, c)
	return nil
}

func (m *Memoria) DeUsuario(_ context.Context, usuarioID string) ([]Constancia, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var out []Constancia
	for _, c := range m.todas {
		if c.UsuarioID == usuarioID {
			out = append(out, c)
		}
	}
	return out, nil
}

func (m *Memoria) Publica(_ context.Context, folio string) (Constancia, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, c := range m.todas {
		if c.Folio == folio && m.publicas[c.UsuarioID] {
			return c, nil
		}
	}
	return Constancia{}, ErrNoExiste
}

func (m *Memoria) Compartidas(_ context.Context, usuarioID string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.publicas[usuarioID], nil
}

func (m *Memoria) Compartir(_ context.Context, usuarioID string, publicas bool, _ time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.publicas[usuarioID] = publicas
	return nil
}
