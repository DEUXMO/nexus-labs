package ajustes

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Postgres guarda los ajustes y el registro (migración 0007).
type Postgres struct{ Pool *pgxpool.Pool }

// candadoAjustes ordena los cambios: sin él, apagar a la vez los dos últimos lenguajes dejaría el módulo vacío.
const candadoAjustes = 7_305_002

type consultor interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

func (p Postgres) Leer(ctx context.Context) (map[string]bool, error) { return leer(ctx, p.Pool) }

func leer(ctx context.Context, q consultor) (map[string]bool, error) {
	rows, err := q.Query(ctx, `SELECT key, enabled FROM admin_settings`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	m := map[string]bool{}
	for rows.Next() {
		var k string
		var v bool
		if err := rows.Scan(&k, &v); err != nil {
			return nil, err
		}
		m[k] = v
	}
	return m, rows.Err()
}

func (p Postgres) Cambiar(ctx context.Context, clave string, activo bool, s Suceso, revisar func(map[string]bool) error) error {
	tx, err := p.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, int64(candadoAjustes)); err != nil {
		return err
	}
	m, err := leer(ctx, tx)
	if err != nil {
		return err
	}
	if err := revisar(m); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx,
		`INSERT INTO admin_settings (key, enabled) VALUES ($1, $2)
		 ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`, clave, activo); err != nil {
		return err
	}
	if err := anotar(ctx, tx, s); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (p Postgres) Anotar(ctx context.Context, s Suceso) error { return anotar(ctx, p.Pool, s) }

func anotar(ctx context.Context, q consultor, s Suceso) error {
	_, err := q.Exec(ctx,
		`INSERT INTO admin_activity (actor_id, actor_name, kind, action, target) VALUES (NULLIF($1, '')::uuid, $2, $3, $4, $5)`,
		s.ActorID, s.Actor, s.Tipo, s.Accion, s.Objeto)
	return err
}

func (p Postgres) Actividad(ctx context.Context, tipo string, limite int) ([]Suceso, error) {
	rows, err := p.Pool.Query(ctx,
		`SELECT happened_at, coalesce(actor_id::text, ''), actor_name, kind, action, target FROM admin_activity
		  WHERE $1 = '' OR kind = $1 ORDER BY happened_at DESC, id DESC LIMIT $2`, tipo, limite)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Suceso])
}
