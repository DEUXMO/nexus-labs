---
name: frontend-engineering
description: Stack-agnostic frontend engineering skill (React, Next.js, Vue, Angular, Svelte, Flutter, Electron, or web apps). Use when designing, building, refactoring, or debugging UI components, client state, routing, responsive layouts, accessibility, or client-side performance across any frontend stack.
---
# Frontend Engineering (Versátil / Agnóstico al Stack)

Estándar de ingeniería frontend adaptable a cualquier framework. Combina
arquitectura pensada para agentes (*“cada funcionalidad, su sitio”*) con
verificación real como usuario final (`autonomous-feedback-loop` +
`real-user-ui-and-perf-verifier`).

## 1. Arquitectura y fronteras (“Dune”)

1. **«Cada funcionalidad, su sitio»:** organiza el código en módulos verticales
   (`features/<modulo>/` con sus vistas, hooks/estado, tipos y tests) y deja en
   `shared/` o `ui/` únicamente primitivas reutilizables sin lógica de negocio.
2. **UI desacoplada de red y dominio:** los componentes visuales no hacen
   llamadas HTTP directas ni mezclan reglas complejas de negocio; consumen
   contratos tipados desde una capa cliente/servicio del propio módulo.
3. **Cero trabajo pesado bloqueando el hilo de render:** nunca mezcles cómputo
   intenso ni imports de servidor/main en el hilo de UI/renderer; haz cumplir
   la frontera con reglas de imports en CI (`deterministic-guardrails`).
4. **Detección del stack real primero:** antes de crear archivos, inspecciona
   el repo para respetar framework, sistema de estilos, diseño existente y
   convenciones de estado/rutas sin introducir librerías innecesarias.

## 2. Reglas de calidad en UI, estado y rendimiento

1. **Los 4 estados obligatorios en toda vista asíncrona:** diseña y verifica
   siempre `loading`, `empty`, `error` (con recuperación/reintento claro) y
   `success`.
2. **Contratos tipados de extremo a extremo:** valida datos externos en el
   borde (*Boundary Discipline*) y evita `any` o casts inseguros.
3. **Efectos y estado mínimos:** deriva valores en vez de duplicar estado
   sincronizado manualmente; evita efectos innecesarios (p.ej. `useEffect`
   injustificados o cadenas de renders) y limpia suscripciones/timers.
4. **Responsive y accesibilidad por defecto:** funcional en móvil y escritorio,
   HTML/elementos semánticos, foco navegable por teclado, etiquetas claras y
   contraste legible.
5. **Seguridad básica en cliente:** nunca renderices HTML sin sanitizar, nunca
   guardes secretos/claves privadas en el bundle ni expongas tokens en logs.

## 3. Verificación obligatoria (Feedback Loop)

1. Ejecuta `typecheck`, `lint` y tests unitarios/de componentes del módulo.
2. **Prueba como usuario real:** levanta la app, recorre la ruta real descrita
   en el `Feature Map` (cero atajos internos), revisa consola/red sin errores
   y valida cambios visibles en viewport móvil y escritorio.
3. **Rendimiento medido, nunca a ojo:** si optimizas renders, carga o fluidez,
   mide antes y después con trazas reales (FPS, tiempos, bundle o perfil CPU).
4. **Cambios visibles de UX/producto:** evalúa `safe-shipping-feature-flags`
   (detrás de *feature flag* si afecta flujos core).

## Validación de cierre

Antes de terminar, reporta:
- Comandos ejecutados (`typecheck`, `lint`, tests) y su resultado.
- Flujos reales probados (incluyendo estados `loading`/`empty`/`error` y
  verificación sin errores en consola/red).
- Revisión de `blast-radius` sobre pantallas o componentes compartidos.