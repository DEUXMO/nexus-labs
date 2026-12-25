# Sesión 2026-12-25 — Qué sube a main se decide solo

- **Rama:** `ci/clasificar-promocion` (desde `develop`). La une el dueño.
- **Pedido del dueño:** que lo que es solo comunicación entre agentes no pida subir a `main`, y que se clasifique solo.
- **Qué hace:** `promover-develop.yml` mira los archivos que cambian entre `main` y `develop` (`scripts/clasificar-cambios.sh`):
  - 🟢 aplicación: abre el PR hacia `main` y avisa de que al unirlo se publica.
  - 🔧 automatizaciones (`.github/`, `scripts/`): abre el PR y avisa de que no publica nada; `main` las necesita porque varias corren desde ahí.
  - ⚪ instrucciones, documentos, maquetas y pruebas: no abre PR; esperan en `develop` y suben con el siguiente cambio.
- **Decisión:** no se sacan archivos de `main` a mano, porque las dos ramas se separarían. Solo cambia cuándo se pide subirlos.
- **A tener en cuenta:** mientras lo ⚪ espera, `main` tiene las instrucciones anteriores; por eso se parte siempre de `develop`. Empieza a funcionar cuando este cambio llegue a `main`.
- **Probado:** `TestClasificarCambios` y el paso completo del flujo con un `gh` simulado.
- **Sin probar:** el flujo real en GitHub, que solo corre desde `main`.
- **Cómo deshacerlo:** revertir el PR.
