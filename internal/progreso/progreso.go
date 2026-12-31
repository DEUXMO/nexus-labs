// Package progreso guarda qué retos completó cada alumno y calcula su XP y su racha.
// Es el único módulo que lee o escribe la tabla progress.
package progreso

import (
	"context"
	"strings"
	"time"
)

// XPPorReto es lo que suma cada reto la primera vez que se supera.
const XPPorReto = 10

// Resumen es lo que se muestra en el inicio personal.
type Resumen struct {
	XP    int
	Racha int // días seguidos con al menos un reto completado
}

// Hecho es un reto completado y cuándo se completó por primera vez.
type Hecho struct {
	Reto   string
	Cuando time.Time
}

// Almacen es donde vive el progreso: PostgreSQL en producción y memoria en pruebas.
type Almacen interface {
	// Completar anota el reto. Si ya estaba completado no cambia nada y devuelve false,
	// así repetir un reto no da XP otra vez ni mueve la racha.
	Completar(ctx context.Context, usuarioID, retoID string, xp int, cuando time.Time) (bool, error)
	// Completados devuelve los retos completados cuyo ID empieza por prefijo.
	Completados(ctx context.Context, usuarioID, prefijo string) ([]string, error)
	// Historial devuelve todos los retos completados, del más reciente al más antiguo.
	Historial(ctx context.Context, usuarioID string) ([]Hecho, error)
	// DiasYXP devuelve el XP total y los días (desde) en que completó algún reto.
	DiasYXP(ctx context.Context, usuarioID string, desde time.Time) (int, []time.Time, error)
	// Lenguaje devuelve el lenguaje que el alumno escogió en el curso, o "" si aún no escogió.
	Lenguaje(ctx context.Context, usuarioID, curso string) (string, error)
	// GuardarLenguaje anota (o cambia) el lenguaje escogido en el curso.
	GuardarLenguaje(ctx context.Context, usuarioID, curso, lenguaje string, cuando time.Time) error
	// Trasladar anota de una vez los retos traídos de la versión anterior; cuenta solo los que no tenía.
	Trasladar(ctx context.Context, usuarioID string, retos []string, xp int, cuando time.Time) (Traslado, error)
	UltimoTraslado(ctx context.Context, usuarioID string) (Traslado, error)
	Traslados(ctx context.Context, n int) (ResumenTraslados, error)
}

// Servicio aplica las reglas del progreso.
type Servicio struct {
	A     Almacen
	Ahora func() time.Time
}

// NuevoServicio crea el servicio con el reloj real.
func NuevoServicio(a Almacen) *Servicio { return &Servicio{A: a, Ahora: time.Now} }

// Completar anota un reto superado y dice si es la primera vez.
func (s *Servicio) Completar(ctx context.Context, usuarioID, retoID string) (bool, error) {
	return s.A.Completar(ctx, usuarioID, retoID, XPPorReto, s.Ahora())
}

// Completados devuelve un conjunto con los retos completados que empiezan por prefijo.
func (s *Servicio) Completados(ctx context.Context, usuarioID, prefijo string) (map[string]bool, error) {
	ids, err := s.A.Completados(ctx, usuarioID, prefijo)
	if err != nil {
		return nil, err
	}
	m := make(map[string]bool, len(ids))
	for _, id := range ids {
		m[id] = true
	}
	return m, nil
}

// Historial devuelve los retos completados, del más reciente al más antiguo.
func (s *Servicio) Historial(ctx context.Context, usuarioID string) ([]Hecho, error) {
	return s.A.Historial(ctx, usuarioID)
}

// Lenguaje devuelve el lenguaje escogido en el curso ("" si aún no escogió).
func (s *Servicio) Lenguaje(ctx context.Context, usuarioID, curso string) (string, error) {
	return s.A.Lenguaje(ctx, usuarioID, curso)
}

// GuardarLenguaje anota el lenguaje escogido. Quien llama decide si se puede cambiar.
func (s *Servicio) GuardarLenguaje(ctx context.Context, usuarioID, curso, lenguaje string) error {
	return s.A.GuardarLenguaje(ctx, usuarioID, curso, lenguaje, s.Ahora())
}

// Resumen devuelve XP y racha del alumno.
func (s *Servicio) Resumen(ctx context.Context, usuarioID string) (Resumen, error) {
	hoy := s.Ahora().UTC()
	xp, dias, err := s.A.DiasYXP(ctx, usuarioID, hoy.AddDate(-1, 0, 0))
	if err != nil {
		return Resumen{}, err
	}
	return Resumen{XP: xp, Racha: racha(dias, hoy)}, nil
}

// racha cuenta días seguidos con retos completados, terminando hoy o ayer
// (si hoy todavía no has practicado, la racha de ayer sigue viva).
func racha(dias []time.Time, hoy time.Time) int {
	hechos := map[string]bool{}
	for _, d := range dias {
		hechos[d.UTC().Format(time.DateOnly)] = true
	}
	dia := hoy
	if !hechos[dia.Format(time.DateOnly)] {
		dia = dia.AddDate(0, 0, -1)
	}
	n := 0
	for hechos[dia.Format(time.DateOnly)] {
		n++
		dia = dia.AddDate(0, 0, -1)
	}
	return n
}

func empiezaPor(id, prefijo string) bool { return strings.HasPrefix(id, prefijo) }
