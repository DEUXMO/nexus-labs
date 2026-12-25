-- Lo que el administrador muestra u oculta desde /admin: rutas («ruta:web») y lenguajes de una ruta
-- («lenguaje:programacion/cob»). Sin fila, vale lo de fábrica (internal/web/visibles.go): esta migración
-- no cambia nada de lo que ya se ve. Lo usa solo internal/ajustes.
CREATE TABLE site_visibility (
    key        text        PRIMARY KEY CHECK (key ~ '^(ruta:[a-z]{1,32}|lenguaje:[a-z]{1,32}/[a-z][a-z0-9]{0,15})$'),
    enabled    boolean     NOT NULL,
    changed_at timestamptz NOT NULL DEFAULT now()
);

-- Registro de actividad del panel: quién, qué y cuándo. El nombre se copia para que la línea se
-- entienda aunque la cuenta se borre o cambie de nombre.
CREATE TABLE admin_activity (
    id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    happened_at timestamptz NOT NULL DEFAULT now(),
    user_id     uuid        REFERENCES users (id) ON DELETE SET NULL,
    user_name   text        NOT NULL,
    key         text        NOT NULL,
    enabled     boolean     NOT NULL
);
CREATE INDEX admin_activity_happened_idx ON admin_activity (happened_at DESC, id DESC);
