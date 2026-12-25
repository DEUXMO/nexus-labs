package progreso

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Postgres guarda el progreso en la tabla progress (migración 0001) y el lenguaje escogido en
// course_languages (migración 0004).
type Postgres struct{ Pool *pgxpool.Pool }

func (p Postgres) Completar(ctx context.Context, usuarioID, retoID string, xp int, cuando time.Time) (bool, error) {
	// Si el reto ya estaba completado no se toca la fila: ni XP doble ni fecha nueva.
	tag, err := p.Pool.Exec(ctx,
		`INSERT INTO progress (user_id, lesson_id, status, xp, updated_at)
		 VALUES ($1::uuid, $2, 'completado', $3, $4)
		 ON CONFLICT (user_id, lesson_id) DO UPDATE
		   SET status = 'completado', xp = EXCLUDED.xp, updated_at = EXCLUDED.updated_at
		   WHERE progress.status <> 'completado'`,
		usuarioID, retoID, xp, cuando)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() == 1, nil
}

func (p Postgres) Completados(ctx context.Context, usuarioID, prefijo string) ([]string, error) {
	rows, err := p.Pool.Query(ctx,
		`SELECT lesson_id FROM progress
		  WHERE user_id = $1::uuid AND status = 'completado' AND starts_with(lesson_id, $2)
		  ORDER BY lesson_id`,
		usuarioID, prefijo)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

func (p Postgres) Historial(ctx context.Context, usuarioID string) ([]Hecho, error) {
	rows, err := p.Pool.Query(ctx,
		`SELECT lesson_id, updated_at FROM progress
		  WHERE user_id = $1::uuid AND status = 'completado'
		  ORDER BY updated_at DESC, lesson_id COLLATE "C" DESC`,
		usuarioID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Hecho])
}

func (p Postgres) DiasYXP(ctx context.Context, usuarioID string, desde time.Time) (int, []time.Time, error) {
	var xp int
	if err := p.Pool.QueryRow(ctx,
		`SELECT coalesce(sum(xp), 0) FROM progress WHERE user_id = $1::uuid AND status = 'completado'`,
		usuarioID).Scan(&xp); err != nil {
		return 0, nil, err
	}
	rows, err := p.Pool.Query(ctx,
		`SELECT DISTINCT (updated_at AT TIME ZONE 'UTC')::date FROM progress
		  WHERE user_id = $1::uuid AND status = 'completado' AND updated_at > $2`,
		usuarioID, desde)
	if err != nil {
		return 0, nil, err
	}
	dias, err := pgx.CollectRows(rows, pgx.RowTo[time.Time])
	return xp, dias, err
}

func (p Postgres) Lenguaje(ctx context.Context, usuarioID, curso string) (string, error) {
	var l string
	err := p.Pool.QueryRow(ctx,
		`SELECT language FROM course_languages WHERE user_id = $1::uuid AND course = $2`,
		usuarioID, curso).Scan(&l)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return l, err
}

func (p Postgres) GuardarLenguaje(ctx context.Context, usuarioID, curso, lenguaje string, cuando time.Time) error {
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO course_languages (user_id, course, language, chosen_at)
		 VALUES ($1::uuid, $2, $3, $4)
		 ON CONFLICT (user_id, course) DO UPDATE SET language = EXCLUDED.language, chosen_at = EXCLUDED.chosen_at`,
		usuarioID, curso, lenguaje, cuando)
	return err
}
