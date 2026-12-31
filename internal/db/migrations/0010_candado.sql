-- Niveles en orden (interruptor «progresion-guiada»): el panel guarda también si el candado está puesto, en
-- general («candado:todas») y en cada ruta («candado:web»). Solo se amplía lo que se admite: no cambia ninguna fila.
ALTER TABLE site_visibility DROP CONSTRAINT site_visibility_key_check;
ALTER TABLE site_visibility ADD CONSTRAINT site_visibility_key_check
    CHECK (key ~ '^((ruta|candado):[a-z]{1,32}|lenguaje:[a-z]{1,32}/[a-z][a-z0-9]{0,15})$');
