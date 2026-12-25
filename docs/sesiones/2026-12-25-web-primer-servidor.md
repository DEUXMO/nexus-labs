# Sesión 2026-12-25 — Nivel nuevo de Web: Tu primer servidor

- **Rama:** `feat/web-primer-servidor` (desde `develop`). El dueño pidió el nivel, recibió los textos y aprobó abrir el PR.
- **Problema:** la parte se llama Backend, pero en ningún reto se escribía código de servidor: solo se enviaban peticiones.
- **Qué cambia:** nivel `WEB-9` con cuatro retos en el Taller Web. El alumno completa `responder(peticion)`:
  - `WEB-9.1.1`: responde 200 con la lista de productos.
  - `WEB-9.2.1`: responde 404 en las rutas que no existen.
  - `WEB-9.3.1`: rechaza con 400 los datos incompletos o malos.
  - `WEB-9.4.1`: crea el producto con su id y responde 201.
- **Dónde va:** después de `WEB-4` y antes de `WEB-5`. Conserva un id nuevo (`WEB-9`) para no cambiar los publicados.
- **Cómo corrige:** le envía peticiones a la función del alumno y mira qué contesta, dentro de la misma caja aislada.
- **Efecto visible:** Web pasa de 8 a 9 niveles y de 32 a 36 retos. Quien ya terminó la ruta la verá con un nivel pendiente.
- **Límite conocido:** el servidor es una función que corre en el navegador; el texto del primer reto lo explica.
- **Cómo deshacerlo:** revertir el PR. No hay migraciones.
