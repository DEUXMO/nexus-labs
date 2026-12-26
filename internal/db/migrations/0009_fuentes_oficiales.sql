-- La última versión que publicó cada fuente oficial (internal/fuentes) y la última que el administrador ya
-- revisó. Si found y seen son distintas, el panel avisa. Aquí no se guarda ni se cambia contenido de los retos.
CREATE TABLE source_checks (
    source   text        PRIMARY KEY CHECK (source ~ '^[a-z]{1,32}$'),
    seen     text        NOT NULL DEFAULT '',
    found    text        NOT NULL DEFAULT '',
    found_at timestamptz,
    tried_at timestamptz NOT NULL,
    read_at  timestamptz,
    failure  text        NOT NULL DEFAULT ''
);
