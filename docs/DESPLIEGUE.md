# Despliegue en Google Cloud Run

Al hacer **Merge a `main`**, GitHub Actions construye la imagen, la sube a Artifact Registry y la
publica en Cloud Run. Mientras falte la configuración, el despliegue se salta sin fallar.

## Qué hace falta (una sola vez)

### 1. Activar facturación en el proyecto (plan Blaze)

Cloud Run exige una cuenta de facturación, **aunque se use solo la capa gratis**.
Firebase → ⚙️ → *Uso y facturación* → *Detalles y configuración* → cambiar a **Blaze**.

Capa gratis de Cloud Run (al mes): 2 millones de peticiones, 180.000 vCPU-segundos y 360.000 GiB-segundos.
Con `--min-instances 0` y `--max-instances 2`, una academia pequeña normalmente paga **0**.
Crea una alerta de presupuesto de 1 USD para enterarte si eso cambia.

### 2. Base de datos gratis en Neon

1. Crea una cuenta en neon.tech y un proyecto en la región `us-east` (cerca de `us-central1`).
2. Copia la *connection string* (`postgres://...sslmode=require`). Es secreta: no la pegues en chats ni en el repo.

### 3. Ejecutar el script en Cloud Shell

1. Descarga `scripts/gcp-setup.sh` desde GitHub (el repo es privado, así que no se puede bajar con `curl`).
2. Abre https://shell.cloud.google.com con tu cuenta y súbelo con el menú ⋮ → *Subir*.
3. Ejecuta:

```bash
bash gcp-setup.sh operacion-fortaleza
```

El script te pedirá la cadena de Neon (sin mostrarla) y la guarda en Secret Manager.
Al final imprime cuatro valores.

### 4. Copiar los valores a GitHub

`DEUXMO/nexus-labs` → *Settings* → *Secrets and variables* → *Actions* → pestaña **Variables**:
`GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER`, `GCP_DEPLOY_SA`. Opcional: `FLAGS`.

Después, *Actions* → *Desplegar en Cloud Run* → *Run workflow* para el primer despliegue.

## Seguridad del despliegue

- No hay claves descargadas: GitHub entra con Workload Identity, y solo desde `DEUXMO/nexus-labs` en `main`.
- La app corre con su propia cuenta de servicio, que solo puede leer el secreto de la base.
- La imagen es *distroless* (sin shell) y corre sin privilegios.

## Verificación y vuelta atrás automática

Tras cada despliegue, el workflow revisa el sitio real: `/readyz`, la CSP, HSTS y las métricas del
presupuesto (LCP, CLS, peso y accesibilidad). Si algo falla, **el tráfico vuelve solo a la versión anterior**
y se abre un aviso con la etiqueta `vuelta-atras`, que cuenta en la tasa de reversión del informe semanal.

Variable opcional `PROD_URL` (por ejemplo, la dirección de Cloud Run): la usa el informe semanal para comprobar producción.

## Volver atrás a mano

Cloud Run guarda las revisiones anteriores: *Cloud Run* → `nexus-labs` → *Revisiones* → enviar el 100 % del tráfico a la anterior.
Para funciones nuevas, apagar su interruptor en la variable `FLAGS` y volver a desplegar.
