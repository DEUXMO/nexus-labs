---
name: security-code-audit
description: Defensive application security (AppSec) and source-code auditing skill. Use when auditing repositories, APIs, authentication/authorization flows, configurations, or dependencies for vulnerabilities using OWASP Top 10/ASVS, threat modeling, and SAST/secret-scanning tools to produce defensive fixes and CI guardrails.
---
# Security Code Audit (Auditoría Defensiva / AppSec)

Skill independiente para auditar **tus propios repositorios, APIs y
configuraciones** con enfoque 100% defensivo (*Analyze & Defend*): detectar
debilidades leyendo código real, explicar su mecanismo e impacto conceptual,
implementar parches seguros y convertir hallazgos en checks automáticos de CI.

## Alcance y límites obligatorios

- **Qué SÍ hace:** lectura y trazado de código fuente, revisión de arquitectura
  y permisos, modelado de amenazas (*Threat Modeling*), análisis estático
  (SAST), auditoría de dependencias/secretos, remediación segura y reglas de CI.
- **Qué NO hace:** no genera exploits funcionales, payloads ofensivos ni
  guías de ataque activo contra sistemas externos.

## Flujo de auditoría paso a paso

Consulta la lista detallada de controles en
[owasp-audit-checklist.md](./references/owasp-audit-checklist.md).

1. **Mapa de superficie y modelado de amenazas (solo lectura):**
   - Identifica puntos de entrada (rutas HTTP/RPC, webhooks, formularios,
     subidas de archivos, jobs, CLI), activos sensibles (datos de usuarios,
     tokens, pagos) y límites de confianza (*trust boundaries*).
2. **Auditoría manual de código por áreas críticas (OWASP Top 10 / ASVS):**
   - **Control de acceso y autenticación:** verifica validación de identidad y
     autorización a nivel de objeto/recurso (anti-IDOR, roles, sesiones, JWT,
     expiración y revocación).
   - **Validación en bordes e inyecciones:** busca consultas dinámicas sin
     parametrizar, construcción insegura de comandos/rutas, XSS o SSRF.
   - **Datos sensibles y criptografía:** hashing de contraseñas, cifrado en
     tránsito/reposo, exposición en logs/errores y secretos hardcodeados.
   - **Configuración y despliegue:** CORS, cabeceras de seguridad, rate
     limiting, permisos de almacenamiento y flags de depuración.
3. **Análisis estático y de cadena de suministro (SAST / SCA / Secrets):**
   - Ejecuta las herramientas defensivas disponibles para el stack
     (p.ej. `semgrep`, `bandit`, linters de seguridad, `npm audit` /
     `pip-audit`, `gitleaks`).
4. **Remediación y blindaje permanente:**
   - Para cada hallazgo confirmado en el código, documenta la causa raíz exacta
     (archivo y líneas), el riesgo conceptual, el parche recomendado y la regla
     de linter/test/CI que impide que vuelva a ocurrir.

## Validación de cierre

Antes de cerrar la auditoría:
- Cada hallazgo cita archivos y líneas reales verificadas (cero suposiciones).
- Se distinguen hechos verificados de hipótesis pendientes de confirmar.
- Los parches aplicados pasan tests de regresión defensivos y checks de CI.