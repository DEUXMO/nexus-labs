# Sesión 2026-12-31 · El CSS y el JS viajan comprimidos

## Qué se hizo
- El CSS y el JS de todas las páginas salen con gzip, igual que ya salían los entornos. Lo pedía el encargo de las 4 rutas antes de programar Redes: `/inicio` medía 190 KB de un límite de 200.
- Se comprime desde 2 KB; antes, desde 32 KB y solo dentro de `static/entornos/`. Cada archivo se comprime una vez y queda en memoria.
- La máquina de Git (`imagen-git-1.0.0`) ya se guarda un año en el navegador. La regla no reconocía nombres de varias palabras y se volvía a pedir a los 5 minutos.

## Medido
- `app.css`: de 83.869 a unos 15.400 bytes. `aula.js`: de 42.713 a unos 11.300.
- El peso de cada página sale en la tabla de métricas del PR.

## Sin comprobar
- Si Render ya comprimía por su cuenta. Si lo hacía, el estudiante notará poca diferencia en línea; el límite de las pruebas mide el servidor sin Render delante.
