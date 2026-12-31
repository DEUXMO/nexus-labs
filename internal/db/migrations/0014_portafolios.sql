-- Portafolio público (interruptor «portafolio-publico», internal/portafolio). Sin fila, la cuenta no tiene: es privada.
CREATE TABLE portfolios (
    user_id           uuid        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    alias             text        NOT NULL UNIQUE CHECK (alias ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
    headline          text        NOT NULL DEFAULT '' CHECK (char_length(headline) <= 80),
    public_enabled    boolean     NOT NULL DEFAULT false,
    show_radar        boolean     NOT NULL DEFAULT true,
    show_certificates boolean     NOT NULL DEFAULT true,
    show_projects     boolean     NOT NULL DEFAULT true,
    show_streak       boolean     NOT NULL DEFAULT true,
    hidden            boolean     NOT NULL DEFAULT false, -- lo ocultó un administrador; el alumno no puede quitarlo
    changed_at        timestamptz NOT NULL
);
