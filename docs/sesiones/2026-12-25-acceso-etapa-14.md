# Sesión 2026-12-25 — Portada, Entrar, Crear cuenta y barra de avance (Etapa 14)

- **Rama:** `feat/etapa-14-acceso` (desde `develop`). Maquetas: `docs/diseno/14-flujo-acceso-desde-portada/`. Recuperar y Elegir lenguaje ya estaban.
- **Portada:** mini-aula de muestra (`portada.js`; no ejecuta código ni guarda nada), las 7 rutas en tarjetas y un solo botón principal.
- **Entrar y Crear cuenta:** mismas dos columnas, tarjeta con lo hecho en la prueba, regla de la contraseña en vivo y aviso de correo ya usado con enlaces.
- **Aula:** la barra de avance sustituye a los puntos en todas las rutas; el marcador se desliza al superar el reto.
- **Direcciones cortas:** `/empezar` y `/prueba` llevan a la pantalla que toca. La prueba sigue en `/aula/programacion`.
- **Contenido:** en `LOG-1.1.3` la variable `curso` pasa a `ruta`. Lo que alguien tenía escrito con `curso` sigue aprobando.
- **Diferencias con la maqueta, a propósito:**
  - Se enseñan todos los lenguajes publicados y 19 niveles, no 2 y 18.
  - No se dice «en 30 segundos» ni «en la nube».
  - Con el nivel completo, «Volver» lleva a la portada: el aula de prueba devolvería aquí mismo.
  - Se adapta a 390 px con lo que había, sin maqueta de móvil.
- **Falta:** comparar «Tu programa mostró / Se esperaba» cuando el reto falla. Cambia el comprobador, y va con el aula de la Etapa 16.
- **Cómo deshacerlo:** revertir el PR. No cambia la base de datos.
