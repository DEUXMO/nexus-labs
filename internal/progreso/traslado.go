package progreso

import (
	"context"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// Traslado es un avance traído de la versión anterior: cuántos retos nuevos sumó en cada ruta.
type Traslado struct {
	UsuarioID    string
	Cuando       time.Time
	Programacion int
	Docker       int
}

// Retos es el total de retos nuevos.
func (t Traslado) Retos() int { return t.Programacion + t.Docker }

// XP es lo que sumaron.
func (t Traslado) XP() int { return t.Retos() * XPPorReto }

// ResumenTraslados es lo que ve el panel de administración.
type ResumenTraslados struct {
	Cuentas   int
	Retos     int
	Recientes []Traslado
}

func contarTraslado(usuarioID string, nuevos []string, cuando time.Time) Traslado {
	t := Traslado{UsuarioID: usuarioID, Cuando: cuando}
	for _, id := range nuevos {
		if strings.HasPrefix(id, "DOCK-") {
			t.Docker++
		} else {
			t.Programacion++
		}
	}
	return t
}

// Trasladar anota los retos que el alumno aún no tenía. Es todo o nada, y repetirlo no suma otra vez.
func (s *Servicio) Trasladar(ctx context.Context, usuarioID string, retos []string) (Traslado, error) {
	return s.A.Trasladar(ctx, usuarioID, retos, XPPorReto, s.Ahora())
}

// UltimoTraslado devuelve el más reciente del alumno; sin ninguno, uno vacío.
func (s *Servicio) UltimoTraslado(ctx context.Context, usuarioID string) (Traslado, error) {
	return s.A.UltimoTraslado(ctx, usuarioID)
}

// Traslados resume los de toda la academia, con los últimos n.
func (s *Servicio) Traslados(ctx context.Context, n int) (ResumenTraslados, error) {
	return s.A.Traslados(ctx, n)
}

func (p Postgres) Trasladar(ctx context.Context, usuarioID string, retos []string, xp int, cuando time.Time) (t Traslado, err error) {
	err = pgx.BeginFunc(ctx, p.Pool, func(tx pgx.Tx) error {
		rows, err := tx.Query(ctx,
			`INSERT INTO progress (user_id, lesson_id, status, xp, updated_at)
			 SELECT $1::uuid, reto, 'completado', $3, $4 FROM (SELECT DISTINCT unnest($2::text[]) AS reto) r ORDER BY reto
			 ON CONFLICT (user_id, lesson_id) DO UPDATE
			   SET status = 'completado', xp = EXCLUDED.xp, updated_at = EXCLUDED.updated_at
			   WHERE progress.status <> 'completado'
			 RETURNING lesson_id`,
			usuarioID, retos, xp, cuando)
		if err != nil {
			return err
		}
		nuevos, err := pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			return err
		}
		if t = contarTraslado(usuarioID, nuevos, cuando); t.Retos() == 0 {
			return nil
		}
		_, err = tx.Exec(ctx,
			`INSERT INTO progress_imports (user_id, imported_at, programming, docker) VALUES ($1::uuid, $2, $3, $4)`,
			usuarioID, cuando, t.Programacion, t.Docker)
		return err
	})
	if err != nil {
		return Traslado{}, err
	}
	return t, nil
}

const columnasTraslado = `SELECT user_id::text, imported_at, programming, docker FROM progress_imports `

func (p Postgres) UltimoTraslado(ctx context.Context, usuarioID string) (Traslado, error) {
	rows, err := p.Pool.Query(ctx, columnasTraslado+`WHERE user_id = $1::uuid ORDER BY imported_at DESC, id DESC LIMIT 1`, usuarioID)
	if err != nil {
		return Traslado{}, err
	}
	ts, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Traslado])
	if err != nil || len(ts) == 0 {
		return Traslado{}, err
	}
	return ts[0], nil
}

func (p Postgres) Traslados(ctx context.Context, n int) (ResumenTraslados, error) {
	var r ResumenTraslados
	if err := p.Pool.QueryRow(ctx,
		`SELECT count(DISTINCT user_id), coalesce(sum(programming + docker), 0) FROM progress_imports`).Scan(&r.Cuentas, &r.Retos); err != nil {
		return r, err
	}
	rows, err := p.Pool.Query(ctx, columnasTraslado+`ORDER BY imported_at DESC, id DESC LIMIT $1`, n)
	if err != nil {
		return r, err
	}
	r.Recientes, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Traslado])
	return r, err
}

func (m *Memoria) Trasladar(ctx context.Context, usuarioID string, retos []string, xp int, cuando time.Time) (Traslado, error) {
	var nuevos []string
	for _, id := range retos {
		if nuevo, _ := m.Completar(ctx, usuarioID, id, xp, cuando); nuevo {
			nuevos = append(nuevos, id)
		}
	}
	t := contarTraslado(usuarioID, nuevos, cuando)
	if t.Retos() > 0 {
		m.mu.Lock()
		defer m.mu.Unlock()
		m.traslados = append(m.traslados, t)
	}
	return t, nil
}

func (m *Memoria) UltimoTraslado(_ context.Context, usuarioID string) (Traslado, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for i := len(m.traslados) - 1; i >= 0; i-- {
		if m.traslados[i].UsuarioID == usuarioID {
			return m.traslados[i], nil
		}
	}
	return Traslado{}, nil
}

func (m *Memoria) Traslados(_ context.Context, n int) (ResumenTraslados, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var r ResumenTraslados
	cuentas := map[string]bool{}
	for i := len(m.traslados) - 1; i >= 0; i-- {
		t := m.traslados[i]
		cuentas[t.UsuarioID] = true
		r.Retos += t.Retos()
		if len(r.Recientes) < n {
			r.Recientes = append(r.Recientes, t)
		}
	}
	r.Cuentas = len(cuentas)
	return r, nil
}
