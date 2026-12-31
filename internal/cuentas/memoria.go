package cuentas

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"sort"
	"sync"
	"time"
)

// Memoria es un Almacen que vive solo mientras corre el proceso. Se usa en las pruebas
// y al arrancar en local sin DATABASE_URL. En producción no se permite (config lo exige).
type Memoria struct {
	mu       sync.Mutex
	usuarios map[string]memUsuario // por correo
	sesiones map[string]memSesion  // por hash del token
	fallos   map[string][]time.Time
	enlaces  map[string]*memEnlace   // recuperar contraseña, por hash del código
	google   map[string]CuentaGoogle // por id del usuario
}

type memEnlace struct {
	usuarioID string
	creada    time.Time
	vence     time.Time
	usado     bool
}

type memUsuario struct {
	Usuario
	hash string
}

type memSesion struct {
	usuarioID string
	vence     time.Time
}

// NuevaMemoria crea un almacén vacío.
func NuevaMemoria() *Memoria {
	return &Memoria{
		usuarios: map[string]memUsuario{},
		sesiones: map[string]memSesion{},
		fallos:   map[string][]time.Time{},
		enlaces:  map[string]*memEnlace{},
		google:   map[string]CuentaGoogle{},
	}
}

func (m *Memoria) CrearUsuario(_ context.Context, correo, nombre, hash, rol string) (Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.crearUsuario(correo, nombre, hash, rol)
}

func (m *Memoria) crearUsuario(correo, nombre, hash, rol string) (Usuario, error) {
	if _, ok := m.usuarios[correo]; ok {
		return Usuario{}, ErrCorreoUsado
	}
	if rol == "" {
		rol = RolEstudiante
	}
	id := make([]byte, 16)
	_, _ = rand.Read(id)
	u := Usuario{ID: hex.EncodeToString(id), Correo: correo, Nombre: nombre, Rol: rol, CreadoEn: time.Now().UTC()}
	m.usuarios[correo] = memUsuario{Usuario: u, hash: hash}
	return u, nil
}

func (m *Memoria) UsuarioPorCorreo(_ context.Context, correo string) (Usuario, string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	u, ok := m.usuarios[correo]
	if !ok {
		return Usuario{}, "", ErrUsuarioNoExiste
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

func (m *Memoria) ListarUsuarios(_ context.Context) ([]Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]Usuario, 0, len(m.usuarios))
	for _, u := range m.usuarios {
		out = append(out, u.Usuario)
	}
	sort.Slice(out, func(i, j int) bool {
		if !out[i].CreadoEn.Equal(out[j].CreadoEn) {
			return out[i].CreadoEn.Before(out[j].CreadoEn)
		}
		return out[i].Correo < out[j].Correo
	})
	return out, nil
}

func (m *Memoria) CambiarRol(_ context.Context, usuarioID, rol string) error {
	if !RolValido(rol) {
		return ErrRolInvalido
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	var correoObjetivo string
	var objetivo memUsuario
	encontrado := false
	admins := 0
	for correo, u := range m.usuarios {
		if u.Rol == RolAdministrador {
			admins++
		}
		if u.ID == usuarioID {
			correoObjetivo = correo
			objetivo = u
			encontrado = true
		}
	}
	if !encontrado {
		return ErrUsuarioNoExiste
	}
	if objetivo.Rol == RolAdministrador && rol == RolEstudiante && admins <= 1 {
		return ErrUltimoAdmin
	}
	objetivo.Rol = rol
	m.usuarios[correoObjetivo] = objetivo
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

func (m *Memoria) CrearRecuperacion(_ context.Context, h []byte, usuarioID string, creada, vence time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.enlaces[string(h)] = &memEnlace{usuarioID: usuarioID, creada: creada, vence: vence}
	return nil
}

func (m *Memoria) ContarRecuperaciones(_ context.Context, usuarioID string, desde time.Time) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	n := 0
	for _, e := range m.enlaces {
		if e.usuarioID == usuarioID && !e.creada.Before(desde) {
			n++
		}
	}
	return n, nil
}

func (m *Memoria) RecuperacionValida(_ context.Context, h []byte, ahora time.Time) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.enlaces[string(h)]
	return ok && !e.usado && ahora.Before(e.vence), nil
}

