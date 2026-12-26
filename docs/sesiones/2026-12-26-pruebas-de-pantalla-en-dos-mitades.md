# 2026-12-26 · Pruebas de pantalla en dos mitades

- **Qué pasaba:** en el PR #135, «Pantallas (escritorio y móvil)» se canceló al llegar a 10 minutos con todas sus comprobaciones bien. Con los 8 lenguajes completos, los lenguajes ya son el 80 % del tiempo. Firefox y WebKit iban por 9 de sus 12 minutos.
- **Qué cambia:** cada navegador corre dos mitades a la vez (`PARTE=1/2` y `PARTE=2/2` en `tests/ui/smoke.mjs`). Los lenguajes se reparten solos: uno nuevo no se puede quedar sin probar. Las comprobaciones son las mismas.
- **Qué no cambia:** «Pantallas (escritorio y móvil)» y «Pantallas en Firefox y WebKit» siguen siendo los resultados que se exigen, y solo pasan si pasan las dos mitades.
- **En local:** sin `PARTE` se prueba todo, como antes.
- **Si vuelve a quedarse corto:** añadir `'3/3'` a las listas `parte` de `ci.yml` y cambiar las otras dos a `'1/3'` y `'2/3'`, también en las dos condiciones que miran `1/2`.
- **También en este PR:** se resolvió el choque de `docs/README.md` con `develop`.
