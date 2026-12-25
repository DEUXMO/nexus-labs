-- Más lenguajes en Programación (el primero, COBOL). Antes solo cabían 'py' y 'js', y cada lenguaje nuevo
-- habría pedido otra migración. La lista de los que se ofrecen vive en internal/contenido; aquí solo se
-- exige un identificador corto. No cambia ninguna fila.
ALTER TABLE course_languages DROP CONSTRAINT course_languages_language_check;
ALTER TABLE course_languages ADD CONSTRAINT course_languages_language_check
    CHECK (language ~ '^[a-z][a-z0-9]{0,15}$');
