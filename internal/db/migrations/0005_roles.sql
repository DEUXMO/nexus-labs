-- Roles de cuenta: estudiante (por defecto) o administrador.
ALTER TABLE users
    ADD COLUMN role text NOT NULL DEFAULT 'estudiante'
        CHECK (role IN ('estudiante', 'administrador'));
