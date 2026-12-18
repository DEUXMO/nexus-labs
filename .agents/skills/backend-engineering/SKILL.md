---
name: backend-engineering
description: Stack-agnostic backend engineering skill (Node.js, TypeScript, Python, FastAPI, Django, Go, Java, Rust, SQL/NoSQL). Use when designing or modifying APIs, domain logic, databases, migrations, auth/permissions, background jobs, error handling, or server-side performance across any backend stack.
---
# Backend Engineering (Versátil / Agnóstico al Stack)

Estándar de ingeniería backend adaptable a cualquier lenguaje o framework.
Prioriza fronteras claras, contratos confiables, seguridad por defecto y
verificación real contra API/base de datos (`autonomous-feedback-loop` +
`deterministic-guardrails`).

## 1. Arquitectura y fronteras (“Dune”)

1. **«Cada funcionalidad, su sitio»:** organiza el backend por dominio o
   funcionalidad (`features/<dominio>/` o módulos autocontenidos con rutas,
   lógica de dominio, acceso a datos, esquemas y tests), con fronteras claras
   entre transporte (HTTP/RPC), dominio y persistencia.
2. **Validación estricta en los bordes (*Boundary Discipline*):** valida y
   parsea toda entrada externa (body, query, headers, webhooks, colas) en el
   borde con esquemas tipados; la lógica interna solo recibe datos válidos.
3. **Respeta el stack existente:** inspecciona primero el repo (ORM, migraciones,
   auth, logging, estructura de errores) antes de proponer patrones nuevos.

## 2. Contratos, datos y resiliencia

1. **Contratos API explícitos y compatibles:** códigos HTTP correctos, formato
   de error consistente y sin filtrar stack traces ni detalles internos al
   cliente.
2. **Operaciones idempotentes:** especialmente en pagos, webhooks, reintentos y
   jobs; reintentar la misma petición debe converger al mismo estado sin
   duplicar efectos.
3. **Migraciones seguras y reversibles:** prefiere cambios aditivos/compatibles
   hacia atrás. Toda migración destructiva o borrado de datos requiere **pausa
   y confirmación humana explícita**.
4. **Timeouts y manejo explícito de fallos:** toda llamada externa (HTTP, DB,
   colas) define timeout, manejo de errores determinista y logs estructurados
   sin datos sensibles.

## 3. Seguridad por defecto (Guardrails duros)

1. **Autenticación y autorización en el servidor:** verifica identidad y
   permisos a nivel de recurso (anti-IDOR / mínimo privilegio) en cada endpoint
   protegido, nunca confíes en flags del cliente.
2. **Protección de credenciales y datos sensibles:** contraseñas siempre con
   hashing seguro (p.ej. Argon2id/bcrypt), cero secretos hardcodeados, cero
   tokens/contraseñas en logs o respuestas.
3. **Consultas seguras:** siempre consultas parametrizadas/ORM seguro; nunca
   concatenes entrada de usuario en SQL, comandos de shell o rutas de archivos.
4. **Concurrencia crítica:** si hay *race conditions*, máquinas de estado,
   reintentos críticos o consistencia transaccional compleja, usa bloqueos/
   transacciones adecuadas y evalúa verificación formal
   (`deterministic-guardrails`).

## 4. Verificación obligatoria (Feedback Loop)

1. Ejecuta `typecheck`, `lint`, tests unitarios y **tests de integración reales**
   (endpoint real + DB/estado real, sin mocks falsos que oculten fallos SQL o
   de serialización).
2. **Verifica acción + resultado + efectos secundarios:** comprueba respuesta
   HTTP, registros reales persistidos en DB, eventos/jobs emitidos y logs del
   servidor limpios.
3. **Revisa `blast-radius`:** valida consumidores del contrato API, migraciones
   y endpoints vecinos. Si optimizas latencia/queries, mide antes vs. después
   con `EXPLAIN`/perfiles reales.

## Validación de cierre

Antes de terminar, reporta:
- Comandos ejecutados y resultados reales (build/typecheck/lint/tests).
- Evidencia funcional del endpoint/servicio + efectos secundarios verificados.
- Confirmación de seguridad (authz, validación de bordes, cero secretos) y
  chequeo de `blast-radius`.