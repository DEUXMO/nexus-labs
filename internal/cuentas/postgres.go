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

func (p Postgres) CrearUsuario(ctx context.Context, correo, nombre, hash, rol string) (Usuario, error) {
	if rol == "" {
		rol = RolEstudiante
	}
	u := Usuario{Correo: correo, Nombre: nombre, Rol: rol}
	err := p.Pool.QueryRow(ctx,
		`INSERT INTO users (email, display_name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id::text, role, created_at`,
		correo, nombre, hash, rol).Scan(&u.ID, &u.Rol, &u.CreadoEn)
	if repetido(err) {
		return Usuario{}, ErrCorreoUsado
	}
	return u, err
}

// repetido: violación de UNIQUE.
func repetido(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func (p Postgres) UsuarioPorCorreo(ctx context.Context, correo string) (Usuario, string, error) {
	var u Usuario
	var hash string
	err := p.Pool.QueryRow(ctx,
		`SELECT id::text, email, display_name, role, created_at, password_hash FROM users WHERE email = $1`, correo).
		Scan(&u.ID, &u.Correo, &u.Nombre, &u.Rol, &u.CreadoEn, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return Usuario{}, "", ErrUsuarioNoExiste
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
		`SELECT u.id::text, u.email, u.display_name, u.role, u.created_at
		   FROM sessions s JOIN users u ON u.id = s.user_id
		  WHERE s.token_hash = $1 AND s.expires_at > $2`, h, ahora).
		Scan(&u.ID, &u.Correo, &u.Nombre, &u.Rol, &u.CreadoEn)
	if errors.Is(err, pgx.ErrNoRows) {
		return Usuario{}, ErrSesionInvalida
	}
	return u, err
}

func (p Postgres) BorrarSesion(ctx context.Context, h []byte) error {
	_, err := p.Pool.Exec(ctx, `DELETE FROM sessions WHERE token_hash = $1`, h)
	return err
}

func (p Postgres) ListarUsuarios(ctx context.Context) ([]Usuario, error) {
	rows, err := p.Pool.Query(ctx,
		`SELECT id::text, email, display_name, role, created_at FROM users ORDER BY created_at ASC, email ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Usuario
	for rows.Next() {
		var u Usuario
		if err := rows.Scan(&u.ID, &u.Correo, &u.Nombre, &u.Rol, &u.CreadoEn); err != nil {
			return nil, err
		}
		out = append(out, u)
	}
	return out, rows.Err()
}

// candadoRoles identifica el candado de PostgreSQL que ordena los cambios de rol.
const candadoRoles = 7_305_001

// CambiarRol hace los cambios de rol de uno en uno: sin el candado, dos administradores que se quitan
// el rol a la vez se cuentan mutuamente y la academia se queda sin ninguno.
func (p Postgres) CambiarRol(ctx context.Context, usuarioID, rol string) error {
	if !RolValido(rol) {
		return ErrRolInvalido
	}
	tx, err := p.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, int64(candadoRoles)); err != nil {
		return err
	}
	var actual string
	err = tx.QueryRow(ctx, `SELECT role FROM users WHERE id = $1::uuid FOR UPDATE`, usuarioID).Scan(&actual)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "22P02" { // uuid inválido
		return ErrUsuarioNoExiste
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrUsuarioNoExiste
	}
	if err != nil {
		return err
	}
	if actual == RolAdministrador && rol == RolEstudiante {
		var admins int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM users WHERE role = 'administrador'`).Scan(&admins); err != nil {
			return err
		}
		if admins <= 1 {
			return ErrUltimoAdmin
		}
	}
	if actual != rol {
		if _, err := tx.Exec(ctx, `UPDATE users SET role = $2 WHERE id = $1::uuid`, usuarioID, rol); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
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

// CrearRecuperacion guarda el enlace y limpia los de hace más de un día.
func (p Postgres) CrearRecuperacion(ctx context.Context, h []byte, usuarioID string, creada, vence time.Time) error {
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES ($1, $2::uuid, $3, $4)`,
		h, usuarioID, creada, vence)
	if err != nil {
		return err
	}
	_, err = p.Pool.Exec(ctx, `DELETE FROM password_resets WHERE created_at < $1`, creada.Add(-24*time.Hour))
	return err
}

func (p Postgres) ContarRecuperaciones(ctx context.Context, usuarioID string, desde time.Time) (int, error) {
	var n int
	err := p.Pool.QueryRow(ctx,
		`SELECT count(*) FROM password_resets WHERE user_id = $1::uuid AND created_at >= $2`, usuarioID, desde).Scan(&n)
	return n, err
}

func (p Postgres) RecuperacionValida(ctx context.Context, h []byte, ahora time.Time) (bool, error) {
	var ok bool
	err := p.Pool.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2)`,
		h, ahora).Scan(&ok)
	return ok, err
}

// CambiarClaveConEnlace lo hace todo en una transacción: si dos pestañas usan el mismo enlace a la
// vez, solo una lo consigue (la otra ve used_at ya puesto).
func (p Postgres) CambiarClaveConEnlace(ctx context.Context, h []byte, hash string, ahora time.Time) (Usuario, error) {
	tx, err := p.Pool.Begin(ctx)
	if err != nil {
		return Usuario{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	var id string
	err = tx.QueryRow(ctx,
		`UPDATE password_resets SET used_at = $2
		  WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2
		  RETURNING user_id::text`, h, ahora).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Usuario{}, ErrEnlaceInvalido
	}
	if err != nil {
		return Usuario{}, err
	}
	u := Usuario{ID: id}
	if err := tx.QueryRow(ctx,
		`UPDATE users SET password_hash = $2 WHERE id = $1::uuid RETURNING email, display_name, role, created_at`, id, hash).
		Scan(&u.Correo, &u.Nombre, &u.Rol, &u.CreadoEn); err != nil {
		return Usuario{}, err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM sessions WHERE user_id = $1::uuid`, id); err != nil {
		return Usuario{}, err
	}
	if _, err := tx.Exec(ctx,
		`UPDATE password_resets SET used_at = $2 WHERE user_id = $1::uuid AND used_at IS NULL`, id, ahora); err != nil {
		return Usuario{}, err
	}
	return u, tx.Commit(ctx)
}

// CambiarNombre solo toca el nombre de esa cuenta.
func (p Postgres) CambiarNombre(ctx context.Context, usuarioID, nombre string) error {
	tag, err := p.Pool.Exec(ctx, `UPDATE users SET display_name = $2 WHERE id = $1::uuid`, usuarioID, nombre)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrUsuarioNoExiste
	}
	return err
}

// CambiarClave: contraseña nueva, fuera las demás sesiones y los enlaces pendientes, en una transacción.
func (p Postgres) CambiarClave(ctx context.Context, usuarioID, hash string, conservar []byte, ahora time.Time) error {
	tx, err := p.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	tag, err := tx.Exec(ctx, `UPDATE users SET password_hash = $2 WHERE id = $1::uuid`, usuarioID, hash)
	if err != nil {
		return err
	}
	if tag.RowsAffected() != 1 {
		return errUsuarioNoExiste
	}
	if _, err := tx.Exec(ctx,
		`DELETE FROM sessions WHERE user_id = $1::uuid AND token_hash <> $2`, usuarioID, conservar); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx,
		`UPDATE password_resets SET used_at = $2 WHERE user_id = $1::uuid AND used_at IS NULL`, usuarioID, ahora); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (p Postgres) UsuarioPorID(ctx context.Context, usuarioID string) (Usuario, error) {
	var u Usuario
	err := p.Pool.QueryRow(ctx,
		`SELECT id::text, email, display_name, role, created_at FROM users WHERE id = $1::uuid`, usuarioID).
		Scan(&u.ID, &u.Correo, &u.Nombre, &u.Rol, &u.CreadoEn)
	if errors.Is(err, pgx.ErrNoRows) {
		return Usuario{}, ErrUsuarioNoExiste
	}
	return u, err
}

func (p Postgres) UsuarioPorGoogle(ctx context.Context, sujeto string) (Usuario, error) {
	var u Usuario
	err := p.Pool.QueryRow(ctx,
		`SELECT u.id::text, u.email, u.display_name, u.role, u.created_at
		   FROM google_accounts g JOIN users u ON u.id = g.user_id WHERE g.subject = $1`, sujeto).
		Scan(&u.ID, &u.Correo, &u.Nombre, &u.Rol, &u.CreadoEn)
	if errors.Is(err, pgx.ErrNoRows) {
		return Usuario{}, ErrUsuarioNoExiste
	}
	return u, err
}

// CrearUsuarioGoogle: la cuenta y su vínculo en una sola orden, así no queda una a medias.
func (p Postgres) CrearUsuarioGoogle(ctx context.Context, nombre string, g CuentaGoogle) (Usuario, error) {
	u := Usuario{Correo: g.Correo, Nombre: nombre}
	err := p.Pool.QueryRow(ctx,
		`WITH nueva AS (INSERT INTO users (email, display_name, password_hash, role) VALUES ($1, $2, '', $3) RETURNING id, role, created_at),
		      vinculo AS (INSERT INTO google_accounts (user_id, subject, email, registered, linked_at) SELECT id, $4, $1, $5, $6 FROM nueva)
		 SELECT id::text, role, created_at FROM nueva`,
		g.Correo, nombre, RolEstudiante, g.Sujeto, g.Registro, g.VinculadaEn).Scan(&u.ID, &u.Rol, &u.CreadoEn)
	if repetido(err) {
		return Usuario{}, ErrCorreoUsado
	}
	return u, err
}

func (p Postgres) VincularGoogle(ctx context.Context, usuarioID string, g CuentaGoogle) error {
	_, err := p.Pool.Exec(ctx,
		`INSERT INTO google_accounts (user_id, subject, email, registered, linked_at) VALUES ($1::uuid, $2, $3, $4, $5)`,
		usuarioID, g.Sujeto, g.Correo, g.Registro, g.VinculadaEn)
	if repetido(err) {
		return ErrGoogleUsado
	}
	return err
}

func (p Postgres) GoogleDe(ctx context.Context, usuarioID string) (*CuentaGoogle, error) {
	var g CuentaGoogle
	err := p.Pool.QueryRow(ctx,
		`SELECT subject, email, registered, linked_at FROM google_accounts WHERE user_id = $1::uuid`, usuarioID).
		Scan(&g.Sujeto, &g.Correo, &g.Registro, &g.VinculadaEn)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &g, err
}

// DesvincularGoogle mira la contraseña en la misma orden que borra.
func (p Postgres) DesvincularGoogle(ctx context.Context, usuarioID string) error {
	var conClave bool
	err := p.Pool.QueryRow(ctx,
		`WITH u AS (SELECT id, password_hash <> '' AS con_clave FROM users WHERE id = $1::uuid),
		      b AS (DELETE FROM google_accounts g USING u WHERE g.user_id = u.id AND u.con_clave)
		 SELECT con_clave FROM u`, usuarioID).Scan(&conClave)
	if err == nil && !conClave {
		return ErrSinClave
	}
	return err
}

func (p Postgres) ResumenGoogle(ctx context.Context, recientes int) (ResumenGoogle, error) {
	var r ResumenGoogle
	if err := p.Pool.QueryRow(ctx,
		`SELECT count(g.user_id), count(*) - count(g.user_id) FROM users u LEFT JOIN google_accounts g ON g.user_id = u.id`).
		Scan(&r.Con, &r.Sin); err != nil {
		return r, err
	}
	filas, err := p.Pool.Query(ctx,
		`SELECT u.display_name, g.registered, u.password_hash <> '', g.linked_at
		   FROM google_accounts g JOIN users u ON u.id = g.user_id ORDER BY g.linked_at DESC LIMIT $1`, recientes)
	if err != nil {
		return r, err
	}
	r.Recientes, err = pgx.CollectRows(filas, pgx.RowToStructByPos[VinculoReciente])
	return r, err
}
