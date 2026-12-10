-- Intentos fallidos de entrar. Sirven para frenar a quien prueba contraseñas a ciegas:
-- con 5 fallos en 15 minutos para un mismo correo, el botón Entrar se bloquea un rato.
-- Solo se guarda el correo (en minúsculas) y la hora; nunca la contraseña probada.
CREATE TABLE login_failures (
    email      text        NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_failures_email_idx ON login_failures (email, created_at);
