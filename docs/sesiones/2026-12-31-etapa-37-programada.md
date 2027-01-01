# Sesión 2026-12-31 · Etapa 37 programada: ruta Pruebas y Calidad (QA)

## Qué se hizo
- Ruta 09 `qa` con 10 niveles y 40 retos (`internal/contenido/qa/`), en su propia carpeta.
- Aula nueva (`internal/web/static/entornos/qa/`): pytest 9.2.0 y coverage 7.18.1 de verdad, sobre el Python que ya usa Programación.
- Un reto aprueba solo si las pruebas pasan con el programa bueno **y** fallan con cada copia defectuosa. Si algo se escapa, el aula enseña el cambio y dice qué caso falta.
- Color, icono, radar de 9 ejes (preparado hasta 12), portada, inicio, guía rápida y tarjeta del motor en el panel.
- Interruptor `entorno-qa`, apagado. Falta añadirlo a `FLAGS` del servidor para abrir la ruta.

## Diferencias con la maqueta, y por qué
- **Cobertura:** la maqueta marca la línea 5 como rama a medias. coverage mide otra cosa: con esas pruebas la rama que falta es la de la línea 3. El aula enseña lo que mide la herramienta (5 de 6 líneas, 3 de 4 ramas: los porcentajes sí coinciden).
- **QA-2 no usa `pytest.raises`:** se enseña en QA-4.
- **Descarga:** la maqueta dice 2,07 MB, que son solo los paquetes de prueba. La primera vez también baja Python: 8,4 MB en total.
- **Defectos del aprobado:** «Negativo sin error» no era lo que hacía el cambio de `<` a `<=`; se llama «Cero rechazado». El defecto del socio quita `or socio`, porque al cambiar `or` por `and` ya lo notaba la prueba de una compra grande.
- **Mutación:** el ejemplo de la maqueta no podía pasar si `test_total_cero` comprobaba 12000. En el reto, esa prueba solo llama a la función, y por eso se escapa `return 12000 → return 0`.
- **Marco del aula:** guía, botones y XP (10 por reto) son los del aula de siempre, no los dibujados.
- **QA-9:** la API es un módulo de Python y la página se revisa leyendo su HTML. No hay un navegador dentro del navegador.

## Probado
- `node tests/entornos/qa/probar.cjs`: 40 retos, 430 comprobaciones.
- `go vet ./...` y `go test ./...`.
- Pantallas en Chrome, Firefox y WebKit: en la CI del PR (bloque `qa-` de `tests/ui/smoke.mjs`).

## Sin probar
- Un teléfono real, sobre todo la primera descarga y la memoria en un Android de gama baja.
- Un lector de pantalla real.

## Pendiente, fuera de este PR
- Comprimir el CSS y el JS de la web (gzip), que el encargo de las 4 rutas pedía antes de esta: la página de inicio queda cerca de su límite de peso. Conviene hacerlo antes de Redes.
- El número `010` de la portada, antes de la ruta 10.
- Etapas 38 (Redes), 39 (Nube) y 40 (IA): cada una en su propio PR, después de esta.
