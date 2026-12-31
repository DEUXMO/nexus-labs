// Package portafolio guarda el portafolio público de cada alumno: su alias, su titular y qué enseña.
// Es el único módulo que lee o escribe la tabla portfolios.
package portafolio

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// Portafolio es lo que el alumno decidió enseñar. Lo que se enseña sale de su progreso al abrir la página.
type Portafolio struct {
	UsuarioID   string
	Alias       string
	Titular     string
	Publico     bool
	Radar       bool
	Constancias bool
	Proyectos   bool
	Racha       bool
	Oculto      bool // por un administrador
	Cambiado    time.Time
}

// Visible: el alumno lo publicó y nadie lo ocultó.
func (p Portafolio) Visible() bool { return p.Publico && !p.Oculto }

// Nuevo es el punto de partida: privado, con todos los bloques marcados.
func Nuevo(usuarioID string) Portafolio {
	return Portafolio{UsuarioID: usuarioID, Radar: true, Constancias: true, Proyectos: true, Racha: true}
}

const titularMaximo = 80

var (
	// ErrNoExiste: no hay portafolio con ese alias, es privado o está oculto. No se distingue cuál.
	ErrNoExiste = errors.New("portafolio: no existe")
	// ErrAliasUsado: el alias es de otro alumno.
	ErrAliasUsado = errors.New("portafolio: alias usado")
)

// Almacen es donde viven: PostgreSQL en producción y memoria en pruebas.
type Almacen interface {
	// DeUsuario devuelve el del alumno, o ErrNoExiste.
	DeUsuario(ctx context.Context, usuarioID string) (Portafolio, error)
	// PorAlias devuelve el que tenga ese alias, sea visible o no, o ErrNoExiste.
	PorAlias(ctx context.Context, alias string) (Portafolio, error)
	// Guardar crea o cambia el del alumno. No toca Oculto. ErrAliasUsado si el alias es de otro.
	Guardar(ctx context.Context, p Portafolio) error
	// Privado deja de publicarlo.
	Privado(ctx context.Context, usuarioID string, cuando time.Time) error
	// Ocultar lo esconde o lo restaura. ErrNoExiste si no hay ninguno con ese alias.
	Ocultar(ctx context.Context, alias string, oculto bool) (Portafolio, error)
	// Listar devuelve los publicados y los ocultos, por alias.
	Listar(ctx context.Context) ([]Portafolio, error)
}

// Servicio aplica las reglas del portafolio.
type Servicio struct {
	A     Almacen
	Ahora func() time.Time
}

// NuevoServicio crea el servicio con el reloj real.
func NuevoServicio(a Almacen) *Servicio { return &Servicio{A: a, Ahora: time.Now} }

var formaAlias = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$`)

// Nombres que un visitante podría tomar por la propia academia.
var reservados = map[string]bool{"admin": true, "administrador": true, "soporte": true, "ayuda": true, "api": true, "cuenta": true, "rutas": true, "nexus": true, "nexus-labs": true, "oficial": true, "www": true}

// Errores lleva un mensaje por campo del formulario: «alias» y «titular».
type Errores map[string]string

// Validar limpia los campos y devuelve lo que verá el alumno si algo no vale.
func (p *Portafolio) Validar() Errores {
	e := Errores{}
	p.Alias = strings.ToLower(strings.TrimSpace(p.Alias))
	p.Titular = strings.Join(strings.Fields(p.Titular), " ")
	switch {
	case !formaAlias.MatchString(p.Alias):
		e["alias"] = "Usa entre 3 y 30 letras minúsculas sin tilde, números o guiones. No puede empezar ni terminar con guion."
	case reservados[p.Alias]:
		e["alias"] = "Ese alias está reservado para la academia. Escoge otro."
	}
	if n := utf8.RuneCountInString(p.Titular); n > titularMaximo {
		e["titular"] = fmt.Sprintf("Tiene %d letras y caben %d.", n, titularMaximo)
	} else if strings.Contains(p.Titular, "@") || strings.Contains(p.Titular, "://") {
		e["titular"] = "No pongas correos ni enlaces: esta página la puede ver cualquiera."
	}
	return e
}

// DeUsuario devuelve el del alumno, o uno nuevo sin guardar.
func (s *Servicio) DeUsuario(ctx context.Context, usuarioID string) (Portafolio, error) {
	p, err := s.A.DeUsuario(ctx, usuarioID)
	if errors.Is(err, ErrNoExiste) {
		return Nuevo(usuarioID), nil
	}
	return p, err
}

// Publico busca el de un enlace. ErrNoExiste si no existe o no se puede ver.
func (s *Servicio) Publico(ctx context.Context, alias string) (Portafolio, error) {
	alias = strings.ToLower(alias)
	if !formaAlias.MatchString(alias) {
		return Portafolio{}, ErrNoExiste
	}
	p, err := s.A.PorAlias(ctx, alias)
	if err == nil && !p.Visible() {
		return Portafolio{}, ErrNoExiste
	}
	return p, err
}

// Guardar guarda uno ya validado.
func (s *Servicio) Guardar(ctx context.Context, p Portafolio) error {
	p.Cambiado = s.Ahora()
	return s.A.Guardar(ctx, p)
}

// Privado deja de publicarlo. Conserva el alias y lo demás.
func (s *Servicio) Privado(ctx context.Context, usuarioID string) error {
	return s.A.Privado(ctx, usuarioID, s.Ahora())
}

// Sugerir propone alias libres parecidos.
func (s *Servicio) Sugerir(ctx context.Context, alias string) ([]string, error) {
	base := strings.Trim(alias[:min(len(alias), 24)], "-")
	var libres []string
	for _, fin := range []string{"dev", fmt.Sprint(s.Ahora().Year()), "codigo", "labs", "2", "3"} {
		x := base + "-" + fin
		_, err := s.A.PorAlias(ctx, x)
		switch {
		case errors.Is(err, ErrNoExiste):
			if libres = append(libres, x); len(libres) == 2 {
				return libres, nil
			}
		case err != nil:
			return nil, err
		}
	}
	return libres, nil
}
