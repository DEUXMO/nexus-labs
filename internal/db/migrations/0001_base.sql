-- Tablas base. Se aplican una sola vez y en orden; nunca se edita una migración ya publicada:
-- para cambiar algo se crea 0002_..., 0003_..., etc.

CREATE TABLE users (
    id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    email         text        NOT NULL,
    display_name  text        NOT NULL,
    password_hash text        NOT NULL,          -- argon2id, nunca la contraseña
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_lower CHECK (email = lower(email))
);
CREATE UNIQUE INDEX users_email_key ON users (email);

-- Sesiones: en la cookie va un token aleatorio; aquí solo su hash (SHA-256).
CREATE TABLE sessions (
    token_hash bytea       PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

-- Progreso por reto. lesson_id conserva los IDs de la app anterior (LOG-1, DOCK-3...).
CREATE TABLE progress (
    user_id      uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    lesson_id    text        NOT NULL,
    status       text        NOT NULL DEFAULT 'en_curso'
                             CHECK (status IN ('en_curso', 'completado')),
    xp           integer     NOT NULL DEFAULT 0 CHECK (xp >= 0),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, lesson_id)
);
