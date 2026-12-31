# Arquitectura de NEXUS LABS

Guía para personas y agentes. Si un cambio no encaja en lo que dice este archivo, se propone primero
cambiar el archivo (en su propio PR) y después el código.

## Resumen en una frase

Un **monolito modular** en Go: un solo programa, un solo contenedor en Render y una sola base de datos
PostgreSQL, dividido por dentro en módulos con responsabilidades separadas. En el navegador, las páginas
las prepara el servidor y los **entornos de práctica** se enchufan al aula como piezas aisladas.

```
┌──────────────────────────── Navegador ────────────────────────────┐
│  Páginas hechas por el servidor (inicio, cuentas, rutas, aula)     │
│   └─ Caja aislada (iframe sandbox) ─ Entorno de práctica           │
│        habla con el aula solo por mensajes fijos (ENTORNOS.md)     │
└──────────────────────────────┬────────────────────────────────────┘
                               │ HTTPS
┌────────────────────── Render: un contenedor ──────────────────────┐
│  cmd/server                                                        │
│  internal/web        rutas, plantillas, estáticos, seguridad       │
│  internal/cuentas    alumnos, contraseñas, sesiones                │
│  internal/contenido  cursos, niveles y retos (IDs LOG-n, DOCK-n)   │
│  internal/progreso   retos completados, XP y racha                 │
│  internal/flags      interruptores                                 │
│  internal/db         conexión y migraciones                        │
└──────────────────────────────┬────────────────────────────────────┘
                               │
                     PostgreSQL (Neon)
```

## Por qué así

| Decisión | Motivo | Cuándo revisarla |
|---|---|---|
| Un solo programa (no microservicios) | Cabe en un plan gratis (Render se duerme sin visitas), un solo despliegue, un solo lugar donde buscar un fallo | Si un módulo necesita escalar distinto o lo mantiene otro equipo: se saca a su servicio sin rehacerlo |
| Módulos con fronteras claras | Se cambia uno sin romper el resto; cada uno tiene sus pruebas | — |
| Páginas desde el servidor | Cargan rápido en móviles lentos; funcionan sin JavaScript salvo la práctica | Si una pantalla necesita mucha interacción, va como entorno aislado |
| Entornos en cajas aisladas | Un fallo en un entorno no rompe el aula ni expone la sesión del alumno | — |
| Biblioteca estándar de Go | Menos dependencias que vigilar; Go 1.25 ya trae rutas, CSRF y plantillas seguras | Si hace falta algo que la biblioteca no tenga |

## Reglas entre módulos

1. **`internal/web` es el único que conoce HTTP.** Los demás módulos reciben y devuelven datos de Go, no peticiones.
2. **Cada módulo guarda sus datos detrás de una interfaz** (como `cuentas.Almacen`), con una versión en
   PostgreSQL y otra en memoria para las pruebas.
3. **Un módulo no lee las tablas de otro.** Si `progreso` necesita al alumno, recibe su ID; no consulta `users`.
4. **El contenido no se escribe en Go.** Los niveles y retos son archivos de datos embebidos en el binario.
   Añadir un nivel no cambia el código.
5. **Nada de código del alumno en el servidor.** Se ejecuta en su navegador, dentro de la caja del entorno.
6. **Cada módulo nuevo** se documenta en `FEATURE_MAP.md`; la CI lo exige.

## Cómo crece: cada curso es un paquete

| Pieza | Dónde vive | Quién la revisa |
|---|---|---|
| Ficha (nombre, resumen, orden, interruptor, sigla, prefijos de sus IDs, motor real) | al principio de `internal/contenido/<ruta>/indice.json` | La CI: el servidor no arranca si falta algo o choca con otra ruta |
| Contenido (niveles, textos, retos con sus IDs) | `internal/contenido/<ruta>/` | El dueño revisa los textos de cada nivel |
| Guía rápida | `internal/contenido/<ruta>/guia.json` | La CI: cada orden que enseña funciona en su simulador |
| Entorno de práctica | `internal/web/static/entornos/<nombre>/` | Mockup aprobado antes de programarlo |
| Pruebas (soluciones de referencia) | junto al contenido | La CI: cada reto aprueba con su solución y no con el código inicial |

Lo común (cuentas, progreso, aula, caja de entornos) se construye una vez. Un curso nuevo es añadir su paquete.

La parte web **no nombra ninguna ruta**: portada, páginas de ruta, panel, radar, constancias, guía y motores reales salen
de las fichas (`internal/contenido/ficha.go`). Lo comprueba `TestWebNoNombraRutas`. Quedan fuera tres cosas:

- **El color** (`--ruta-<slug>` y `[data-ruta="<slug>"]` en `app.css`) y **el icono** (`icono-ruta` en `partes.html`): son diseño
  aprobado, no datos. Una ruta nueva los necesita; sin color la CI falla y sin icono sale uno genérico.
- **`traslado.go`**: la app anterior solo tenía Programación y Docker, y eso ya no cambia.

## Lo que lo protege

- Guardrails en la CI: migraciones solo se añaden, sin código en línea, `FEATURE_MAP` completo, reglas de entornos, ninguna ruta escrita a mano en la parte web.
- Interruptores por módulo (`aula`, `entorno-<nombre>`): se apaga sin desplegar.
- Métricas por página en cada PR: si un módulo hace lenta la app, la CI lo frena.
