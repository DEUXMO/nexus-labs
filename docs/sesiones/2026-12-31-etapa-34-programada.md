# 2026-12-31 · Etapa 34 programada: Laboratorio de Seguridad con mapa, evidencias y CVSS

Maquetas: `docs/diseno/34-ciberseguridad/`. Los 64 retos y su corrección no cambian. Los paneles viven en `entornos/seguridad/paneles.js`: enseñan lo que ya pasó en la consola, no ejecutan nada y no cuentan para aprobar.

## Qué hay de nuevo

- **Mapa de red:** tu consola, el objetivo y lo que queda fuera del alcance. Si un comando apunta fuera, dice qué destino se bloqueó. El puerto 8080 solo sale cuando el estudiante ya lo encontró, y cambia al cerrarlo con `ufw`.
- **Evidencias:** los archivos que ya se abrieron con `cat` o se filtraron, para releerlos sin perder la consola. En los registros se marcan los accesos fallidos y los aceptados.
- **CVSS 3.1** (solo en `SEG-16`): ocho opciones en palabras simples, la nota al momento y un botón que escribe el comando en la consola.
- **Pestañas en PC** para pasar de la consola a los paneles. En el teléfono, las mismas y el mapa dentro de Kill Chain.

## Diferencias a propósito con la maqueta

- **Los archivos sin abrir salen, pero no se leen:** abrirlos con `cat` es lo que se practica.
- **Sin la frase «5 intentos fallidos en 18 segundos» ni la tarjeta del cortafuegos:** darían el hallazgo hecho.
- **Sin panel de reporte:** el comando `reporte` ya lo escribe en la consola.
- **Mapa en HTML y no en SVG:** el texto no se encoge en el teléfono.
- **`SEG-3` y `SEG-11` no pasan a Linux real:** sus correcciones están hechas para el simulador; moverlos es rehacer 8 retos, no una mejora visual. `SEG-19` (Linux) y `SEG-20` (Python) ya usan esos entornos.
