# Plantilla de `AGENTS.md` por Repositorio (< 80 líneas)

Usa esta plantilla al inicializar un repo nuevo (siguiendo `lean-agents-context`).
Guarda aquí **solo** lo específico del repositorio: comandos reales, estructura,
fronteras y pausas obligatorias. No pegues manuales largos ni reglas que ya
aplique el linter/CI.

```markdown
# AGENTS.md

## Proyecto y Stack
- **Propósito:** <1 línea describiendo qué hace la aplicación>
- **Stack:** <ej. TypeScript strict, React + Vite, Fastify + Zod, Vitest, Biome>

## Estructura del Repositorio
- `packages/shared/`: contratos y tipos compartidos (sin dependencias de runtime UI/HTTP)
- `packages/backend/`: API y dominio por funcionalidad (`src/features/<modulo>/`)
- `packages/frontend/`: interfaz desacoplada de red (`src/api/` + `src/features/<modulo>/`)
- `.github/workflows/`: pipeline CI automático

## Comandos Oficiales (no inventar otros)
- `npm run dev` — levanta entorno local de desarrollo
- `npm run lint` — verifica estilo y reglas estáticas (Biome)
- `npm run typecheck` — validación estricta de tipos (`tsc --noEmit`)
- `npm test` — ejecuta suites unitarias y de integración
- `npm run build` — compila todos los paquetes para producción
- `npm run test:e2e` — pruebas E2E en navegador (si aplica)

## Reglas de Fronteras y Calidad
1. Organiza código nuevo por funcionalidad (`features/<modulo>/`), nunca en carpetas gigantes genéricas.
2. Valida toda entrada externa en el borde con esquemas tipados; prohíbe `any`, `@ts-ignore` y desactivar reglas de lint.
3. Backend no importa código de frontend; frontend no importa lógica ni secretos de servidor.
4. Todo fix o guardrail nuevo exige evidencia real de ejecución (`lint && typecheck && test && build` en verde).

## Acciones Irreversibles (pausa humana obligatoria)
Detente y pide confirmación explícita antes de:
1. `force-push` o `push` directo a `main`/`master`.
2. Deploy a producción o cambios destructivos de infraestructura.
3. Borrado permanente de datos o migraciones destructivas.
4. Publicar repositorios, mensajes o acciones visibles externamente.
```
