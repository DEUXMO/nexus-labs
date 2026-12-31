package portafolio

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Postgres guarda los portafolios en portfolios (migración 0014).
type Postgres struct{ Pool *pgxpool.Pool }

const columnas = `user_id::text, alias, headline, public_enabled, show_radar, show_certificates, show_projects, show_streak, hidden, changed_at`

func (p Postgres) uno(ctx context.Context, sql string, args ...any) (Portafolio, error) {
	filas, err := p.Pool.Query(ctx, sql, args...)
	if err != nil {
		return Portafolio{}, err
	}
	x, err := pgx.CollectExactlyOneRow(filas, pgx.RowToStructByPos[Portafolio])
	if errors.Is(err, pgx.ErrNoRows) {
		return Portafolio{}, ErrNoExiste
	}
	return x, err
}

func (p Postgres) DeUsuario(ctx context.Context, usuarioID string) (Portafolio, error) {
	return p.uno(ctx, `SELECT `+columnas+` FROM portfolios WHERE user_id = $1::uuid`, usuarioID)
}

func (p Postgres) PorAlias(ctx context.Context, alias string) (Portafolio, error) {
	return p.uno(ctx, `SELECT `+columnas+` FROM portfolios WHERE alias = $1`, alias)
}

func (p Postgres) Guardar(ctx context.Context, x Portafolio) error {
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO portfolios (user_id, alias, headline, public_enabled, show_radar, show_certificates, show_projects, show_streak, changed_at)
		 VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)
		 ON CONFLICT (user_id) DO UPDATE SET alias = EXCLUDED.alias, headline = EXCLUDED.headline, public_enabled = EXCLUDED.public_enabled,
		   show_radar = EXCLUDED.show_radar, show_certificates = EXCLUDED.show_certificates, show_projects = EXCLUDED.show_projects,
		   show_streak = EXCLUDED.show_streak, changed_at = EXCLUDED.changed_at`,
		x.UsuarioID, x.Alias, x.Titular, x.Publico, x.Radar, x.Constancias, x.Proyectos, x.Racha, x.Cambiado)
	var e *pgconn.PgError
	if errors.As(err, &e) && e.ConstraintName == "portfolios_alias_key" {
		return ErrAliasUsado
	}
	return err
}

func (p Postgres) Privado(ctx context.Context, usuarioID string, cuando time.Time) error {
	_, err := p.Pool.Exec(ctx, `UPDATE portfolios SET public_enabled = false, changed_at = $2 WHERE user_id = $1::uuid`, usuarioID, cuando)
	return err
}

func (p Postgres) Ocultar(ctx context.Context, alias string, oculto bool) (Portafolio, error) {
	return p.uno(ctx, `UPDATE portfolios SET hidden = $2 WHERE alias = $1 RETURNING `+columnas, alias, oculto)
}

func (p Postgres) Listar(ctx context.Context) ([]Portafolio, error) {
	filas, err := p.Pool.Query(ctx, `SELECT `+columnas+` FROM portfolios WHERE public_enabled OR hidden ORDER BY alias`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, pgx.RowToStructByPos[Portafolio])
}
