# Sesión 2026-12-11 — Rutas navegables

## Qué se pidió

Tras encender el aula en Render, el dueño vio que el logo llevaba a la portada pública, que la portada
seguía diciendo «Llega en la fase 2» y que las rutas no se podían pulsar. Pidió arreglarlo y dejar las
rutas preparadas. Decidió que los niveles queden **libres** (para probar); «en orden con candado» queda
como propuesta en `docs/README.md`.

## Qué se hizo

- **Logo:** con sesión lleva a `/inicio`; sin sesión, a la portada. Con sesión, el botón de la portada dice
  «Ir a tu inicio».
- **Estado de las rutas calculado** (`Server.rutas` en `routes.go`): «Disponible» si el interruptor `aula`
  está encendido y el curso tiene retos; si no, «Próximamente». Ya no hay textos fijos que se queden viejos.
- **Página de cada ruta** (`/rutas/{ruta}`, `ruta.go` + `templates/ruta.html`), para las 7:
  - Programación: los 18 niveles con su estado (hecho, en curso, sin empezar) y enlace al reto pendiente de
    cada nivel. Sin sesión se ven los niveles sin enlaces y el botón «Crear cuenta para empezar».
  - Las otras 6: «Próximamente» con cuántos niveles tendrán. Cuando llegue su curso, la página ya existe.
- En portada e inicio, toda la fila de cada ruta es un enlace a su página.

## Cómo se organizan los cursos (explicado al dueño)

Cada curso = **contenido** (`internal/contenido/<curso>/`, un JSON por nivel) + **entorno de práctica**
(`static/entornos/<nombre>/`, caja aislada con su interruptor `entorno-<nombre>` y sus pruebas). Lo común
(cuentas, aula, XP, racha, avance, página de ruta) lo comparten todos.

## Probado

- `make check`; `ruta_test.go` (cálculo por nivel, página con y sin sesión, aula apagada, logo, enlaces).
- Prueba de pantalla en Chromium, Firefox y WebKit con los pasos nuevos (fila pulsable, logo, nivel 18
  abierto libre, ruta «Próximamente»).
- `make metricas` con la página nueva: dentro del presupuesto, sin fallos de accesibilidad.

## Firefox en CI

- «avisa del correo mal escrito» miraba la página anterior al envío: ahora espera la respuesta del servidor.
- Al salir del aula, Firefox anota `NS_BINDING_ABORTED` (descarga del editor cancelada): se comprueban los
  errores del aula antes de salir y, al navegar, solo se ignora esa cancelación.
- El robot de Firefox a veces no ve ni empezar una navegación (`waiting until "commit"`). `ir()` reintenta
  una vez solo en Firefox y lo anota en el registro («se reintenta una vez»).
