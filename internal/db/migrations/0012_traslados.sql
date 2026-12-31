-- Avance traído de la versión anterior (interruptor «migracion-v1», internal/progreso). Los retos van a progress como
-- los demás; aquí solo queda cuándo se trajeron y cuántos, para decírselo al alumno y al panel.
CREATE TABLE progress_imports (
    id           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    imported_at  timestamptz NOT NULL,
    programming  integer     NOT NULL CHECK (programming >= 0),
    docker       integer     NOT NULL CHECK (docker >= 0),
    CHECK (programming + docker > 0)
);
CREATE INDEX progress_imports_user ON progress_imports (user_id, imported_at DESC);
