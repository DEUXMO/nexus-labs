---
name: security-audit-reporting
description: Use this skill when writing structured, professional defensive security audit reports, triaging discovered code or configuration findings by severity, documenting conceptual risk and remediation plans, or tracking post-patch verification without including offensive exploit payloads.
---
# Security Audit Reporting (Informes Profesionales de Auditoría)

Skill independiente para transformar hallazgos de seguridad (provenientes de
revisiones de código, arquitectura, SAST o auditorías defensivas) en informes
claros, accionables y priorizados para equipos de ingeniería o dirección.

## Principios del reporte

1. **Evidencia verificable y trazable:** cada hallazgo referencia archivos,
   endpoints o configuraciones exactas y separa lo confirmado de lo inferido.
2. **Priorización por riesgo real:** ordena por severidad (`Crítica → Alta →
   Media → Baja → Informativa`) considerando impacto y exposición.
3. **Orientado a remediación (cero relleno ofensivo):** explica el mecanismo
   técnico del fallo y su impacto conceptual para justificar la corrección,
   **sin incluir exploits funcionales ni payloads listos para ataque**.
4. **Cierre verificable:** cada hallazgo incluye cómo validar que el parche
   realmente cerró el problema y qué regla de CI evita que regrese.

## Flujo paso a paso

1. **Define el alcance:** repositorio/servicio, versión o commit auditado,
   fecha, metodología usada (revisión manual, SAST, dependencias, modelado de
   amenazas) y exclusiones.
2. **Consolida y clasifica hallazgos:**
   - Asigna un identificador único (`SEC-001`, `SEC-002`, ...), categoría OWASP
     y severidad.
   - Deduplica síntomas repetidos agrupándolos por causa raíz común.
3. **Redacta el informe** usando la estructura de
   [audit-report-template.md](./references/audit-report-template.md):
   - Resumen ejecutivo (estado general + conteo por severidad).
   - Tabla resumen priorizada.
   - Ficha detallada por hallazgo (ubicación, causa raíz, impacto conceptual,
     remediación concreta y verificación post-parche).
   - Plan de acción por horizonte (inmediato, corto plazo, endurecimiento CI).
4. **Seguimiento post-remediación:** actualiza el estado de cada hallazgo
   (`Abierto`, `Mitigado`, `Verificado`, `Riesgo aceptado`) con referencia al
   PR/commit que lo corrigió.

## Validación de cierre

Antes de entregar el reporte, confirma:
- Todos los hallazgos tienen severidad, ubicación real y remediación concreta.
- No se filtraron secretos reales, credenciales ni datos privados en el informe.
- Cada corrección propuesta incluye un criterio claro de re-verificación.