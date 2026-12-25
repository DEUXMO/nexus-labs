# Sesión 2026-12-25 — Rol de administrador al arrancar

- **Rama:** `seguridad/admin-al-arrancar` (desde `develop`). Pedido del dueño: ser administrador sin configurar Brevo.
- **Qué hace:** `ADMIN_DIRECTO_CORREO` + `ADMIN_DIRECTO_ANTES_DE` dan el rol al arrancar a una cuenta creada antes de esa fecha. El camino de `ADMIN_EMAILS` con el enlace por correo sigue igual.
- **Riesgo y freno:** este camino no demuestra de quién es el correo. Lo frenan dos cosas: solo quien controla Render pone las variables, y la fecha límite tiene que haber pasado ya, así que nadie puede registrarse a tiempo.
- **Decisión:** los registros no muestran el correo.
- **Cómo deshacerlo:** quitar las dos variables (el rol se quita en `/admin`) o revertir el PR. No hay migraciones.
