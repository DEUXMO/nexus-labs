# Sesión 2026-12-25 — Mockup aprobado de Crear cuenta (Etapa 14)

- **Rama:** `docs/mockup-etapa-14-crear-cuenta` (desde `develop`, ya con los PR #83 y #84 unidos). Solo documentación y maquetas en `docs/diseno/`; no cambia código de la aplicación ni `AGENTS.md`/`CLAUDE.md`.
- **Qué se sube:**
  - **8 PNG nuevos** (`36` a `43`) en `docs/diseno/14-flujo-acceso-desde-portada/` cubriendo los 4 escenarios y ambos temas de **`/crear-cuenta`**: con avance (`3/12`, oscuro y claro), nivel 1 completo (`12/12`, oscuro y claro), registro directo (oscuro y claro) y correo ya usado (oscuro y claro).
  - **1 fuente HTML:** `docs/diseno/14-flujo-acceso-desde-portada/fuente/6-crear-cuenta.html`.
  - **Índice actualizado:** `docs/diseno/README.md` (Etapa 14 completa con **6 de 6 pantallas** en PC: `43 PNG` y `6 HTML`; inventario global en etapas 1 a 14: **`133 PNG` y `55 HTML`**).
- **Qué queda listo para que Claude programe:**
  - **Un único botón principal `--senal`** por estado (en cabecera, `Crear cuenta` pasa a secundario activo `.btn-sec.is-activo` para dejar el foco en el botón de envío del formulario).
  - **4 estados cubiertos:** `Con avance (3/12)`, `Nivel 1 completo (12/12)`, `Registro directo` (lista de beneficios sin cifras inventadas) y `Correo ya usado` (alerta con enlace directo a `/entrar`).
  - Botón `Mostrar / Ocultar` en contraseña, regla de `10` caracteres evaluada en vivo y solo el lenguaje elegido (`Python`) cuando se llega desde la prueba (sin menciones de `JavaScript`).
  - La barrita `.maqueta-bar` de `6-crear-cuenta.html` solo sirve para alternar estados en la maqueta y **no** se renderiza en producción.
- **Aprobación del dueño:** 2026-12-25 («me gusto»).
- **Probado:** `8` PNG verificados visualmente (`0` errores, `0 px` de desborde, `0` términos prohibidos del glosario y `0` menciones de `JavaScript`), enlaces relativos y cobertura inversa (`0` PNG huérfanos en etapas 13 y 14), `.github/credenciales/revisar.sh` y `make fmt && go test -count=1 ./...`.
- **Sin probar:** pruebas de pantalla (`Pantallas`) porque no se modifica código Go, plantillas ni CSS/JS de la aplicación.
- **Cómo deshacerlo:** revertir el PR.
