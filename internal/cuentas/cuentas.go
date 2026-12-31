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

// Roles válidos de una cuenta.
const (
	RolEstudiante    = "estudiante"
	RolAdministrador = "administrador"
)

// RolValido indica si rol es uno de los dos roles aceptados.
func RolValido(rol string) bool {
	return rol == RolEstudiante || rol == RolAdministrador
}

// Usuario es lo que las pantallas necesitan saber de la cuenta.
type Usuario struct {
	ID       string
	Correo   string
	Nombre   string
	Rol      string
	CreadoEn time.Time
}

// EsAdmin indica si la cuenta tiene rol administrador.
func (u Usuario) EsAdmin() bool { return u.Rol == RolAdministrador }

// EtiquetaRol devuelve el nombre visible del rol en español.
func (u Usuario) EtiquetaRol() string {
	if u.EsAdmin() {
		return "Administrador"
	}
	return "Estudiante"
}

// Errores que las pantallas traducen a mensajes claros.
var (
	ErrCorreoUsado     = errors.New("ya existe una cuenta con ese correo")
	ErrCredenciales    = errors.New("el correo o la contraseña no coinciden")
	ErrDemasiados      = errors.New("demasiados intentos fallidos")
	ErrSesionInvalida  = errors.New("sesión inexistente o caducada")
	ErrRolInvalido     = errors.New("rol inválido")
	ErrUltimoAdmin     = errors.New("no se puede quitar el rol al último administrador")
	ErrUsuarioNoExiste = errors.New("usuario inexistente")
	ErrCuentaPosterior = errors.New("la cuenta se creó después de la fecha límite")
	ErrLimiteFuturo    = errors.New("la fecha límite todavía no ha pasado")
	errUsuarioNoExiste = ErrUsuarioNoExiste
)

// Almacen es donde viven los datos: PostgreSQL en producción y memoria en pruebas
// o al arrancar en local sin base de datos.
type Almacen interface {
	CrearUsuario(ctx context.Context, correo, nombre, hash, rol string) (Usuario, error) // ErrCorreoUsado si ya existe
	UsuarioPorCorreo(ctx context.Context, correo string) (Usuario, string, error)        // devuelve también el hash
	CrearSesion(ctx context.Context, tokenHash []byte, usuarioID string, vence time.Time) error
	UsuarioPorSesion(ctx context.Context, tokenHash []byte, ahora time.Time) (Usuario, error)
	BorrarSesion(ctx context.Context, tokenHash []byte) error
	ContarFallos(ctx context.Context, correo string, desde time.Time) (int, error)
	AnotarFallo(ctx context.Context, correo string, cuando time.Time) error
	BorrarFallos(ctx context.Context, correo string) error

	// Gestión de cuentas y roles (panel de administración).
	ListarUsuarios(ctx context.Context) ([]Usuario, error)
	CambiarRol(ctx context.Context, usuarioID, rol string) error

	// CambiarNombre (desde «Mi cuenta»). ErrUsuarioNoExiste si no hay cuenta con ese id.
	CambiarNombre(ctx context.Context, usuarioID, nombre string) error
	// UsuarioPorID devuelve ErrUsuarioNoExiste si no existe.
	UsuarioPorID(ctx context.Context, usuarioID string) (Usuario, error)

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

	// Entrar con Google (google.go). Una cuenta sin contraseña tiene el hash vacío.
	UsuarioPorGoogle(ctx context.Context, sujeto string) (Usuario, error) // ErrUsuarioNoExiste
	// CrearUsuarioGoogle crea la cuenta sin contraseña y la vincula, todo o nada. ErrCorreoUsado si ya existe.
	CrearUsuarioGoogle(ctx context.Context, nombre string, g CuentaGoogle) (Usuario, error)
	VincularGoogle(ctx context.Context, usuarioID string, g CuentaGoogle) error // ErrGoogleUsado
	GoogleDe(ctx context.Context, usuarioID string) (*CuentaGoogle, error)      // nil si no tiene
	DesvincularGoogle(ctx context.Context, usuarioID string) error              // ErrSinClave si no tiene contraseña
	ResumenGoogle(ctx context.Context, recientes int) (ResumenGoogle, error)
}

// Servicio aplica las reglas de las cuentas sobre un Almacen.
type Servicio struct {
	A      Almacen
	Ahora  func() time.Time
	Admins map[string]bool
}

// NuevoServicio crea el servicio con el reloj real.
func NuevoServicio(a Almacen) *Servicio { return &Servicio{A: a, Ahora: time.Now} }

// ConAdmins define los correos que pueden ser administradores. Estar en la lista no basta: el rol se
// da en Restablecer, cuando el dueño del correo abre el enlace que le llegó. Al registrarse o entrar
// nadie ha demostrado que el correo sea suyo, así que ahí nunca se da.
func (s *Servicio) ConAdmins(correos []string) *Servicio {
	if len(correos) == 0 {
		return s
	}
	admins := make(map[string]bool, len(correos))
	for _, c := range correos {
		n := NormalizarCorreo(c)
		if n != "" {
			admins[n] = true
		}
	}
	s.Admins = admins
	return s
}

func (s *Servicio) esCorreoAdmin(correo string) bool {
	return s.Admins != nil && s.Admins[NormalizarCorreo(correo)]
}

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

// NormalizarNombre quita los espacios de más.
func NormalizarNombre(n string) string { return strings.Join(strings.Fields(n), " ") }

// ValidarNombre devuelve el mensaje para el alumno si el nombre (ya normalizado) no es válido, o "".
func ValidarNombre(nombre string) string {
	switch n := utf8.RuneCountInString(nombre); {
	case n == 0:
		return "Escribe cómo quieres que te llamemos."
	case n > nombreMaximo:
		return "Usa un nombre más corto (máximo 60 letras)."
	}
	return ""
}

