# Sesión 2026-12-25 — Textos corregidos de Web

- **Rama:** `fix/textos-web` (desde `develop`). El dueño pidió corregir los ocho puntos, recibió los textos y aprobó abrir el PR.
- **Problema:** al comparar los 8 niveles con la documentación oficial (MDN, IANA, RFC 9457 y Stripe) aparecieron ocho puntos equivocados o viejos.
- **Qué cambia:**
  - `WEB-8.2.1`: explica cómo se firma un aviso de verdad y avisa que `hmacValid` es una simplificación de la práctica.
  - `WEB-3.2.1`: ya no dice que detecta fallos de red; explica dónde se atrapan.
  - `WEB-4.3.1`: los códigos 4xx avisan de un problema en la petición, no solo en los datos.
  - `WEB-1.3.1`: son dos columnas iguales, no una rejilla adaptable.
  - `WEB-2.2.1`: el campo del correo tiene su `<label>`, y la tarea avisa que «Enviar» no responde en la vista previa.
  - Guía rápida de la API: sale `PUT`, que el simulador rechaza con 405, y entra `GET /api/v1/health`.
  - `WEB-7`: RFC 7807 pasa a RFC 9457, que lo reemplazó en 2023.
  - Simulador de API: el 422 se llama «Unprocessable Content», su nombre oficial.
- **Qué no cambia:** ningún id ni la solución de ningún reto.
- **Límite conocido:** «Enviar» sigue sin funcionar en la vista previa. Haría falta el permiso `allow-forms` en la caja aislada, que es un cambio de seguridad aparte.
- **Cómo deshacerlo:** revertir el PR. No hay migraciones.
