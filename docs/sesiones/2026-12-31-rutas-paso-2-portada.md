# 2026-12-31 · Rutas como paquetes, paso 2: la portada y las rutas leen las fichas

- **Qué cambió:** `routes.go` ya no tiene la lista `Rutas`. `rutasDe` la arma con las fichas al arrancar y la usan portada, páginas de ruta, inicio, panel, fuentes y constancias. Una ruta nueva sale en su sitio solo con su carpeta (`TestRutaNuevaSaleDeSuFicha`).
- **Guardrail:** `TestLegacyPrefixesKept` buscaba `LOG` y `DOCK` en `routes.go`. Ahora los busca donde viven, en la ficha de Programación y la de Docker. Exige lo mismo.
- **Sin cambio visible:** se compararon 687 respuestas antes y después (sin cuenta, alumno con avance y administrador), con todos los interruptores, con los básicos y sin ninguno. Son iguales.
