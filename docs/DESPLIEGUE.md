# Despliegue en Render (plan gratis)

Al hacer **Merge a `main`**, CI revisa el código. Si todo pasa, GitHub Actions (`deploy.yml`) le pide a
Render que publique, espera a que la versión nueva esté en línea y revisa el sitio real. Al terminar bien,
deja en el PR un comentario que menciona al dueño: «✅ Publicado».

Hacia `main` nada se une solo: siempre es el «Merge» del dueño. Hacia `develop`, `unir-solo.yml` hace el «Merge» solo cuando todas las revisiones del PR están en verde y
el PR no es de «Alto riesgo» ni toca zonas delicadas (base de datos, cuentas, seguridad, publicación,
automatizaciones); esos esperan al dueño, con un aviso en el PR. Los archivos del aula
(`aula.go`, `aula.html`, `aula.js`) no esperan. Para recibir los avisos en el celular,
instala la app de GitHub y activa sus notificaciones (o deja activados los correos de GitHub).
Mientras falte la configuración, el despliegue se salta sin fallar.

**Costo: 0.** Render (plan *Free*) y Neon (plan *Free*) no piden tarjeta.

## Lo que hay que saber del plan gratis

- El sitio **se duerme tras 15 minutos sin visitas**. La primera visita después tarda cerca de un minuto
  en despertarlo; luego va normal.
- Un solo servidor pequeño (0,1 CPU y 512 MB). Alcanza porque el código de los alumnos corre en su
  navegador, no en el servidor.
- 750 horas al mes (de sobra para un servicio). Si se acabaran, Render lo pausa hasta el mes siguiente:
  **nunca cobra**, porque no tiene tarjeta.
- Volver atrás es con un botón, hasta los dos despliegues anteriores.
- No uses la base de datos gratis de Render: se borra a los 30 días. La base va en Neon.

## Qué hace falta (una sola vez)

### 1. Base de datos en Neon

1. Crea una cuenta en neon.tech y un proyecto en la región **AWS US East 1 (N. Virginia)**.
2. Copia la cadena de conexión (*connection string*), que empieza con `postgres://` y termina en
   `sslmode=require`. Usa la conexión directa: desactiva *Connection pooling* antes de copiarla.
3. **Es secreta:** no la pegues en chats, en archivos ni en el repositorio.

### 2. Servicio en Render

1. Entra a render.com con **GitHub** y dale acceso solo al repositorio `DEUXMO/nexus-labs`.
2. *New* → **Blueprint** → elige `nexus-labs`. Render lee `render.yaml` (plan gratis, región Virginia).
3. Te pedirá `DATABASE_URL`: pega ahí la cadena de Neon. Queda guardada como secreto en Render.
4. *Apply*. Render construye y publica por primera vez (unos minutos). El servicio solo queda
   *Live* si `/readyz` responde, es decir, si la base de datos funciona.
5. Copia la dirección del servicio, por ejemplo `https://nexus-labs-xxxx.onrender.com`.
6. En el servicio: *Settings* → *Deploy Hook* → copia la dirección. **Es secreta**: quien la tenga puede
   pedir que se vuelva a publicar.

### 3. Conectar GitHub

1. `DEUXMO/nexus-labs` → *Settings* → *Environments* → *New environment* → nombre `produccion` (sin tilde) →
   *Configure environment*. Si ya existe, ábrelo.
2. En *Deployment branches and tags* elige *Selected branches and tags* → *Add deployment branch or tag rule* →
   escribe `main` → *Add rule*. Así ninguna otra rama puede usar el secreto.
3. En *Environment secrets* → *Add environment secret*: `RENDER_DEPLOY_HOOK` = la dirección del *Deploy Hook*.
4. *Settings* → *Secrets and variables* → *Actions* → pestaña **Variables**: `PROD_URL` = la dirección del
   servicio (sin `/` al final).

#### Si el secreto ya estaba en todo el repositorio

En este orden la publicación no se corta, porque el secreto del entorno manda sobre el del repositorio:

1. Haz los pasos 1 a 3 de arriba. GitHub no deja ver un secreto guardado: copia la dirección otra vez de
   Render (*Settings* → *Deploy Hook*).
