-- Entrar con Google (interruptor «oauth-google», internal/cuentas/google.go). Una fila por cuenta vinculada.
-- Una cuenta creada con Google no tiene contraseña: su users.password_hash es ''. Puede crear una en «Mi cuenta».
CREATE TABLE google_accounts (
    user_id    uuid        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    subject    text        NOT NULL UNIQUE,        -- identificador fijo que da Google; el correo puede cambiar
    email      text        NOT NULL,               -- el que tenía en Google al vincularse, para mostrarlo
    registered boolean     NOT NULL DEFAULT false, -- la cuenta nació con Google (si no, se vinculó con su contraseña)
    linked_at  timestamptz NOT NULL
);
