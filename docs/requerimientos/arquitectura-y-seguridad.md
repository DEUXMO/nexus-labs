# Arquitectura, seguridad y aislamiento de código

## 1. Resumen de ingeniería inversa (origen vs. destino)

| Aspecto | `operacion-fortaleza` (app actual v189) | `nexus-labs` (reconstrucción en Go) |
|---|---|---|
| **Peso y carga inicial** | `index.html` de 3.962 líneas (187 KB), ~60 archivos JS cargados de golpe (> 2,6 MB sin comprimir) | Portada/Inicio ~57 KB; cada entorno se descarga solo al abrir su aula (Pyodide comprimido bajo demanda) |
| **Seguridad del navegador (CSP)** | Permisiva global (`'unsafe-inline'`, `'unsafe-eval'`), ~300 `onclick=` en línea y `srcdoc` | **CSP estricta:** cero código ni estilos en línea en el sitio principal; entornos aislados aparte |
| **Backend y datos** | Firebase Auth + Firestore en navegador (progreso por nivel `LOG-1`) | Go 1.25 (solo 2 dependencias: `pgx/v5` y `x/crypto`), PostgreSQL (6 tablas, progreso por reto `LOG-1.1.1`) |
| **Motor Docker (`docker-sim.js`)** | 5.451 líneas en JavaScript puro determinista sin `eval`, solo depende de `js-yaml` | Ideal como primer entorno nuevo tras Programación: ya trae 96 retos y pruebas automáticas reales |

---

## 2. Decisión arquitectónica elegida

Se mantiene la arquitectura de **servidor Go que entrega pantallas ligeras + entornos de práctica en cajas aisladas**, descartando reescribir la interfaz en una aplicación SPA pesada (React o Svelte + Vite):

1. **Presupuesto de velocidad en móviles:** `nexus-labs` exige que las pantallas principales pesen **≤ 200 KB** y carguen en **≤ 1,5 s** en escritorio y **≤ 2,5 s** en móvil lento (`tests/metricas/presupuesto.json`). Las pantallas generadas en servidor cumplen con holgura (~61 KB en inicio y ~137 KB en el aula).
2. **Render plan gratis:** funciona en un solo contenedor ligero (`0,1 CPU`), sin añadir Node.js ni compiladores pesados al despliegue de producción.
3. **Trabajo ya verificado:** cuentas, recuperación de contraseña, PostgreSQL y los 216 retos de Programación ya están en `main` pasando pruebas en Chromium, Firefox y WebKit.

---

## 3. Cómo corre y se registra el código (y ataques simulados) sin brechas

Ningún código escrito por el alumno ni ningún ejercicio ofensivo o de contenedores llega a ejecutarse en el servidor de producción. Todo ocurre en el navegador del propio alumno detrás de **4 barreras físicas**:

```mermaid
flowchart LR
    A["Alumno escribe codigo\no comando de laboratorio"] --> B["1. Caja aislada\niframe sandbox=allow-scripts\nsin allow-same-origin"]
    B --> C["2. Trabajador aparte\nWeb Worker con limite\n5 s JS / 10 s Python"]
    C --> D["3. Simulacion en RAM\nPyodide / DockerSim /\nRed ficticia 192.0.2.0/24"]
    D -->|"4. Solo texto de salida\npostMessage con origen null"| E["Aula principal\nCSP estricta sin inline"]
    E -->|"POST /completado\nID de reto y +10 XP"| F["Servidor Go + PostgreSQL\nCookie HttpOnly y CSRF"]
```

