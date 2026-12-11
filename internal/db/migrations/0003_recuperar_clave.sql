-- Enlaces para crear una contraseña nueva («¿Olvidaste tu contraseña?»).
-- En el correo va un código aleatorio; aquí solo su hash (SHA-256), como con las sesiones.
-- Cada enlace sirve una vez (used_at) y caduca (expires_at). Las filas usadas se conservan un día
-- para poder limitar cuántos correos se piden por hora.
CREATE TABLE password_resets (
    token_hash bytea       PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    used_at    timestamptz
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id, created_at);
