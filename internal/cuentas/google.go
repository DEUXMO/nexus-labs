package cuentas

import (
	"context"
	"errors"
	"strings"
	"time"
)

// Errores de entrar con Google.
var (
	// ErrPideClave: ya hay una cuenta con ese correo. Hay que demostrar que es suya con su contraseña.
	ErrPideClave = errors.New("ya hay una cuenta con ese correo")
	// ErrGoogleUsado: esa cuenta de Google es de otro alumno, o este ya tiene otra vinculada.
	ErrGoogleUsado = errors.New("la cuenta de Google ya está vinculada")
	// ErrSinClave: sin contraseña no se puede desvincular Google, porque no podría volver a entrar.
	ErrSinClave = errors.New("la cuenta no tiene contraseña")
)

// CuentaGoogle es la cuenta de Google vinculada a un alumno.
type CuentaGoogle struct {
	Sujeto      string // identificador fijo que da Google
	Correo      string
	Registro    bool // la cuenta nació con Google
	VinculadaEn time.Time
}

// VinculoReciente es una fila del panel de administración.
type VinculoReciente struct {
	Nombre   string
	Registro bool
	ConClave bool
	Cuando   time.Time
}

// ResumenGoogle es lo que enseña el panel.
type ResumenGoogle struct {
	Con, Sin  int // cuentas con Google y sin él
	Recientes []VinculoReciente
}

// EntrarConGoogle abre la sesión de quien ya vinculó esa cuenta o crea una nueva. nueva dice cuál fue.
//
// Si el correo ya tiene cuenta aquí devuelve ErrPideClave y no entra: al crear una cuenta con correo no
// se comprueba de quién es, así que alguien pudo registrar antes el correo de otra persona.
// Igual que Registrar, nunca da el rol de administrador: eso solo lo hace Restablecer.
func (s *Servicio) EntrarConGoogle(ctx context.Context, g CuentaGoogle, nombre string) (u Usuario, token string, nueva bool, err error) {
	u, err = s.A.UsuarioPorGoogle(ctx, g.Sujeto)
	if errors.Is(err, ErrUsuarioNoExiste) {
		g.Correo, g.Registro, g.VinculadaEn = NormalizarCorreo(g.Correo), true, s.Ahora()
		if !correoValido(g.Correo) {
			return Usuario{}, "", false, errors.New("google dio un correo que no es válido")
		}
		nueva = true
		u, err = s.A.CrearUsuarioGoogle(ctx, nombreDeGoogle(nombre, g.Correo), g)
		if errors.Is(err, ErrCorreoUsado) {
			return Usuario{}, "", false, ErrPideClave
		}
	}
	if err != nil {
		return Usuario{}, "", false, err
	}
	token, err = s.abrirSesion(ctx, u.ID)
	return u, token, nueva, err
}

// nombreDeGoogle: el alumno lo puede cambiar después en «Mi cuenta».
func nombreDeGoogle(nombre, correo string) string {
	nombre = NormalizarNombre(nombre)
	if nombre == "" {
		nombre, _, _ = strings.Cut(correo, "@")
	}
	if r := []rune(nombre); len(r) > nombreMaximo {
		nombre = strings.TrimSpace(string(r[:nombreMaximo]))
	}
	return nombre
}

// VincularGoogle une la cuenta de Google con la que tiene aquí ese mismo correo, si la contraseña es la
// suya. Tiene el mismo freno de intentos que Entrar. Abre una sesión.
//
// Solo vale el mismo correo: si se pudiera vincular otro, quien hubiera registrado el correo de otra
// persona conservaría su Google como puerta trasera después de que el dueño recuperara la cuenta.
func (s *Servicio) VincularGoogle(ctx context.Context, clave string, g CuentaGoogle) (Usuario, string, error) {
	u, err := s.comprobarClave(ctx, NormalizarCorreo(g.Correo), clave)
	if err != nil {
		return Usuario{}, "", err
	}
	g.Correo, g.Registro, g.VinculadaEn = NormalizarCorreo(g.Correo), false, s.Ahora()
	if err := s.A.VincularGoogle(ctx, u.ID, g); err != nil {
		return Usuario{}, "", err
	}
	tok, err := s.abrirSesion(ctx, u.ID)
	return u, tok, err
}

// Metodos dice cómo puede entrar el alumno: con qué cuenta de Google (nil si ninguna) y si tiene contraseña.
func (s *Servicio) Metodos(ctx context.Context, u Usuario) (g *CuentaGoogle, conClave bool, err error) {
	_, hash, err := s.A.UsuarioPorCorreo(ctx, u.Correo)
	if err != nil {
		return nil, false, err
	}
	g, err = s.A.GoogleDe(ctx, u.ID)
	return g, hash != "", err
}

// CrearClave pone la primera contraseña a una cuenta creada con Google. Si ya tiene, devuelve
// ErrCredenciales: para cambiarla hay que saber la actual (CambiarClave).
func (s *Servicio) CrearClave(ctx context.Context, u Usuario, tokenSesion, nueva string) error {
	h, ok := hashToken(tokenSesion)
	if !ok {
		return ErrSesionInvalida
	}
	_, hash, err := s.A.UsuarioPorCorreo(ctx, u.Correo)
	if err != nil {
		return err
	}
	if hash != "" {
		return ErrCredenciales
	}
	if hash, err = Cifrar(nueva); err != nil {
		return err
	}
	return s.A.CambiarClave(ctx, u.ID, hash, h, s.Ahora())
}

// DesvincularGoogle: ErrSinClave si se quedaría sin forma de entrar. Las sesiones abiertas siguen.
func (s *Servicio) DesvincularGoogle(ctx context.Context, u Usuario) error {
	return s.A.DesvincularGoogle(ctx, u.ID)
}
