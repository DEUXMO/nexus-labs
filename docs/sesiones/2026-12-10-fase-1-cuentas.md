# Sesión 2026-12-10 · Fase 1: cuentas e inicio personal

**Pedido del dueño:** «Procedamos con todas las vistas»: aprobó los cuatro mockups de
`docs/diseno/5-fase-1-cuentas/` (Crear cuenta, Entrar, Inicio personal y Móvil).

## Qué se hizo

- `internal/cuentas`: contraseñas con argon2id (parámetros OWASP: 19 MiB, 2 pasadas), sesiones con
  token aleatorio de 32 bytes (en la base solo su SHA-256, 30 días), freno de 5 fallos en 15 minutos
  por correo, racha y XP. Dos almacenes con la misma prueba: PostgreSQL y memoria.
- Migración nueva `0002_intentos_entrada.sql` (no se tocó la `0001`).
- Pantallas `/crear-cuenta`, `/entrar`, `/inicio` y `POST /salir`, iguales a los mockups en escritorio y móvil.
  Sin JavaScript todo funciona; con JavaScript aparece el botón «Mostrar» de la contraseña.
- CSRF con `http.CrossOriginProtection` de Go 1.25; formularios limitados a 16 KB; la página personal no
  se guarda en caché.
- Librería `golang.org/x/crypto` fijada en v0.45.0: las más nuevas exigen Go 1.26 y la imagen usa 1.25.

## Errores encontrados al probar (y corregidos)

1. `render` pisaba `Cache-Control`, así que el inicio personal se podía guardar en caché. Lo detectó la
   prueba de Go.
2. Al abrir «Crear cuenta» vacío, la contraseña salía en rojo: la plantilla leía un error inexistente.
   Se vio en la captura; ahora hay una prueba que lo impide.
3. En móvil, la lista de rutas del inicio quedaba demasiado alta; estado y niveles van ya en una línea.

## Probado

- `go test ./...` con PostgreSQL 16 real (incluye el recorrido de cuentas contra la base).
- Prueba de pantalla: 68 comprobaciones (escritorio y móvil; crear, errores, mostrar, inicio, salir, fallo y bloqueo).
- Métricas de las 4 páginas: LCP móvil ≈ 0,62–0,72 s, CLS 0, ≈ 80 KB, p95 del servidor < 10 ms.
- axe (accesibilidad) sin problemas graves en estados de error, inicio y bloqueo, en tema claro y oscuro.

## Sin probar

- Producción real: Google Cloud aún no está configurado (falta facturación y Neon).
- Cookie `__Host-` en un navegador por HTTPS (solo probada con la prueba de Go).

## Corrección tras la primera CI del PR #9

- **Métricas**: al medir `main` para comparar, las páginas nuevas daban 404 y el medidor se paraba.
  Ahora una página que no existe en esa versión no se mide, y la tabla muestra «sin dato».
- **Clasificación**: al relanzar una comprobación antigua, GitHub usaba la descripción del PR del
  momento en que se abrió (vacía). Ahora lee la descripción actual por la API.
- **Prueba de pantalla en móvil**: comprobaba el foco antes de que el navegador aplicara `autofocus`;
  ahora espera hasta 2 s.
