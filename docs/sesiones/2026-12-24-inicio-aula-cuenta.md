# Sesión 2026-12-24 — Inicio, aula y cuenta (entrega 2 de 3)

- **Rama:** `feat/inicio-aula-cuenta` (desde `develop`). Maquetas aprobadas en `docs/diseno/12-academia-clara-pc/`.
- **Inicio:** racha y XP una sola vez, niveles de la parte donde sigue el alumno y sus rutas. Salen los filtros, el buscador, la columna lateral y `inicio.js`.
- **Aula:** un punto por reto en vez de la franja por temas; sin las etiquetas Base, Trampa y Caso real, sin explorador y sin botón de tema (se respeta el elegido). Ejecutar y Comprobar pasan abajo, junto a lo que muestra el programa.
- **Hallazgo:** con los botones fijos abajo, en una ventana de 850 px tapaban la salida del programa. Ahora la tarjeta del editor cabe entera en la pantalla (revisado a 1366 × 680).
- **Cuenta:** nuevo «Cambiar el nombre» (`POST /cuenta/nombre`). Solo actualiza `users.display_name`; no hay migración. «Cerrar sesión» queda solo en Mi cuenta.
- **Entrar y recuperar:** pantallas nuevas; las reglas de seguridad no cambian. El correo se muestra tapado y la respuesta sigue siendo igual haya cuenta o no.
- **Pendiente:** la prueba sin cuenta (entrega 3). Hasta entonces, Entrar invita a crear cuenta.
- **Cómo deshacerlo:** revertir el PR. Los nombres ya cambiados se conservan y siguen siendo válidos.
