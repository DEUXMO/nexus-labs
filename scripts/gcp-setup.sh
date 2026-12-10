#!/usr/bin/env bash
# Configuración única de Google Cloud para que GitHub despliegue NEXUS LABS en Cloud Run.
# Se ejecuta en Cloud Shell (https://shell.cloud.google.com) con tu cuenta, una sola vez.
# Se puede repetir sin romper nada: lo que ya existe se deja como está.
#
#   bash gcp-setup.sh operacion-fortaleza
#
# No crea ninguna clave descargable: GitHub entra con Workload Identity, y solo desde
# el repositorio DEUXMO/nexus-labs.
set -euo pipefail

PROJECT="${1:?Uso: bash gcp-setup.sh ID_DEL_PROYECTO}"
REGION="${REGION:-us-central1}"
REPO="DEUXMO/nexus-labs"
DEPLOYER="nexus-deployer"
RUNTIME="nexus-runtime"
POOL="github"
PROVIDER="nexus-labs"

gcloud config set project "$PROJECT" >/dev/null
NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"

echo "1/6 Comprobando facturación (Cloud Run la necesita, aunque uses solo la capa gratis)"
if [ "$(gcloud billing projects describe "$PROJECT" --format='value(billingEnabled)' 2>/dev/null)" != "True" ]; then
  echo "   El proyecto no tiene facturación. Actívala (plan Blaze en Firebase) y vuelve a ejecutar."
  exit 1
fi

echo "2/6 Activando servicios"
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com --quiet

echo "3/6 Repositorio de imágenes"
gcloud artifacts repositories describe nexus --location "$REGION" >/dev/null 2>&1 || \
  gcloud artifacts repositories create nexus --repository-format docker --location "$REGION" \
    --description "Imágenes de NEXUS LABS" --quiet

echo "4/6 Cuentas de servicio (una para desplegar, otra con la que corre la app)"
for SA in "$DEPLOYER" "$RUNTIME"; do
  gcloud iam service-accounts describe "$SA@$PROJECT.iam.gserviceaccount.com" >/dev/null 2>&1 || \
    gcloud iam service-accounts create "$SA" --display-name "NEXUS LABS $SA" --quiet
done
for ROLE in roles/run.admin roles/artifactregistry.writer; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$DEPLOYER@$PROJECT.iam.gserviceaccount.com" \
    --role "$ROLE" --condition None --quiet >/dev/null
done
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME@$PROJECT.iam.gserviceaccount.com" \
  --member "serviceAccount:$DEPLOYER@$PROJECT.iam.gserviceaccount.com" --role roles/iam.serviceAccountUser --quiet >/dev/null

echo "5/6 Secreto con la conexión a la base de datos"
if ! gcloud secrets describe nexus-database-url >/dev/null 2>&1; then
  read -r -s -p "   Pega la cadena de conexión de PostgreSQL (no se mostrará): " DBURL; echo
  printf '%s' "$DBURL" | gcloud secrets create nexus-database-url --data-file=- --replication-policy automatic --quiet
fi
gcloud secrets add-iam-policy-binding nexus-database-url \
  --member "serviceAccount:$RUNTIME@$PROJECT.iam.gserviceaccount.com" --role roles/secretmanager.secretAccessor --quiet >/dev/null

echo "6/6 Permitir que solo el repositorio $REPO despliegue"
gcloud iam workload-identity-pools describe "$POOL" --location global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools create "$POOL" --location global --display-name "GitHub" --quiet
gcloud iam workload-identity-pools providers describe "$PROVIDER" --location global --workload-identity-pool "$POOL" >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --location global --workload-identity-pool "$POOL" \
    --issuer-uri "https://token.actions.githubusercontent.com" \
    --attribute-mapping "google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition "assertion.repository == '$REPO' && assertion.ref == 'refs/heads/main'" --quiet
gcloud iam service-accounts add-iam-policy-binding "$DEPLOYER@$PROJECT.iam.gserviceaccount.com" \
  --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/attribute.repository/$REPO" \
  --quiet >/dev/null

cat <<MSG

Listo. Ahora, en GitHub: repositorio $REPO > Settings > Secrets and variables > Actions > pestaña Variables,
crea estas variables (no son secretos):

  GCP_PROJECT_ID    $PROJECT
  GCP_REGION        $REGION
  GCP_WIF_PROVIDER  projects/$NUMBER/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER
  GCP_DEPLOY_SA     $DEPLOYER@$PROJECT.iam.gserviceaccount.com

Recomendado: crea una alerta de presupuesto de 1 USD en Facturación > Presupuestos y alertas,
para que Google te avise si algún día se pasa de la capa gratis.
MSG
