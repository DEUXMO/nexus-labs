-- El lenguaje que cada alumno escogió en un curso (hoy solo Programación: Python o JavaScript).
-- En el aula solo ve ese lenguaje. Lo usa internal/progreso (Lenguaje, GuardarLenguaje).
CREATE TABLE course_languages (
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    course     text        NOT NULL,
    language   text        NOT NULL CHECK (language IN ('py', 'js')),
    chosen_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, course)
);
