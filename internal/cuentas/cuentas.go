package cuentas

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"
)

// Reglas que el alumno ve en pantalla. Si cambian aquí, cambia también el texto de ayuda.
const (
	ClaveMinima      = 10
	claveMaxima      = 200 // evita que alguien mande megas para gastar CPU en argon2
	nombreMaximo     = 60
	correoMaximo     = 254
	MaxFallos        = 5
	VentanaFallos    = 15 * time.Minute
	DuracionSesion   = 30 * 24 * time.Hour
	largoTokenSesion = 32
)

// Usuario es lo que las pantallas necesitan saber del alumno.
type Usuario struct {
	ID     string
	Correo string
	Nombre string
}

// Errores que las pantallas traducen a mensajes claros.
var (
	ErrCorreoUsado     = errors.New("ya existe una cuenta con ese correo")
	ErrCredenciales    = errors.New("el correo o la contraseña no coinciden")
	ErrDemasiados      = errors.New("demasiados intentos fallidos")
	ErrSesionInvalida  = errors.New("sesión inexistente o caducada")
	errUsuarioNoExiste = errors.New("usuario inexistente")
)

// Almacen es donde viven los datos: PostgreSQL en producción y memoria en pruebas
// o al arrancar en local sin base de datos.
type Almacen interface {
	CrearUsuario(ctx context.Context, correo, nombre, hash string) (Usuario, error) // ErrCorreoUsado si ya existe
	UsuarioPorCorreo(ctx context.Context, correo string) (Usuario, string, error)   // devuelve también el hash
	CrearSesion(ctx context.Context, tokenHash []byte, usuarioID string, vence time.Time) error
	UsuarioPorSesion(ctx context.Context, tokenHash []byte, ahora time.Time) (Usuario, error)
	BorrarSesion(ctx context.Context, tokenHash []byte) error
	ContarFallos(ctx context.Context, correo string, desde time.Time) (int, error)
	AnotarFallo(ctx context.Context, correo string, cuando time.Time) error
	BorrarFallos(ctx context.Context, correo string) error

	// Recuperar la contraseña (recuperar.go).
	CrearRecuperacion(ctx context.Context, tokenHash []byte, usuarioID string, creada, vence time.Time) error
	ContarRecuperaciones(ctx context.Context, usuarioID string, desde time.Time) (int, error)
	RecuperacionValida(ctx context.Context, tokenHash []byte, ahora time.Time) (bool, error)
	// CambiarClaveConEnlace, todo a la vez: marca el enlace como usado (ErrEnlaceInvalido si no
	// sirve), guarda el hash nuevo, cierra todas las sesiones y anula los demás enlaces del alumno.
	CambiarClaveConEnlace(ctx context.Context, tokenHash []byte, hash string, ahora time.Time) (Usuario, error)

	// CambiarClave (desde «Mi cuenta»), todo a la vez: guarda el hash nuevo, cierra las demás
	// sesiones del alumno (conserva la de conservar) y anula sus enlaces de recuperación pendientes.
	CambiarClave(ctx context.Context, usuarioID, hash string, conservar []byte, ahora time.Time) error
}

// Servicio aplica las reglas de las cuentas sobre un Almacen.
type Servicio struct {
	A     Almacen
	Ahora func() time.Time
}

// NuevoServicio crea el servicio con el reloj real.
func NuevoServicio(a Almacen) *Servicio { return &Servicio{A: a, Ahora: time.Now} }

// Registro son los datos del formulario Crear cuenta.
type Registro struct {
	Nombre string
	Correo string
	Clave  string
}

// ErroresCampo guarda un mensaje por campo del formulario.
type ErroresCampo map[string]string

// NormalizarCorreo quita espacios y pasa a minúsculas.
func NormalizarCorreo(c string) string { return strings.ToLower(strings.TrimSpace(c)) }

// Validar revisa el formulario y devuelve los mensajes que verá el alumno.
func (r *Registro) Validar() ErroresCampo {
	e := ErroresCampo{}
	r.Nombre = strings.Join(strings.Fields(r.Nombre), " ")
	r.Correo = NormalizarCorreo(r.Correo)
	switch {
	case r.Nombre == "":
		e["nombre"] = "Escribe cómo quieres que te llamemos."
	case utf8.RuneCountInString(r.Nombre) > nombreMaximo:
		e["nombre"] = "Usa un nombre más corto (máximo 60 letras)."
	}
	if m := ValidarCorreo(r.Correo); m != "" {
		e["correo"] = m
	}
	if m := ValidarClave(r.Clave); m != "" {
		e["clave"] = m
	}
	return e
}

// ValidarCorreo devuelve el mensaje para el alumno si el correo (ya normalizado) no es válido, o "".
func ValidarCorreo(correo string) string {
	if !correoValido(correo) {
		return "Escribe un correo válido, por ejemplo ana@correo.com."
	}
	return ""
}

// ValidarClave devuelve el mensaje para el alumno si la contraseña no cumple las reglas, o "".
func ValidarClave(clave string) string {
	n := utf8.RuneCountInString(clave)
	switch {
	case n < ClaveMinima:
		return "La contraseña necesita al menos 10 caracteres. Una frase fácil de recordar sirve."
	case n > claveMaxima:
		return "La contraseña es demasiado larga (máximo 200 caracteres)."
	}
	return ""
}

func correoValido(c string) bool {
	if c == "" || len(c) > correoMaximo || strings.ContainsAny(c, " <>") {
		return false
	}
	a, err := mail.ParseAddress(c)
	if err != nil || a.Address != c {
		return false
	}
	at := strings.LastIndex(c, "@")
	return at > 0 && strings.Contains(c[at+1:], ".")
}