2. Haz «Merge» a `main` del cambio que usa el entorno y espera el aviso «✅ Publicado».
3. Solo entonces borra el secreto viejo: *Settings* → *Secrets and variables* → *Actions* → *Repository
   secrets* → `RENDER_DEPLOY_HOOK` → borrar.
4. Prueba con *Run workflow* (abajo). Si dice «Falta el secreto», falta en el entorno `produccion`.

Para probar: *Actions* → *Desplegar en Render* → *Run workflow* (rama `main`).

## Encender funciones (interruptores)

En Render: servicio `nexus-labs` → *Environment* → añade `FLAGS` (por ejemplo `aula,entorno-programacion`)
→ *Save, rebuild, and deploy*. Para apagarlas, quita el nombre y guarda igual.

## Recuperar la contraseña (correos con Brevo)

Render gratis bloquea el envío clásico de correos, así que la app los manda por la conexión por internet de
Brevo (gratis: 300 correos al día). Sin estas variables, el enlace «¿Olvidaste tu contraseña?» no aparece.

1. Crea una cuenta gratis en brevo.com.
2. En Brevo: *Senders, Domains & Dedicated IPs* (remitentes) → *Senders* → *Add a sender* (añadir
   remitente) → pon tu correo y confírmalo desde el mensaje que te llega.
3. En Brevo: menú de tu cuenta → *SMTP & API* → pestaña *API Keys* → *Generate a new API key* (crear clave).
   Cópiala: **es secreta** y Brevo solo la muestra una vez.
4. En Render: servicio `nexus-labs` → *Environment* → añade:
   - `BREVO_API_KEY` = la clave de Brevo (secreta; nunca en chats ni en el repositorio).
   - `CORREO_REMITENTE` = el correo que confirmaste en el paso 2.
   - `SITIO_URL` = la dirección del servicio, por ejemplo `https://nexus-labs-xxxx.onrender.com` (sin `/` al
     final). Los enlaces del correo se arman con ella.
5. En `FLAGS` añade `recuperar-clave` (por ejemplo `aula,entorno-programacion,recuperar-clave`) →
   *Save, rebuild, and deploy*.

Sin dominio propio, algunos correos pueden llegar a «correo no deseado»; la pantalla ya avisa de revisarlo.
Para apagarlo, quita `recuperar-clave` de `FLAGS`.

## Entrar con Google

Gratis y opcional: el correo y la contraseña siguen funcionando siempre. Sin las dos claves, el botón no aparece.

1. Entra en console.cloud.google.com con tu cuenta y crea un proyecto (por ejemplo «nexus-labs»).
2. Menú → *APIs & Services* → *OAuth consent screen* (pantalla de consentimiento): pon el nombre «NEXUS LABS», tu
   correo de contacto y público *External* (externo). No añadas permisos: bastan nombre y correo.
3. En *Audience* (público) pulsa *Publish app* (publicar). Si se queda en pruebas, solo entran los correos que apuntes.
4. *Clients* → *Create client* → tipo *Web application*. En *Authorized redirect URIs* (direcciones de retorno) pon
   la del servicio seguida de `/auth/google/callback`, por ejemplo
   `https://nexus-labs-xxxx.onrender.com/auth/google/callback`. Tiene que ser idéntica; el panel `/admin` la enseña.
5. En Render: servicio `nexus-labs` → *Environment* → añade `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` con lo que
   te dio Google (el segundo es **secreto**; nunca en chats ni en el repositorio). `SITIO_URL` ya debe estar.
6. En `FLAGS` añade `oauth-google` → *Save, rebuild, and deploy*.

Para apagarlo, quita `oauth-google` de `FLAGS`: desaparece el botón y nadie pierde su sesión. Quien creó su cuenta
con Google y no puso contraseña vuelve a entrar con «¿Olvidaste tu contraseña?», así que deja ese interruptor puesto.

### Ser administrador de la academia

1. Deja funcionando «¿Olvidaste tu contraseña?» (pasos de arriba).
2. En *Environment* añade `ADMIN_EMAILS` con tu correo (varios, separados por comas).
3. Crea tu cuenta con ese correo si aún no la tienes, cierra la sesión y usa «¿Olvidaste tu contraseña?».
4. Abre el enlace que te llega y crea tu contraseña: entras ya como administrador.