- **En Programación (Python y JavaScript):** el código corre en un `Web Worker` dentro de una caja opaca (`origin === 'null'`). No puede leer cookies de sesión (`__Host-sesion`), leer la pantalla del aula ni hacer peticiones como el usuario. Si el alumno escribe un bucle infinito, el trabajador se destruye a los 5–10 segundos y arranca uno limpio.
- **En Docker (`docker-sim.js`):** es un simulador determinista en memoria RAM (sin `eval`, sin contenedores reales y sin red externa) que imita contenedores, imágenes, volúmenes, redes y Compose.
- **En Ciberseguridad (Blue / Red / Purple Team):** cuando un alumno de **Red Team** practica comandos (`nmap`, `curl`, `sqlmap`, etc.), **no sale ningún paquete a internet** ni se ataca ningún servidor real: responde un simulador en memoria sobre la red ficticia reservada para documentación (`192.0.2.0/24`, RFC 5737) y enseña después la defensa equivalente del **Blue Team**.
- **Qué se guarda en la base de datos:** en PostgreSQL **no se guarda ni se ejecuta el código fuente del alumno**; el borrador queda en su propio navegador y el servidor únicamente registra de forma idempotente qué identificador de reto completó (`LOG-1.1.1`, `DOCK-1.1.1`) para sumar `+10 XP` y actualizar su racha.

---

## 4. Contrato para enchufar los 7 entornos en el Molde Universal

Para que el mismo Aula sirva a los 7 cursos sin acoplarse a Programación, la fase de núcleo (`P2`) generalizará estos tres contratos:

### A. Tres perfiles mínimos de seguridad (`internal/web/entornos_registro.go`)
1. **`estricto`** (Docker, Git, Linux, NoSQL, Ciberseguridad): sin `'unsafe-eval'` ni `blob:`, JavaScript y CSS 100 % propios del entorno.
2. **`worker-wasm`** (Programación, SQL con `sql.js` WASM, código servidor de API): permite `blob:` para `Web Worker` y `'unsafe-eval'` / `'wasm-unsafe-eval'` exclusivamente dentro de la caja opaca, fijando el origen público `SITIO_URL` en producción.
3. **`preview-web`** (Frontend HTML/CSS/JS): renderiza la vista previa del alumno en una **segunda caja doblemente aislada** (`sandbox="allow-scripts"` sin `allow-same-origin`), prohibiendo trasladar el patrón `srcdoc` sobre la página del aula.

### B. Mensajes `postMessage` v2 (retrocompatible con v1)
- **Aula → Entorno:** `cargar` (`reto`, `entorno`, `lenguaje?`, `codigo?`, `archivos?`, `escenario?`, `comprobar`, `tema`), `ejecutar`, `comprobar`, `tema`, `enfocar`.
- **Entorno → Aula:** `listo` (incluye `capacidades` para ocultar o mostrar botones/consola según el tipo de taller), `cambio`, `estado` (aviso de descarga bajo demanda), `salida`, `resultado` y `error`.

### C. Reglas automáticas que protegen el repositorio (`internal/guardrails/`)
- Ninguna plantilla ni archivo HTML de entorno puede tener `<script>` con código, `style=`, `on*=` ni enlaces `javascript:`.
- Todo `<iframe>` de plantilla debe llevar `sandbox="allow-scripts"`, ningún archivo HTML/JS puede contener `allow-same-origin`, y `aula.js` debe exigir `e.source === marco.contentWindow && e.origin === 'null'`.
- Todo entorno nuevo requiere carpeta en `internal/web/static/entornos/<nombre>/`, `ficha.json`, `entorno.html`, interruptor `entorno-<nombre>` con fecha de revisión y suite de pruebas en `tests/entornos/<nombre>/`.
- `scripts/unir-solo.sh` bloquea la auto-unión (y menciona a `@DEUXMO` en GitHub Mobile) en todo PR marcado como **Alto riesgo**, en ramas `seguridad/` y `ci/`, o en cualquier PR que toque zonas delicadas (incluidas propuestas visuales en `docs/diseno/`). Hacia `develop`, `LIBRES_EN_DEVELOP` deja unirse solos los archivos del aula; las cabeceras de los entornos (`entornos.go`, `entornos_registro.go`) siguen esperando.
