package cuentas

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"
)

// Memoria es un Almacen que vive solo mientras corre el proceso. Se usa en las pruebas
// y al arrancar en local sin DATABASE_URL. En producción no se permite (config lo exige).
type Memoria struct {
	mu        sync.Mutex
	usuarios  map[string]memUsuario // por correo
	sesiones  map[string]memSesion  // por hash del token
	fallos    map[string][]time.Time
	completos map[string][]memReto // por usuario
}

type memUsuario struct {
	Usuario
	hash string
}

type memSesion struct {
	usuarioID string
	vence     time.Time
}

type memReto struct {
	xp  int
	dia time.Time
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria {
	return &Memoria{
		usuarios:  map[string]memUsuario{},
		sesiones:  map[string]memSesion{},
		fallos:    map[string][]time.Time{},
		completos: map[string][]memReto{},
	}
}

func (m *Memoria) CrearUsuario(_ context.Context, correo, nombre, hash string) (Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.usuarios[correo]; ok {
		return Usuario{}, ErrCorreoUsado
	}
	id := make([]byte, 16)
	_, _ = rand.Read(id)
	u := Usuario{ID: hex.EncodeToString(id), Correo: correo, Nombre: nombre}
	m.usuarios[correo] = memUsuario{Usuario: u, hash: hash}
	return u, nil
}

func (m *Memoria) UsuarioPorCorreo(_ context.Context, correo string) (Usuario, string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	u, ok := m.usuarios[correo]
	if !ok {
		return Usuario{}, "", errUsuarioNoExiste
	}
	return u.Usuario, u.hash, nil
}

func (m *Memoria) CrearSesion(_ context.Context, h []byte, usuarioID string, vence time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.sesiones[string(h)] = memSesion{usuarioID: usuarioID, vence: vence}
	return nil
}

func (m *Memoria) UsuarioPorSesion(_ context.Context, h []byte, ahora time.Time) (Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	s, ok := m.sesiones[string(h)]
	if !ok || !ahora.Before(s.vence) {
		return Usuario{}, ErrSesionInvalida
	}
	for _, u := range m.usuarios {
		if u.ID == s.usuarioID {
			return u.Usuario, nil
		}
	}
	return Usuario{}, ErrSesionInvalida
}

func (m *Memoria) BorrarSesion(_ context.Context, h []byte) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.sesiones, string(h))
	return nil
}

func (m *Memoria) ContarFallos(_ context.Context, correo string, desde time.Time) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	n := 0
	for _, t := range m.fallos[correo] {
		if !t.Before(desde) {
			n++
		}
	}
	return n, nil
}

func (m *Memoria) AnotarFallo(_ context.Context, correo string, cuando time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.fallos[correo] = append(m.fallos[correo], cuando)
	return nil
}

func (m *Memoria) BorrarFallos(_ context.Context, correo string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.fallos, correo)
	return nil
}

func (m *Memoria) Resumen(_ context.Context, usuarioID string, hoy time.Time) (Resumen, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var r Resumen
	var dias []time.Time
	for _, c := range m.completos[usuarioID] {
		r.XP += c.xp
		dias = append(dias, c.dia)
	}
	r.Racha = racha(dias, hoy)
	return r, nil
}

// completar anota un reto completado (solo para pruebas, hasta que exista el aula).
func (m *Memoria) completar(usuarioID string, xp int, dia time.Time) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.completos[usuarioID] = append(m.completos[usuarioID], memReto{xp: xp, dia: dia})
}
