# Entornos de práctica aislados

Un **entorno** es la zona de práctica del aula: el editor de Programación, el simulador de Docker,
SQL en el navegador, el repositorio de Git, la terminal de Linux... Vienen de la app anterior
(`operacion-fortaleza`, que no se toca: solo se copia y se adapta) y se traen **uno por módulo**.

## La regla de oro

El aula y los entornos **no se tocan por dentro**. Solo se hablan con mensajes fijos.

```
Aula (código principal)                      Entorno (caja aislada)
  ── cargar {reto, lenguaje, codigo, comprobar, tema} ─▶
  ── ejecutar ─────────────────────────────▶
  ◀──────────────── salida {texto, error} ─
  ── comprobar ────────────────────────────▶
  ◀── resultado {aprobado, mensaje, detalle, salida, linea, original} ─
  ◀──────────────── cambio {codigo} ───────   (para guardar el código del alumno)
  ◀──────────────── listo / error ─────────
  ── tema {tema} ──────────────────────────▶   (claro u oscuro: la caja no puede leer el del aula)
  ── enfocar ──────────────────────────────▶   (pasa el foco al editor, p. ej. en móvil)
```

`tema` y `enfocar` se añadieron con el primer entorno (Programación, fase 2). Un entorno que no los
necesite puede ignorarlos.

## Requisitos de cada entorno

1. **Caja aislada:** se carga en un `<iframe sandbox="allow-scripts">` sin `allow-same-origin`.
   Desde dentro no se puede leer la cookie de sesión, la página del aula ni llamar a la API como el alumno.
2. **Su propia carpeta:** `internal/web/static/entornos/<nombre>/`, con `ficha.json` (nombre, versión,
   tamaño aproximado, tipos de comprobación que entiende, interruptor).
3. **Su interruptor:** `entorno-<nombre>` en `internal/flags`, con dueño, criterio y fecha. Apagado, el aula
   muestra «Este entorno está en mantenimiento» y el resto de la app sigue igual.
4. **Sus pruebas:** cada reto aprueba con su solución de referencia y no aprueba con el código inicial.
5. **Se descarga solo al usarlo.** Nada del entorno se carga en la portada ni en otras rutas.
6. **Código del alumno en un trabajador (Web Worker):** si tarda demasiado (bucle infinito), se corta
   sin congelar la pestaña. El trabajador nace de un blob; como Safari no reconoce `'self'` dentro de él,
   la CSP del entorno nombra también el origen real del sitio (`origenPropio` en `entornos.go`).
7. **Diseño propio:** usa el sistema visual de NEXUS LABS y nombres genéricos («Cliente de API», no la marca
   de un producto real). Mockup aprobado antes de programarlo.

## Lo que comprueba la CI

- Ningún archivo fuera de `static/entornos/<nombre>/` usa su código interno.
- Cada entorno tiene `ficha.json`, interruptor y pruebas.
- Las métricas de las páginas que no usan el entorno no cambian.

## Orden de llegada

| Entorno | Curso | Cuándo |
|---|---|---|
| Editor (Python y JavaScript) | Programación | Fase 2 (el primero: prueba el sistema) |
| Simulador de Docker | Docker | Piloto siguiente: ya trae sus pruebas de la app anterior |
| SQL en el navegador y NoSQL | Bases de datos | Después |
| Editor web con vista previa | Web | Después |
| Repositorio de Git | Git | Después |
| Terminal | Linux | Después |
| Cliente de API | Web (backend) | Después |
| Laboratorio aislado | Ciberseguridad | Al final |

## Límite conocido

Como la comprobación ocurre en el navegador del alumno, alguien con conocimientos podría marcarse un reto
sin resolverlo. En una academia solo se engaña a sí mismo. Si algún día hay certificados, la comprobación
de esos retos pasará al servidor.
