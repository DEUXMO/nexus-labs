# Sesión 2026-12-11 — Despliegue gratis en Render

## Qué se pidió

El dueño quiere publicar sin costo y sin tarjeta. Cloud Run exige activar facturación (plan Blaze) aunque
se use solo su capa gratis. Se eligió **Render (plan gratis) + Neon (plan gratis)**: ninguno pide tarjeta.

## Qué se hizo

- `render.yaml`: servicio web con Docker, plan `free`, región `virginia` (cerca de Neon US East 1),
  revisión de salud en `/readyz` y `autoDeployTrigger: off`. `DATABASE_URL` se pide al crear el servicio
  y vive solo en Render.
- `deploy.yml`: se activa cuando CI termina bien en `main` (o a mano). Si `main` ya tiene un commit más
  nuevo, no hace nada (lo publicará la siguiente vuelta). Despierta el sitio, llama al *Deploy Hook* de Render
  (secreto `RENDER_DEPLOY_HOOK`), espera hasta 25 minutos a que `/healthz` muestre el commit nuevo y
  verifica `/readyz`, CSP, HSTS y métricas. Si algo falla, abre un aviso `vuelta-atras`.
  - No hay vuelta atrás automática: en el plan gratis haría falta guardar una llave de la API de Render
    con permisos sobre toda la cuenta. Se prefirió el botón *Rollback*, y Render ya deja la versión anterior
    si la nueva no arranca o no pasa `/readyz`.
- Servidor: `/healthz` envía la cabecera `X-Version` con el commit publicado (`APP_VERSION` o
  `RENDER_GIT_COMMIT`, solo si tiene forma de commit).
- Se quitó `scripts/gcp-setup.sh` y la guía de Cloud Run (siguen en el historial de git si algún día se
  quiere volver). `docs/DESPLIEGUE.md` explica Render paso a paso.

## Probado

- `make check` completo con PostgreSQL 16.
- Pruebas nuevas: versión desde las variables (y que rechaza valores raros) y la cabecera `X-Version`.
- `actionlint` sobre `deploy.yml` sin avisos. Con el servidor local, la línea que lee `X-Version` devuelve el
  commit cuando está configurado y nada cuando no.

## Sin probar

- El despliegue real en Render: falta que el dueño cree las cuentas y el servicio (docs/DESPLIEGUE.md).
  La primera ejecución de `deploy.yml` con *Run workflow* lo probará de punta a punta.
- Los tiempos reales del plan gratis (despertar, construcción) y si las métricas de producción caben en el
  presupuesto con 0,1 CPU.

## Primera publicación de prueba

- Render creó el servicio desde el Blueprint: `/readyz` responde «listo» (Neon conectado), `X-Version` dice
  `deea22e`, HTTP redirige a HTTPS y están la CSP, HSTS y las demás cabeceras. El aula sigue apagada.
- `deploy.yml` a mano: la ejecución #14 pasó; la #15 falló solo por el tiempo del servidor (p95 238 ms > 200 ms),
  medido desde GitHub por internet. Abrió el aviso #18, que fue una falsa alarma: no hubo nada que deshacer.
- Arreglo: límite propio para producción (`servidor_produccion`, 500 ms), que se usa con `PRODUCCION=1`.
  El de 200 ms sigue para las mediciones locales y de los PR. Medido desde este entorno: p95 67 ms.
