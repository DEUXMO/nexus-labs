// Package constancias guarda las constancias de ruta completada y quién deja comprobarlas desde fuera.
// Es el único módulo que lee o escribe las tablas certificates y certificate_sharing.
package constancias

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
)

// Constancia es lo que se certificó el día de su emisión. No cambia aunque la ruta crezca después.
type Constancia struct {
	Folio     string
	UsuarioID string
	Curso     string // slug de la ruta
	Pista     string // qué niveles de la ruta: «base», «sql» o el lenguaje o motor con niveles propios
	Lenguaje  string // con cuál se hizo; "" si la ruta no lo tiene
	Niveles   int
	Retos     int
	Emitida   time.Time
}

var (
	// ErrNoExiste: no hay constancia con ese folio, o su dueño no deja comprobarla. No se distingue cuál de las dos.
	ErrNoExiste = errors.New("constancias: no existe")
	// ErrFolioUsado: el folio ya es de otra constancia.
	ErrFolioUsado = errors.New("constancias: folio usado")
)

// Almacen es donde viven: PostgreSQL en producción y memoria en pruebas.
type Almacen interface {
	// Emitir guarda la constancia. Si el alumno ya tenía la de esa pista no cambia nada.
	Emitir(ctx context.Context, c Constancia) error
	// DeUsuario devuelve las del alumno, de la más antigua a la más reciente.
	DeUsuario(ctx context.Context, usuarioID string) ([]Constancia, error)
	// Publica devuelve la del folio solo si su dueño deja comprobarla; si no, ErrNoExiste.
	Publica(ctx context.Context, folio string) (Constancia, error)
	// Compartidas dice si el alumno deja comprobar las suyas. Mientras no lo diga, no.
	Compartidas(ctx context.Context, usuarioID string) (bool, error)
	Compartir(ctx context.Context, usuarioID string, publicas bool, cuando time.Time) error
}

// Servicio aplica las reglas de las constancias.
type Servicio struct {
	A     Almacen
	Ahora func() time.Time
}

// NuevoServicio crea el servicio con el reloj real.
func NuevoServicio(a Almacen) *Servicio { return &Servicio{A: a, Ahora: time.Now} }

// Emitir pone la fecha y el folio y guarda la constancia. siglas identifica la ruta en el folio (PROG, GIT…).
func (s *Servicio) Emitir(ctx context.Context, c Constancia, siglas string) error {
	c.Emitida = s.Ahora().UTC()
	for range 3 {
		c.Folio = nuevoFolio(siglas, c.Emitida.Year())
		if err := s.A.Emitir(ctx, c); !errors.Is(err, ErrFolioUsado) {
			return err
		}
	}
	return ErrFolioUsado
}

// DeUsuario devuelve las constancias del alumno.
func (s *Servicio) DeUsuario(ctx context.Context, usuarioID string) ([]Constancia, error) {
	return s.A.DeUsuario(ctx, usuarioID)
}

// Compartidas dice si el alumno deja comprobar las suyas.
func (s *Servicio) Compartidas(ctx context.Context, usuarioID string) (bool, error) {
	return s.A.Compartidas(ctx, usuarioID)
}

// Compartir guarda si se pueden comprobar desde fuera.
func (s *Servicio) Compartir(ctx context.Context, usuarioID string, publicas bool) error {
	return s.A.Compartir(ctx, usuarioID, publicas, s.Ahora())
}

var formaFolio = regexp.MustCompile(`^NL-[0-9]{4}-[A-Z]{2,5}-[0-9A-Z]{4}-[0-9A-Z]{4}$`)

// Publica busca un folio tal como lo escribió alguien.
func (s *Servicio) Publica(ctx context.Context, folio string) (Constancia, error) {
	folio = strings.ToUpper(strings.TrimSpace(folio))
	if !formaFolio.MatchString(folio) {
		return Constancia{}, ErrNoExiste
	}
	return s.A.Publica(ctx, folio)
}

// Sin I, L, O ni U: no se confunden al copiar el folio de un papel. Son 32, así que un byte se reparte por igual.
const letrasFolio = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

// nuevoFolio termina en ocho letras al azar, no en un número seguido: probando folios no se llega a los de otros.
func nuevoFolio(siglas string, anio int) string {
	b := make([]byte, 8)
	_, _ = rand.Read(b) // no falla: desde Go 1.24 el programa se detiene si no hay azar
	for i := range b {
		b[i] = letrasFolio[int(b[i])%len(letrasFolio)]
	}
	return fmt.Sprintf("NL-%04d-%s-%s-%s", anio, siglas, b[:4], b[4:])
}