Registrarse o entrar con un correo de la lista **no** da el rol: solo el enlace demuestra que el correo es tuyo.
Quitar un correo de `ADMIN_EMAILS` no le quita el rol a quien ya lo tiene; eso se hace en `/admin`.

#### Sin correos: dar el rol al arrancar

Sirve para una cuenta que **ya existe**, sin configurar Brevo. En Render → *Environment* añade las dos:

| Variable | Formato | Ejemplo |
|---|---|---|
| `ADMIN_DIRECTO_CORREO` | Un solo correo, el de la cuenta | `ana@correo.com` |
| `ADMIN_DIRECTO_ANTES_DE` | Fecha, hora y zona (`Z` es hora universal). Debe haber pasado ya | `2026-12-25T02:15:00Z` |

1. Comprueba antes que esa cuenta es tuya: entra con ella. Aquí nadie verifica el correo.
2. Pon la fecha límite justo después de crear la cuenta y guarda. Render reinicia el servicio.
3. Entra en `/admin`. En *Logs* debe salir «la cuenta ya es administradora».
4. Quita las dos variables. El rol se queda guardado.

- Quien se registre después de esa fecha con ese correo **no** recibe el rol, y una fecha futura se rechaza.
- Si la cuenta no existe, no cambia nada y queda un aviso en *Logs*. Repetirlo tampoco cambia nada.
- Mientras sigan puestas, quitarle el rol en `/admin` dura solo hasta el siguiente arranque.
- Si falta una de las dos o el formato está mal, la versión nueva no arranca, *Logs* dice por qué y la anterior
  sigue en línea.

## Seguridad del despliegue

- Render no publica solo (`autoDeployTrigger: off`): publica GitHub, y solo cuando CI pasó en `main`.
- La cadena de la base vive solo en Render; el *Deploy Hook* solo en el entorno `produccion` de GitHub,
  que únicamente `main` puede usar.
- Render pone HTTPS y redirige HTTP a HTTPS; la app añade HSTS y la CSP.
- La imagen es *distroless* (sin shell) y corre sin privilegios.

## Un colaborador con rama propia (Mario)

Decisión del dueño (2026-12-28): Mario trabaja en la rama `Mario` con permiso **Write**. La regla «solo-mario»
(Settings → Rules) le impide crear o cambiar cualquier otra rama, y solo los administradores se la saltan.

- **Sus PR nunca se unen solos:** `scripts/unir-solo.sh` reconoce la rama `Mario` (o `mario/...`) y solo avisa
  al dueño, aunque todo esté en verde.
- **Quién une lo demás:** el token de la automatización (`GITHUB_TOKEN`) **no** va en la lista de excepciones de
  «solo-mario»: un workflow escrito en la rama de Mario también recibe ese token, y podría pedir permiso de
  escritura. En su lugar, `unir-solo.yml` une con `UNIR_TOKEN`, un token del dueño guardado en el entorno
  `unir`, que solo puede usar `main`. Como el dueño es administrador, ese token sí se salta «solo-mario».
- **Las claves de publicación** siguen en el entorno `produccion`, que solo puede usar `main`.

Pasos del dueño en el navegador, en este orden:

1. **Token:** github.com → foto de perfil → Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token. Solo el repositorio `nexus-labs`; permisos **Contents: Read and
   write** y **Pull requests: Read and write**; caducidad de un año como mucho. Copia el token.
2. **Entorno `unir`:** en el repositorio, Settings → Environments → New environment → `unir`. En
   *Deployment branches and tags* elige *Selected branches and tags* y agrega solo `main`. En *Environment
   secrets* agrega `UNIR_TOKEN` con el token del paso 1.
3. **Entorno `produccion`:** comprueba que en *Deployment branches and tags* solo esté `main`, y que no haya
   claves en Settings → Secrets and variables → Actions → *Repository secrets* (deben vivir en un entorno).
