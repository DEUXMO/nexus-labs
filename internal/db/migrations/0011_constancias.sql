-- Constancias de ruta completada (interruptor «constancias», internal/constancias). Guardan lo que había en la ruta
-- el día que se emitieron: si después se añaden niveles, siguen valiendo. El nombre no se copia: sale de la cuenta.
CREATE TABLE certificates (
    folio      text        PRIMARY KEY CHECK (folio ~ '^NL-[0-9]{4}-[A-Z]{2,5}-[0-9A-Z]{4}-[0-9A-Z]{4}$'),
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    course     text        NOT NULL,
    track      text        NOT NULL,             -- 'base', 'sql' o el lenguaje o motor con niveles propios
    language   text        NOT NULL DEFAULT '',  -- con qué lenguaje se hizo; '' si la ruta no lo tiene
    levels     integer     NOT NULL CHECK (levels > 0),
    challenges integer     NOT NULL CHECK (challenges > 0),
    issued_at  timestamptz NOT NULL,
    UNIQUE (user_id, course, track)
);

-- Quién deja que se comprueben sus folios desde fuera. Sin fila, son privadas.
CREATE TABLE certificate_sharing (
    user_id    uuid        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    public     boolean     NOT NULL,
    changed_at timestamptz NOT NULL
);
