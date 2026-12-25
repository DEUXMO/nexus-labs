# Sesión 2026-12-25 — Mockup aprobado de Prueba sin cuenta (Etapa 14)

- **Rama:** `docs/mockup-etapa-14-prueba-sin-cuenta` (desde `develop`, ya con los PR #79, #80 y #81 unidos). Solo documentación y maquetas en `docs/diseno/`; no cambia código de la aplicación ni `AGENTS.md`/`CLAUDE.md`.
- **Qué se sube:**
  - **10 PNG nuevos** (`26` a `35`) en `docs/diseno/14-flujo-acceso-desde-portada/` cubriendo todos los estados y temas de **`/prueba`** (vacío claro/oscuro, escribiendo con ejemplo tapado, error pedagógico + pista claro/oscuro, reto aprobado, pestaña `Variables` en claro, `Nivel 1 completo` claro/oscuro y diálogo `Guía rápida`).
  - **1 fuente HTML:** `docs/diseno/14-flujo-acceso-desde-portada/fuente/5-prueba.html`.
  - **Índice actualizado:** `docs/diseno/README.md` (Etapa 14 pasa a `35 PNG` y `5 HTML`; inventario global en etapas 1 a 14: **`124 PNG` y `54 HTML`**).
- **Qué queda listo para que Claude programe:**
  - Separación clara entre `Modo prueba` / `Crear cuenta` (botón secundario) y el único botón principal `--senal` del aula (`Comprobar` → `Siguiente reto →` → `Guardar mis 12 retos →`).
  - Variable **`ruta`** en lugar de la palabra retirada `curso`, `main.py` sin `×`, botón `Vaciar editor`, ejemplo oculto al escribir con `Mostrar ejemplo` a 1 clic, banda de error en la línea 4 con comparativa «Tu programa mostró / Se esperaba», pista desplegable, tabla `Variables`, diálogo `Guía rápida` y cierre `Nivel 1 completo` (12 de 12 retos · 120 XP).
  - La barrita `.maqueta-bar` de `5-prueba.html` solo sirve para alternar estados en la maqueta y **no** se renderiza en producción.
  - Solo queda pendiente de rediseño por Gemini **`Crear cuenta` (`/crear-cuenta`)**; mientras tanto sigue vigente `4-guardar-avance.png` de Etapa 12.
- **Aprobación del dueño:** 2026-12-25 («me gusto sigue y sube»).
- **Probado:** `10` PNG verificados visualmente (`0` errores, `0 px` de desborde, `0` términos prohibidos del glosario y `0` menciones de `JavaScript`), enlaces relativos y cobertura inversa (`0` PNG huérfanos en etapas 13 y 14), `.github/credenciales/revisar.sh` y `make fmt && go test -count=1 ./...`.
- **Sin probar:** pruebas de pantalla (`Pantallas`) porque no se modifica código Go, plantillas ni CSS/JS de la aplicación.
- **Cómo deshacerlo:** revertir el PR.