4. **Permisos de las automatizaciones:** Settings → Actions → General → *Workflow permissions* → *Read
   repository contents and packages permissions*. Deja **marcada** *Allow GitHub Actions to create and approve pull
   requests*: es una sola casilla, y sin ella `promover-develop.yml` y `auto-pr.yml` no pueden abrir los PR. Una
   aprobación de GitHub Actions no abre nada: «Guardia de reglas» solo acepta la del dueño.
5. **Etiquetas:** Settings → Rules → New ruleset → New tag ruleset, para todas las etiquetas, con *Restrict
   creations*, *Restrict updates* y *Restrict deletions*, y en la lista de excepciones solo *Repository admin*.
6. Invita a `AkaMario` con permiso **Write** (Settings → Collaborators).

Cuando caduque el token, repite el paso 1 y cambia `UNIR_TOKEN` en el entorno `unir`.

## Verificación después de publicar

`deploy.yml` despierta el sitio, pide la publicación y espera a que `/healthz` diga, en la cabecera
`X-Version`, el commit nuevo. Luego revisa `/readyz`, la CSP, HSTS y las métricas del presupuesto
(LCP, CLS, peso y accesibilidad).

- Si Render no logra publicar (falla la construcción o `/readyz`), **la versión anterior sigue en línea**.
- Si la versión nueva queda en línea pero falla la verificación, se abre un aviso `vuelta-atras` con los
  pasos para volver atrás.

La variable `PROD_URL` la usa también el informe semanal para comprobar producción.

## Quién vigila a los vigilantes («Guardia de reglas»)

Un colaborador, o su asistente, puede cambiar un workflow en su rama para que su propio PR salga en verde: GitHub
ejecuta las revisiones con los archivos **del PR**. `guardia.yml` corre con los de `main`, que él no puede tocar.

**Se pone en rojo** si quien propone no es el dueño y el PR toca workflows, `scripts/`, límites de las métricas,
`internal/guardrails/`, la publicación o las instrucciones de los agentes, o borra o salta pruebas.
**Para aceptarlo:** «Approve» en el PR y después *Re-run* en «Sin credenciales». Vale solo para ese commit.

Pasos del dueño, **después de publicar en `main`** (antes, el estado no existe y nada se podría unir):

1. Settings → Rules → «Proteger develop» y «Proteger main» → *Require status checks to pass* → añade
   `Guardia de reglas`.
2. Settings → Actions → **Policies** → crea dos, primero en modo **Evaluate**. Mira *Policy insights* unos días y pasa a **Active**:
   - `solo-el-dueno-lanza`: todos los workflows **menos** `ci.yml`, `metricas.yml`, `clasificacion.yml`, `credenciales.yml`,
     `unir-solo.yml` y `guardia.yml`; actores permitidos: administradores del repositorio, GitHub Actions y Dependabot.
     Así, un workflow nuevo de un colaborador no llega a ejecutarse.
   - `guardia-solo-desde-main`: `guardia.yml` y `unir-solo.yml`; único evento permitido: `workflow_run`.

**Lo que no cubre:** un colaborador con *Write* puede cambiar `ci.yml` en su rama para que escriba él mismo un estado verde
con ese nombre. Por eso lo que de verdad cierra la puerta es que **solo el dueño une** (regla «solo-mario»), y que el
Guardia además comenta en el PR qué archivos tocó.

## Volver atrás a mano

Render → servicio `nexus-labs` → *Deploys* → en el despliegue anterior, **Rollback** → *Rollback to this
deploy*. Después corrige en una rama nueva y publica con un Pull Request.

## Encender la guía rápida

En Render → **Environment** → `FLAGS`, añade `,guia` al final (deja lo que ya haya) y guarda. En el menú sale «Guía
rápida»; en el teléfono, el enlace está al pie de la página. Para apagarla, quita `guia`. No guarda ningún dato.

## Encender la prueba sin cuenta

1. En Render, abre el servicio → **Environment** → `FLAGS` y añade `,prueba-sin-cuenta` al final (deja lo que ya haya).
2. Guarda. Render reinicia el servicio solo.
3. Abre la portada en una ventana de incógnito: el botón debe decir «Prueba el primer reto».

Para apagarla, quita `prueba-sin-cuenta` de `FLAGS`. No se borra nada: el avance de quien estaba probando sigue
30 días en su navegador y vuelve a aparecer si la enciendes de nuevo.
