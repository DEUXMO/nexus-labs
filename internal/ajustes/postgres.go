package ajustes

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Postgres guarda los ajustes en site_visibility y el registro en admin_activity (migraciones 0007 y 0008).
type Postgres struct{ Pool *pgxpool.Pool }

type consultas interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

func leer(ctx context.Context, q consultas) (Estado, error) {
	rows, err := q.Query(ctx, `SELECT key, enabled FROM site_visibility`)
	if err != nil {
		return nil, err
	}
	e := Estado{}
	var clave string
	var activo bool
	_, err = pgx.ForEachRow(rows, []any{&clave, &activo}, func() error {
		e[clave] = activo
		return nil
	})
	return e, err
}

func (p Postgres) Leer(ctx context.Context) (Estado, error) { return leer(ctx, p.Pool) }

func (p Postgres) Cambiar(ctx context.Context, c Cambio, permitir func(Estado) error) error {
	return pgx.BeginFunc(ctx, p.Pool, func(tx pgx.Tx) error {
		// Dos administradores a la vez podrían apagar cada uno «el penúltimo» lenguaje: van de uno en uno.
		// Las páginas siguen leyendo mientras tanto.
		if _, err := tx.Exec(ctx, `LOCK TABLE site_visibility IN SHARE ROW EXCLUSIVE MODE`); err != nil {
			return err
		}
		e, err := leer(ctx, tx)
		if err != nil {
			return err
		}
		if err := permitir(e); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx,
			`INSERT INTO site_visibility (key, enabled, changed_at) VALUES ($1, $2, $3)
			 ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled, changed_at = EXCLUDED.changed_at`,
			c.Clave, c.Activo, c.Cuando); err != nil {
			return err
		}
		return anotar(ctx, tx, c)
	})
}

type ejecutor interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

func anotar(ctx context.Context, q ejecutor, c Cambio) error {
	_, err := q.Exec(ctx,
		`INSERT INTO admin_activity (happened_at, user_id, user_name, key, enabled, subject) VALUES ($1, $2::uuid, $3, $4, $5, $6)`,
		c.Cuando, c.QuienID, c.Quien, c.Clave, c.Activo, c.Sobre)
	return err
}

func (p Postgres) Anotar(ctx context.Context, c Cambio) error { return anotar(ctx, p.Pool, c) }

func (p Postgres) Actividad(ctx context.Context, prefijo string, cuantos int) ([]Cambio, error) {
	rows, err := p.Pool.Query(ctx,
		`SELECT happened_at, coalesce(user_id::text, ''), user_name, key, enabled, subject FROM admin_activity
		  WHERE starts_with(key, $1) ORDER BY happened_at DESC, id DESC LIMIT $2`, prefijo, cuantos)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Cambio])
}