// Validar revisa el formulario y devuelve los mensajes que verá el alumno.
func (r *Registro) Validar() ErroresCampo {
	e := ErroresCampo{}
	r.Nombre = NormalizarNombre(r.Nombre)
	r.Correo = NormalizarCorreo(r.Correo)
	if m := ValidarNombre(r.Nombre); m != "" {
		e["nombre"] = m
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
	// Siempre estudiante, aunque el correo esté en ADMIN_EMAILS: aún no sabemos si es suyo.
	u, err := s.A.CrearUsuario(ctx, r.Correo, r.Nombre, hash, RolEstudiante)
	if err != nil {
		return Usuario{}, "", err
	}
	tok, err := s.abrirSesion(ctx, u.ID)
	return u, tok, err
}

// Entrar comprueba correo y contraseña con freno de intentos.
func (s *Servicio) Entrar(ctx context.Context, correo, clave string) (Usuario, string, error) {
	u, err := s.comprobarClave(ctx, NormalizarCorreo(correo), clave)
	if err != nil {
		return Usuario{}, "", err
	}
	tok, err := s.abrirSesion(ctx, u.ID)
	return u, tok, err
}

// comprobarClave es la única puerta para usar una contraseña: ErrDemasiados al quinto fallo en 15
// minutos y ErrCredenciales si no coincide, no hay cuenta o la cuenta no tiene contraseña.
func (s *Servicio) comprobarClave(ctx context.Context, correo, clave string) (Usuario, error) {
	ahora := s.Ahora()
	fallos, err := s.A.ContarFallos(ctx, correo, ahora.Add(-VentanaFallos))
	if err != nil {
		return Usuario{}, err
	}
	if fallos >= MaxFallos {
		return Usuario{}, ErrDemasiados
	}
	if utf8.RuneCountInString(clave) > claveMaxima {
		clave = ""
	}
	u, hash, err := s.A.UsuarioPorCorreo(ctx, correo)
	if err != nil && !errors.Is(err, ErrUsuarioNoExiste) {
		return Usuario{}, err
	}
	tiene := err == nil && hash != ""
	if !tiene {
		hash = hashFalso // tarda lo mismo haya cuenta o no
	}
	coincide, err := Comprobar(clave, hash)
	if err != nil {
		return Usuario{}, err
	}
	if !tiene || !coincide {
		if err := s.A.AnotarFallo(ctx, correo, ahora); err != nil {
			return Usuario{}, err
		}
		if fallos+1 >= MaxFallos {
			return Usuario{}, ErrDemasiados
		}
		return Usuario{}, ErrCredenciales
	}
	return u, s.A.BorrarFallos(ctx, correo)
}

// ListarUsuarios devuelve las cuentas ordenadas sin hashes de contraseña.
func (s *Servicio) ListarUsuarios(ctx context.Context) ([]Usuario, error) {
	return s.A.ListarUsuarios(ctx)
}

// CambiarRol actualiza el rol de una cuenta validando que sea válido y sin dejar el sistema sin administradores.
func (s *Servicio) CambiarRol(ctx context.Context, usuarioID, rol string) error {
	if !RolValido(rol) {
		return ErrRolInvalido
	}
	return s.A.CambiarRol(ctx, usuarioID, rol)
}

// DarAdminDirecto da el rol administrador a una cuenta creada antes de antesDe, sin comprobar el correo.
// Solo se llama al arrancar, con datos que pone quien controla el servidor. Devuelve si hubo cambio:
// repetirlo no hace nada. El límite debe haber pasado ya; con uno futuro, alguien podría registrarse a
// tiempo con ese correo y recibir el rol en el siguiente arranque.
func (s *Servicio) DarAdminDirecto(ctx context.Context, correo string, antesDe time.Time) (bool, error) {
	if antesDe.After(s.Ahora()) {
		return false, ErrLimiteFuturo
	}
	u, _, err := s.A.UsuarioPorCorreo(ctx, NormalizarCorreo(correo))
	if err != nil {
		return false, err
	}
	if !u.CreadoEn.Before(antesDe) {
		return false, ErrCuentaPosterior
	}
	if u.EsAdmin() {
		return false, nil
	}
	return true, s.A.CambiarRol(ctx, u.ID, RolAdministrador)
}

// CambiarNombre guarda el nombre (ya normalizado y validado) con el que se saluda al alumno.
func (s *Servicio) CambiarNombre(ctx context.Context, usuarioID, nombre string) error {
	if m := ValidarNombre(nombre); m != "" {
		return errors.New("nombre inválido: " + m)
	}
	return s.A.CambiarNombre(ctx, usuarioID, nombre)
}

// CambiarClave cambia la contraseña de un alumno con sesión abierta. Pide la actual (con el mismo
// freno de intentos que Entrar, para que una sesión olvidada abierta no sirva para adivinarla) y
// cierra las sesiones de los demás dispositivos; la de este sigue abierta.
func (s *Servicio) CambiarClave(ctx context.Context, u Usuario, tokenSesion, actual, nueva string) error {
	if _, err := s.comprobarClave(ctx, u.Correo, actual); err != nil {
		return err
	}
	h, ok := hashToken(tokenSesion)
	if !ok {
		return ErrSesionInvalida
	}
	nuevoHash, err := Cifrar(nueva)
	if err != nil {
		return err
	}
	return s.A.CambiarClave(ctx, u.ID, nuevoHash, h, s.Ahora())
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

// UsuarioPorID busca una cuenta por su identificador; ErrUsuarioNoExiste si no existe.
func (s *Servicio) UsuarioPorID(ctx context.Context, usuarioID string) (Usuario, error) {
	return s.A.UsuarioPorID(ctx, usuarioID)
}
