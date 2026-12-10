package cuentas

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Postgres es el Almacen de producción.
type Postgres struct{ Pool *pgxpool.Pool }

func (p Postgres) CrearUsuario(ctx context.Context, correo, nombre, hash string) (Usuario, error) {
	u := Usuario{Correo: correo, Nombre: nombre}
	err := p.Pool.QueryRow(ctx,
		`INSERT INTO users (email, display_name, password_hash) VALUES ($1, $2, $3) RETURNING id::text`,
		correo, nombre, hash).Scan(&u.ID)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" { // violación de UNIQUE
		return Usuario{}, ErrCorreoUsado
	}
	return u, err
}

func (p Postgres) UsuarioPorCorreo(ctx context.Context, correo string) (Usuario, string, error) {
	var u Usuario
	var hash string
	err := p.Pool.QueryRow(ctx,
		`SELECT id::text, email, display_name, password_hash FROM users WHERE email = $1`, correo).
		Scan(&u.ID, &u.Correo, &u.Nombre, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return Usuario{}, "", errUsuarioNoExiste
	}
	return u, hash, err
}

func (p Postgres) CrearSesion(ctx context.Context, h []byte, usuarioID string, vence time.Time) error {
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2::uuid, $3)`, h, usuarioID, vence)
	return err
}

func (p Postgres) UsuarioPorSesion(ctx context.Context, h []byte, ahora time.Time) (Usuario, error) {
	var u Usuario
	err := p.Pool.QueryRow(ctx,
		`SELECT u.id::text, u.email, u.display_name
		   FROM sessions s JOIN users u ON u.id = s.user_id
		  WHERE s.token_hash = $1 AND s.expires_at > $2`, h, ahora).
		Scan(&u.ID, &u.Correo, &u.Nombre)
	if errors.Is(err, pgx.ErrNoRows) {
		return Usuario{}, ErrSesionInvalida
	}
	return u, err
}

func (p Postgres) BorrarSesion(ctx context.Context, h []byte) error {
	_, err := p.Pool.Exec(ctx, `DELETE FROM sessions WHERE token_hash = $1`, h)
	return err
}

func (p Postgres) ContarFallos(ctx context.Context, correo string, desde time.Time) (int, error) {
	var n int
	err := p.Pool.QueryRow(ctx,
		`SELECT count(*) FROM login_failures WHERE email = $1 AND created_at >= $2`, correo, desde).Scan(&n)
	return n, err
}

// AnotarFallo guarda el intento y, de paso, limpia los de hace más de un día
// para que la tabla no crezca sin fin.
func (p Postgres) AnotarFallo(ctx context.Context, correo string, cuando time.Time) error {
	_, err := p.Pool.Exec(ctx, `INSERT INTO login_failures (email, created_at) VALUES ($1, $2)`, correo, cuando)
	if err != nil {
		return err
	}
	_, err = p.Pool.Exec(ctx, `DELETE FROM login_failures WHERE created_at < $1`, cuando.Add(-24*time.Hour))
	return err
}

func (p Postgres) BorrarFallos(ctx context.Context, correo string) error {
	_, err := p.Pool.Exec(ctx, `DELETE FROM login_failures WHERE email = $1`, correo)
	return err
}

func (p Postgres) Resumen(ctx context.Context, usuarioID string, hoy time.Time) (Resumen, error) {
	var r Resumen
	if err := p.Pool.QueryRow(ctx,
		`SELECT coalesce(sum(xp), 0) FROM progress WHERE user_id = $1::uuid AND status = 'completado'`,
		usuarioID).Scan(&r.XP); err != nil {
		return r, err
	}
	rows, err := p.Pool.Query(ctx,
		`SELECT DISTINCT (updated_at AT TIME ZONE 'UTC')::date FROM progress
		  WHERE user_id = $1::uuid AND status = 'completado' AND updated_at > $2`,
		usuarioID, hoy.AddDate(-1, 0, 0))
	if err != nil {
		return r, err
	}
	dias, err := pgx.CollectRows(rows, pgx.RowTo[time.Time])
	if err != nil {
		return r, err
	}
	r.Racha = racha(dias, hoy.UTC())
	return r, nil
}
