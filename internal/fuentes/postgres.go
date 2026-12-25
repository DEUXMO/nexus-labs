package fuentes

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Postgres guarda el estado en source_checks (migración 0009).
type Postgres struct{ Pool *pgxpool.Pool }

func (p Postgres) Leer(ctx context.Context) (map[string]Estado, error) {
	rows, err := p.Pool.Query(ctx, `SELECT source, seen, found, found_at, tried_at, read_at, failure FROM source_checks`)
	if err != nil {
		return nil, err
	}
	out := map[string]Estado{}
	var id string
	var e Estado
	var hallada, leida *time.Time
	_, err = pgx.ForEachRow(rows, []any{&id, &e.Vista, &e.Hallada, &hallada, &e.Intento, &leida, &e.Fallo}, func() error {
		x := e
		if hallada != nil {
			x.HalladaEn = *hallada
		}
		if leida != nil {
			x.Leida = *leida
		}
		out[id] = x
		return nil
	})
	return out, err
}

func (p Postgres) Anotar(ctx context.Context, id, version, fallo string, cuando time.Time) error {
	if fallo != "" {
		_, err := p.Pool.Exec(ctx,
			`INSERT INTO source_checks (source, tried_at, failure) VALUES ($1, $2, $3)
			 ON CONFLICT (source) DO UPDATE SET tried_at = EXCLUDED.tried_at, failure = EXCLUDED.failure`, id, cuando, fallo)
		return err
	}
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO source_checks AS s (source, seen, found, found_at, tried_at, read_at) VALUES ($1, $2, $2, $3, $3, $3)
		 ON CONFLICT (source) DO UPDATE SET
		   seen = CASE WHEN s.seen = '' THEN EXCLUDED.found ELSE s.seen END,
		   found = EXCLUDED.found,
		   found_at = CASE WHEN s.found = EXCLUDED.found THEN s.found_at ELSE EXCLUDED.found_at END,
		   tried_at = EXCLUDED.tried_at, read_at = EXCLUDED.read_at, failure = ''`, id, version, cuando)
	return err
}

func (p Postgres) MarcarVista(ctx context.Context, id, version string) (bool, error) {
	t, err := p.Pool.Exec(ctx, `UPDATE source_checks SET seen = found WHERE source = $1 AND found = $2 AND seen <> found`, id, version)
	return t.RowsAffected() == 1, err
}
