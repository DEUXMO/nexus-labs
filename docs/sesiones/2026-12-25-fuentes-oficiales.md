# 2026-12-25 · Fuentes oficiales: solo avisar (Etapa 15)

El dueño eligió que el servidor **solo avise**: sin IA, sin clave de pago y sin redactar propuestas.

- **Qué hace:** una vez por semana mira qué versión publican Python, TypeScript, Node.js, PostgreSQL, Git, GNU coreutils, Docker y OWASP Top 10. Si hay una nueva, sale en `/admin/fuentes` y en el resumen de `/admin`, con un enlace a las novedades y el botón «Ya lo revisé», que queda en el registro.
- **Por qué la versión y no la página entera:** una página cambia casi cada semana por detalles. Avisaría siempre y nadie le haría caso.
- **La primera lectura** es el punto de partida: no avisa.
- **Si una fuente no responde,** lo dice, se puede reintentar y el servidor lo intenta solo al día siguiente. El aula no depende de esto.
- **Plan gratis de Render:** el servidor se duerme sin visitas. Si le tocaba revisar dormido, lo hace al despertar.
- **Seguridad:** las direcciones están fijas en el código, van por `https`, no siguen redirecciones a otro sitio y tienen límite de tiempo y tamaño. No se envía ningún dato de alumnos.

## Diferencias con la maqueta, a propósito

- No hay «Hoy en el aula / Propuesta», ni «Integrar en borrador», ni pestañas: nada redacta esas propuestas.
- La ruta Web vigila Node.js. HTML y CSS no publican versiones.
- Python y PostgreSQL se leen de la lista oficial de imágenes de Docker, que dice cuál es la última estable en un archivo pequeño.

## Añadir una fuente

Una entrada en `internal/fuentes/lista.go` y su trozo de ejemplo en `fuentes_test.go`.

## De paso: Firefox y WebKit a la vez

La prueba de pantalla en esos dos motores se cancelaba al llegar a 12 minutos, sin ningún fallo: cada lenguaje nuevo la alarga. Ahora cada motor corre en su propio trabajo, con las mismas comprobaciones. «Pantallas en Firefox y WebKit» sigue siendo el resultado que se exige.

**Cómo deshacerlo:** revertir el PR. La tabla `source_checks` puede quedarse.
