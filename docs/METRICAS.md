# Métricas

Tres momentos, tres preguntas.

## 1. En cada Pull Request: ¿este cambio empeora algo?

Workflow `metricas.yml`. Mide la rama y `main` con el mismo script y deja una tabla en el PR.
Falla si algo se sale de [`tests/metricas/presupuesto.json`](../tests/metricas/presupuesto.json):

| Métrica | En simple | Límite |
|---|---|---|
| LCP | Tiempo hasta ver lo principal | móvil ≤ 2,5 s, escritorio ≤ 1,5 s |
| CLS | Cuánto «salta» la página al cargar | ≤ 0,1 |
| Peso | Lo que descarga el alumno | ≤ 200 KB |
| Errores en consola | Fallos de JavaScript | 0 |
| Accesibilidad (axe-core) | Contraste, nombres de botones, estructura | 0 graves o críticos |
| Servidor p95 | Lo que tardan 95 de cada 100 respuestas | ≤ 200 ms |
| Cobertura de pruebas | Parte del código Go probada | no baja más de 0,5 puntos frente a `main` |

El móvil se mide como un teléfono de gama media: 390 px, CPU 4 veces más lenta y red de 1,6 Mbps.
Para medir una pantalla nueva, añádela a `PAGINAS` en `tests/metricas/medir.mjs`.
Subir un límite exige explicar el motivo en el PR.

## 2. Después de publicar: ¿producción funciona?

Workflow `deploy.yml`. Revisa `/readyz`, CSP, HSTS y las mismas métricas sobre el sitio real. El tiempo del
servidor usa el límite `servidor_produccion` (500 ms), porque se mide desde GitHub por internet hasta Render.
Si falla, abre un aviso `vuelta-atras` con los pasos para volver a la versión anterior en Render.

## 3. Cuando lo necesites: ¿el proceso es sano?

Workflow `informe-semanal.yml` (corre a mano desde Actions con *Run workflow* para cuidar la cuota gratuita). Abre un issue `informe` con:

| Métrica | Objetivo |
|---|---|
| Tasa de reversión (cambios deshechos ÷ publicados) | menos de 10 % |
| Tiempo de abrir un PR a publicarlo (mediana) | menos de 2 días |
| Ejecuciones de CI fallidas | menos de 20 % |
| Cambios directos en `main` sin PR (`vigilar-main.yml`) | 0 |
| Producción respondiendo | siempre |

La tasa de reversión es la métrica principal de la skill `trust-ladder-orchestrator`: si sube,
se reduce la autonomía de los agentes y se revisa más antes de unir.

## Nota: PR abiertos por el robot

Cuando `auto-pr.yml` abre un PR, ese primer evento lo firma GitHub Actions y GitHub deja los workflows
del PR «esperando aprobación» (`action_required`). Se destraban con el botón **Approve and run workflows**
del PR, o solos con el siguiente push a la rama, porque ese push ya lo hace una persona.
Desde 2026-12-11, `unir-solo.yml` lo resuelve solo: si las métricas del último commit no corrieron, las lanza
sobre la rama (`workflow_dispatch`) y deja la tabla en el PR igual que siempre. Las pruebas de la CI ya
corren con el push de la rama, así que no se pierden.