func (m *Memoria) CambiarClaveConEnlace(_ context.Context, h []byte, hash string, ahora time.Time) (Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.enlaces[string(h)]
	if !ok || e.usado || !ahora.Before(e.vence) {
		return Usuario{}, ErrEnlaceInvalido
	}
	for correo, u := range m.usuarios {
		if u.ID != e.usuarioID {
			continue
		}
		u.hash = hash
		m.usuarios[correo] = u
		for k, s := range m.sesiones {
			if s.usuarioID == u.ID {
				delete(m.sesiones, k)
			}
		}
		for _, otro := range m.enlaces {
			if otro.usuarioID == u.ID {
				otro.usado = true
			}
		}
		return u.Usuario, nil
	}
	return Usuario{}, ErrEnlaceInvalido
}

func (m *Memoria) CambiarNombre(_ context.Context, usuarioID, nombre string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for correo, u := range m.usuarios {
		if u.ID == usuarioID {
			u.Nombre = nombre
			m.usuarios[correo] = u
			return nil
		}
	}
	return ErrUsuarioNoExiste
}

func (m *Memoria) CambiarClave(_ context.Context, usuarioID, hash string, conservar []byte, _ time.Time) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for correo, u := range m.usuarios {
		if u.ID != usuarioID {
			continue
		}
		u.hash = hash
		m.usuarios[correo] = u
		for k, s := range m.sesiones {
			if s.usuarioID == usuarioID && k != string(conservar) {
				delete(m.sesiones, k)
			}
		}
		for _, e := range m.enlaces {
			if e.usuarioID == usuarioID {
				e.usado = true
			}
		}
		return nil
	}
	return errUsuarioNoExiste
}

func (m *Memoria) UsuarioPorID(_ context.Context, usuarioID string) (Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, u := range m.usuarios {
		if u.ID == usuarioID {
			return u.Usuario, nil
		}
	}
	return Usuario{}, ErrUsuarioNoExiste
}

func (m *Memoria) porID(id string) (memUsuario, bool) {
	for _, u := range m.usuarios {
		if u.ID == id {
			return u, true
		}
	}
	return memUsuario{}, false
}

func (m *Memoria) duenoGoogle(sujeto string) string {
	for id, g := range m.google {
		if g.Sujeto == sujeto {
			return id
		}
	}
	return ""
}

func (m *Memoria) UsuarioPorGoogle(_ context.Context, sujeto string) (Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	u, ok := m.porID(m.duenoGoogle(sujeto))
	if !ok {
		return Usuario{}, ErrUsuarioNoExiste
	}
	return u.Usuario, nil
}

func (m *Memoria) CrearUsuarioGoogle(_ context.Context, nombre string, g CuentaGoogle) (Usuario, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	u, err := m.crearUsuario(g.Correo, nombre, "", RolEstudiante)
	if err == nil {
		m.google[u.ID] = g
	}
	return u, err
}

func (m *Memoria) VincularGoogle(_ context.Context, usuarioID string, g CuentaGoogle) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.google[usuarioID]; ok || m.duenoGoogle(g.Sujeto) != "" {
		return ErrGoogleUsado
	}
	m.google[usuarioID] = g
	return nil
}

func (m *Memoria) GoogleDe(_ context.Context, usuarioID string) (*CuentaGoogle, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if g, ok := m.google[usuarioID]; ok {
		return &g, nil
	}
	return nil, nil
}

func (m *Memoria) DesvincularGoogle(_ context.Context, usuarioID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if u, _ := m.porID(usuarioID); u.hash == "" {
		return ErrSinClave
	}
	delete(m.google, usuarioID)
	return nil
}

func (m *Memoria) ResumenGoogle(_ context.Context, recientes int) (ResumenGoogle, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	r := ResumenGoogle{Con: len(m.google), Sin: len(m.usuarios) - len(m.google)}
	for id, g := range m.google {
		u, _ := m.porID(id)
		r.Recientes = append(r.Recientes, VinculoReciente{Nombre: u.Nombre, Registro: g.Registro, ConClave: u.hash != "", Cuando: g.VinculadaEn})
	}
	sort.Slice(r.Recientes, func(i, j int) bool { return r.Recientes[i].Cuando.After(r.Recientes[j].Cuando) })
	r.Recientes = r.Recientes[:min(recientes, len(r.Recientes))]
	return r, nil
}
