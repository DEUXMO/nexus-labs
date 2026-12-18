# Plantilla de Informe de Auditoría de Seguridad (Defensiva)

```markdown
# Informe de Auditoría de Seguridad — <Proyecto / Servicio>

- **Fecha:** YYYY-MM-DD
- **Alcance:** <repo, rama/commit, módulos revisados>
- **Metodología:** Revisión de código (OWASP Top 10 / ASVS), análisis estático
  (SAST), auditoría de dependencias y modelado de amenazas.
- **Exclusiones:** <lo que no se evaluó>

## 1. Resumen Ejecutivo

Breve valoración del estado de seguridad y los 2–3 riesgos prioritarios a
corregir primero.

| Severidad | Cantidad | Estado |
| :--- | :---: | :--- |
| Crítica | 0 | — |
| Alta | 0 | — |
| Media | 0 | — |
| Baja | 0 | — |
| Informativa | 0 | — |

## 2. Tabla de Hallazgos

| ID | Título | Categoría OWASP | Severidad | Ubicación | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| SEC-001 | <título conciso> | A01 Broken Access Control | Alta | `ruta/archivo.ts:L42` | Abierto |

## 3. Detalle de Hallazgos

### [SEC-001] <Título del hallazgo>
- **Severidad:** Alta | **Categoría:** OWASP A01
- **Ubicación:** `ruta/archivo.ts` (líneas X–Y)
- **Descripción y causa raíz:** qué falta o falla en el código/configuración.
- **Impacto conceptual:** qué riesgo supone si no se corrige.
- **Remediación recomendada:** cambio concreto de diseño o código.
- **Prevención en CI (Guardrail):** test de regresión o regla SAST/lint.
- **Criterio de re-verificación:** cómo confirmar que quedó resuelto.

## 4. Plan de Remediación Priorizado

1. **Inmediato (24–48h):** hallazgos Críticos y Altos.
2. **Corto plazo (1–2 semanas):** hallazgos Medios y endurecimiento de auth/config.
3. **Continuo (CI/CD):** reglas SAST, secret scanning y auditoría de dependencias.
```
