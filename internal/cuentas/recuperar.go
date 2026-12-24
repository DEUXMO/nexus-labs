package cuentas

import (
	"context"
	"errors"
	"time"
)

// Reglas de «¿Olvidaste tu contraseña?».
const (
	DuracionEnlace    = 30 * time.Minute // cuánto sirve el enlace del correo
	MaxEnlacesPorHora = 3                // correos por hora y cuenta: nadie puede llenar un buzón
)

// ErrEnlaceInvalido: el enlace no existe, ya se usó o caducó.
var ErrEnlaceInvalido = errors.New("enlace inexistente, usado o caducado")

// PedirRecuperacion prepara un enlace para crear una contraseña nueva.
// Devuelve el alumno y el código para el correo, o nil si no hay que enviar nada (no existe una
// cuenta con ese correo o ya pidió demasiados). La pantalla responde lo mismo en todos los casos,
// para que nadie pueda averiguar qué correos tienen cuenta.
func (s *Servicio) PedirRecuperacion(ctx context.Context, correo string) (*Usuario, string, error) {
	correo = NormalizarCorreo(correo)
	if !correoValido(correo) {
		return nil, "", nil
	}
	u, _, err := s.A.UsuarioPorCorreo(ctx, correo)
	if errors.Is(err, errUsuarioNoExiste) {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", err
	}
	ahora := s.Ahora()
	n, err := s.A.ContarRecuperaciones(ctx, u.ID, ahora.Add(-time.Hour))
	if err != nil {
		return nil, "", err
	}
	if n >= MaxEnlacesPorHora {
		return nil, "", nil
	}
	tok, h, err := nuevoToken()
	if err != nil {
		return nil, "", err
	}
	if err := s.A.CrearRecuperacion(ctx, h, u.ID, ahora, ahora.Add(DuracionEnlace)); err != nil {
		return nil, "", err
	}
	return &u, tok, nil
}

// EnlaceValido dice si el código del correo todavía sirve. No lo gasta: algunos programas de
// correo abren los enlaces solos para revisarlos, y eso no debe inutilizarlo.
func (s *Servicio) EnlaceValido(ctx context.Context, codigo string) (bool, error) {
	h, ok := hashToken(codigo)
	if !ok {
		return false, nil
	}
	return s.A.RecuperacionValida(ctx, h, s.Ahora())
}

// Restablecer guarda la contraseña nueva, gasta el enlace, cierra todas las sesiones anteriores
// y abre una nueva. Devuelve el token para la cookie.
//
// Es también la única puerta de ADMIN_EMAILS: usar el enlace demuestra que el correo es de quien lo
// abre, y al cambiar la contraseña y cerrar las sesiones queda fuera quien lo hubiera registrado antes.
func (s *Servicio) Restablecer(ctx context.Context, codigo, clave string) (Usuario, string, error) {
	h, ok := hashToken(codigo)
	if !ok {
		return Usuario{}, "", ErrEnlaceInvalido
	}
	// Primero la comprobación barata: así un código inventado no gasta CPU en argon2.
	valido, err := s.A.RecuperacionValida(ctx, h, s.Ahora())
	if err != nil {
		return Usuario{}, "", err
	}
	if !valido {
		return Usuario{}, "", ErrEnlaceInvalido
	}
	hash, err := Cifrar(clave)
	if err != nil {
		return Usuario{}, "", err
	}
	u, err := s.A.CambiarClaveConEnlace(ctx, h, hash, s.Ahora())
	if err != nil {
		return Usuario{}, "", err
	}
	// Quien recupera su cuenta no debe seguir bloqueado por intentos fallidos anteriores.
	if err := s.A.BorrarFallos(ctx, u.Correo); err != nil {
		return Usuario{}, "", err
	}
	if s.esCorreoAdmin(u.Correo) && !u.EsAdmin() {
		if err := s.A.CambiarRol(ctx, u.ID, RolAdministrador); err != nil {
			return Usuario{}, "", err
		}
		u.Rol = RolAdministrador
	}
	tok, err := s.abrirSesion(ctx, u.ID)
	return u, tok, err
}