// Registrar crea la cuenta y abre su primera sesión. Devuelve el token para la cookie.
func (s *Servicio) Registrar(ctx context.Context, r Registro) (Usuario, string, error) {
	hash, err := Cifrar(r.Clave)
	if err != nil {
		return Usuario{}, "", err
	}
	u, err := s.A.CrearUsuario(ctx, r.Correo, r.Nombre, hash)
	if err != nil {
		return Usuario{}, "", err
	}
	tok, err := s.abrirSesion(ctx, u.ID)
	return u, tok, err
}

// Entrar comprueba correo y contraseña con freno de intentos.
func (s *Servicio) Entrar(ctx context.Context, correo, clave string) (Usuario, string, error) {
	correo = NormalizarCorreo(correo)
	ahora := s.Ahora()
	fallos, err := s.A.ContarFallos(ctx, correo, ahora.Add(-VentanaFallos))
	if err != nil {
		return Usuario{}, "", err
	}
	if fallos >= MaxFallos {
		return Usuario{}, "", ErrDemasiados
	}
	if utf8.RuneCountInString(clave) > claveMaxima {
		clave = ""
	}
	u, hash, err := s.A.UsuarioPorCorreo(ctx, correo)
	existe := err == nil
	if err != nil && !errors.Is(err, errUsuarioNoExiste) {
		return Usuario{}, "", err
	}
	if !existe {
		hash = hashFalso
	}
	coincide, err := Comprobar(clave, hash)
	if err != nil {
		return Usuario{}, "", err
	}
	if !existe || !coincide {
		if err := s.A.AnotarFallo(ctx, correo, ahora); err != nil {
			return Usuario{}, "", err
		}
		if fallos+1 >= MaxFallos {
			return Usuario{}, "", ErrDemasiados
		}
		return Usuario{}, "", ErrCredenciales
	}
	if err := s.A.BorrarFallos(ctx, correo); err != nil {
		return Usuario{}, "", err
	}
	tok, err := s.abrirSesion(ctx, u.ID)
	return u, tok, err
}

// CambiarClave cambia la contraseña de un alumno con sesión abierta. Pide la actual (con el mismo
// freno de intentos que Entrar, para que una sesión olvidada abierta no sirva para adivinarla) y
// cierra las sesiones de los demás dispositivos; la de este sigue abierta.
func (s *Servicio) CambiarClave(ctx context.Context, u Usuario, tokenSesion, actual, nueva string) error {
	ahora := s.Ahora()
	fallos, err := s.A.ContarFallos(ctx, u.Correo, ahora.Add(-VentanaFallos))
	if err != nil {
		return err
	}
	if fallos >= MaxFallos {
		return ErrDemasiados
	}
	if utf8.RuneCountInString(actual) > claveMaxima {
		actual = ""
	}
	_, hash, err := s.A.UsuarioPorCorreo(ctx, u.Correo)
	if err != nil {
		return err
	}
	coincide, err := Comprobar(actual, hash)
	if err != nil {
		return err
	}
	if !coincide {
		if err := s.A.AnotarFallo(ctx, u.Correo, ahora); err != nil {
			return err
		}
		if fallos+1 >= MaxFallos {
			return ErrDemasiados
		}
		return ErrCredenciales
	}
	h, ok := hashToken(tokenSesion)
	if !ok {
		return ErrSesionInvalida
	}
	nuevoHash, err := Cifrar(nueva)
	if err != nil {
		return err
	}
	if err := s.A.CambiarClave(ctx, u.ID, nuevoHash, h, ahora); err != nil {
		return err
	}
	return s.A.BorrarFallos(ctx, u.Correo)
}

// Sesion devuelve el alumno dueño del token de la cookie.
func (s *Servicio) Sesion(ctx context.Context, token string) (Usuario, error) {
	h, ok := hashToken(token)
	if !ok {
		return Usuario{}, ErrSesionInvalida
	}
	return s.A.UsuarioPorSesion(ctx, h, s.Ahora())
}

// Salir cierra la sesión en el servidor (no basta con borrar la cookie).
func (s *Servicio) Salir(ctx context.Context, token string) error {
	h, ok := hashToken(token)
	if !ok {
		return nil
	}
	return s.A.BorrarSesion(ctx, h)
}

func (s *Servicio) abrirSesion(ctx context.Context, usuarioID string) (string, error) {
	tok, h, err := nuevoToken()
	if err != nil {
		return "", err
	}
	if err := s.A.CrearSesion(ctx, h, usuarioID, s.Ahora().Add(DuracionSesion)); err != nil {
		return "", err
	}
	return tok, nil
}

// nuevoToken crea un código aleatorio (para la cookie o para el enlace del correo) y su hash.
func nuevoToken() (string, []byte, error) {
	b := make([]byte, largoTokenSesion)
	if _, err := rand.Read(b); err != nil {
		return "", nil, err
	}
	tok := base64.RawURLEncoding.EncodeToString(b)
	h, _ := hashToken(tok)
	return tok, h, nil
}

// hashToken: en la base solo se guarda el SHA-256 del token; si alguien leyera la
// tabla de sesiones no podría usarlas.
func hashToken(tok string) ([]byte, bool) {
	b, err := base64.RawURLEncoding.DecodeString(tok)
	if err != nil || len(b) != largoTokenSesion {
		return nil, false
	}
	h := sha256.Sum256([]byte(tok))
	return h[:], true
}
