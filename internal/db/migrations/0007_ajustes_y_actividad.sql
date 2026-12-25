-- Lo que el administrador enciende o apaga desde el panel (rutas y lenguajes) y el registro de quién lo hizo.
-- Una ruta sin fila está encendida. Un lenguaje sin fila está apagado: los nuevos llegan así hasta que el
-- administrador los active. Los que ya se ofrecían al crear esta tabla quedan encendidos.
CREATE TABLE admin_settings (
    key        text        PRIMARY KEY CHECK (key ~ '^(ruta:[a-z0-9-]+|lenguaje:[a-z0-9-]+/[a-z0-9]+)$'),
    enabled    boolean     NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO admin_settings (key, enabled) VALUES
    ('lenguaje:programacion/py', true),
    ('lenguaje:programacion/js', true),
    ('lenguaje:programacion/cob', true),
    ('lenguaje:programacion/asm', true),
    ('lenguaje:programacion/c', true),
    ('lenguaje:programacion/lua', true),
    ('lenguaje:programacion/pro', true);

-- Quién, qué y cuándo. El nombre se copia: el registro se entiende aunque la cuenta cambie o se borre.
CREATE TABLE admin_activity (
    id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    happened_at timestamptz NOT NULL DEFAULT now(),
    actor_id   uuid        REFERENCES users (id) ON DELETE SET NULL,
    actor_name text        NOT NULL,
    kind       text        NOT NULL CHECK (kind IN ('rutas', 'lenguajes', 'cuentas')),
    action     text        NOT NULL,
    target     text        NOT NULL
);
CREATE INDEX admin_activity_when_idx ON admin_activity (happened_at DESC, id DESC);
