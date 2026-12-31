# 2026-12-31 · Rutas como paquetes, paso 1: una ficha por ruta

Decisión del dueño: cada ruta vive en su carpeta y la parte web la lee sola. Se hace en siete pasos, cada uno con su PR a `develop`.

- **Qué cambió:** `indice.json` de las ocho rutas gana `resumen`, `orden`, `interruptor`, `prefijos` y, si lo tiene, `motor_real`. Los lee `internal/contenido/ficha.go`.
- **Qué lo protege:** `contenido.Cargar` falla si a una ruta le falta algo, si dos comparten orden o prefijo, o si un nivel usa un prefijo que su ficha no declara. Así un ID nunca cambia de ruta por descuido.
- **Sin cambio visible:** la parte web sigue usando sus listas. `internal/web/fichas_test.go` comprueba que dicen lo mismo hasta que el paso 2 las quite.
- **Un nivel o lenguaje nuevo con otro prefijo** se añade a `prefijos` en el `indice.json` de su ruta.
