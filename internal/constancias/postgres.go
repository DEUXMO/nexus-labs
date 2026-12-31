package constancias

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Postgres guarda las constancias en certificates y su privacidad en certificate_sharing (migración 0011).
type Postgres struct{ Pool *pgxpool.Pool }

const columnas = `c.folio, c.user_id::text, c.course, c.track, c.language, c.levels, c.challenges, c.issued_at`

func (p Postgres) Emitir(ctx context.Context, c Constancia) error {
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO certificates (folio, user_id, course, track, language, levels, challenges, issued_at)
		 VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8)
		 ON CONFLICT (user_id, course, track) DO NOTHING`,
		c.Folio, c.UsuarioID, c.Curso, c.Pista, c.Lenguaje, c.Niveles, c.Retos, c.Emitida)
	var e *pgconn.PgError
	if errors.As(err, &e) && e.ConstraintName == "certificates_pkey" {
		return ErrFolioUsado
	}
	return err
}

func (p Postgres) DeUsuario(ctx context.Context, usuarioID string) ([]Constancia, error) {
	rows, err := p.Pool.Query(ctx,
		`SELECT `+columnas+` FROM certificates c WHERE c.user_id = $1::uuid ORDER BY c.issued_at, c.folio`, usuarioID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Constancia])
}

func (p Postgres) Publica(ctx context.Context, folio string) (Constancia, error) {
	rows, err := p.Pool.Query(ctx,
		`SELECT `+columnas+` FROM certificates c JOIN certificate_sharing s USING (user_id)
		  WHERE c.folio = $1 AND s.public`, folio)
	if err != nil {
		return Constancia{}, err
	}
	c, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[Constancia])
	if errors.Is(err, pgx.ErrNoRows) {
		return Constancia{}, ErrNoExiste
	}
	return c, err
}

func (p Postgres) Compartidas(ctx context.Context, usuarioID string) (bool, error) {
	var publicas bool
	err := p.Pool.QueryRow(ctx,
		`SELECT coalesce((SELECT public FROM certificate_sharing WHERE user_id = $1::uuid), false)`, usuarioID).Scan(&publicas)
	return publicas, err
}

func (p Postgres) Compartir(ctx context.Context, usuarioID string, publicas bool, cuando time.Time) error {
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO certificate_sharing (user_id, public, changed_at) VALUES ($1::uuid, $2, $3)
		 ON CONFLICT (user_id) DO UPDATE SET public = EXCLUDED.public, changed_at = EXCLUDED.changed_at`,
		usuarioID, publicas, cuando)
	return err
}
