-- El registro del panel también anota los cambios de rol: «cuenta:administrador» en key y, en subject, el
-- nombre de la cuenta cambiada (copiado, para que la línea se entienda aunque la cuenta se borre).
-- En rutas y lenguajes subject queda vacío.
ALTER TABLE admin_activity ADD COLUMN subject text NOT NULL DEFAULT '';
