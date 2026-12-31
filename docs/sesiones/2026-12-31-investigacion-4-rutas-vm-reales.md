# 2026-12-31 · Investigación y relevo para Claude: Propuestas A y B para 4 nuevas rutas con VMs reales

- **Solicitado por:** `DEUXMO` antes de iniciar maquetas de las **Etapas 37 a 40**.
- **Base verificada:** `origin/develop` (`1eea1734` / `cbc2820`, ya con el PR `#250` «Rutas como paquetes 7/7» unido).
- **Alcance de este PR:** este documento **no** propone cambios de código todavía ni inicia maquetas. Organiza dos propuestas técnicas (**Propuesta A** y **Propuesta B**) basadas en el estado real del repositorio para que Claude Code evalúe viabilidad, riesgos y prerrequisitos, y responda con su recomendación (mismo flujo de relevo que el PR `#193` → `2026-12-30-respuesta-fork-vs-rama.md`).

---

## 1. Estado técnico verificado del repositorio (límites duros actuales)

### Empaquetado y pesos reales (`//go:embed`)
- **Empaquetado actual:** 100 % `//go:embed` en un único binario Go estático copiado a `gcr.io/distroless/static-debian12:nonroot` (`Dockerfile:3-16`), sin archivos estáticos sueltos en disco.
- **Tamaños verificados en `origin/develop`:**
  - `internal/web/static/`: **`49.05 MiB`** (`51,431,963 B`).
  - `internal/contenido/`: **`3.43 MiB`** (`3,597,125 B`).
  - Binario `/server` estimado: **`~65–68 MiB`**; imagen Docker final estimada: **`~68–71 MiB`**.
  - Repositorio `.git`: **`158 MB`** sin Git LFS (límite de GitHub: `100 MB` por archivo; aviso desde `50 MB`).
- **Desglose de entornos pesados:**

| Entorno | Peso total | Artefactos clave | Notas |
|---|---:|---|---|
| `programacion/` | `17.56 MiB` | `Pyodide 3.14` (`12.90 MiB`), `typescript.js` (`3.44 MiB`), `wasmoon` (`0.40 MiB`) | `cacheGzip`: hasta `7.31 MiB` en heap |
| `sql-pg/` | `15.91 MiB` | `pglite.wasm` (`9.03 MiB`), `pglite.data` (`6.05 MiB`) | `cacheGzip`: hasta `5.26 MiB` en heap |
| `linux-vm/` | `7.45 MiB` | `imagen-1.0.0/estado.zst` (`4.59 MiB`; descomprimido `15.71 MiB`), `v86.wasm` (`1.88 MiB`) | Compartido con `git-vm`; `.zst` fuera de `cacheGzip` |
| `git-vm/` | `6.28 MiB` | `imagen-git-1.0.0/estado.zst` (`6.24 MiB`; descomprimido `19.45 MiB`) | Reutiliza `../linux-vm/`; `.zst` fuera de `cacheGzip` |
| Resto (`docker`..`redis`) | `1.51 MiB` | Simuladores en memoria | `cacheGzip`: `0.27 MiB` |

### Límites de Render Free, aislamiento y presupuesto
- **Render Free (`render.yaml`, `docs/DESPLIEGUE.md`):** **`512 MB RAM`**, **`0.1 CPU`**, sin swap, costo `$0`, reposo tras 15 min sin visitas.
  - `hashFS(static)` (`internal/web/server.go:110,292-312`) lee todos los archivos embebidos en cada arranque para calcular `assetVer` (impacta en *page cache*, heap y tiempo de arranque con `0.1 CPU`).
  - `cacheGzip` (`internal/web/entornos.go:57-98`) comprime con nivel 9 y retiene en memoria sin expiración todo `.wasm`, `.mjs`, `.js`, `.json`, `.zip`, `.css`, `.html` o `.data` ≥ `32 KiB` (hasta **`13.40 MiB`** hoy). Los archivos `.zst` **no** entran en `cacheGzip` (`0 MiB` extra de heap).
  - `WriteTimeout: 120s` (`cmd/server/main.go:147`): tope práctico de **`~24 MB`** por archivo a la velocidad móvil de prueba (`1.6 Mbps`).
- **Aislamiento y red del aula (`security.go`, `guardrails_test.go`):**
  - `TestEntornosAislados` prohíbe `allow-same-origin` en el `<iframe>` y no hay cabeceras COEP/CORP → `crossOriginIsolated === false` → **`SharedArrayBuffer` inviable**. Descarta WebContainers (además de pago en producción) y WASM multihilo (`pthreads`, `numThreads > 1`). CheerpX Community también prohíbe auto-hospedaje.
  - `connect-src` solo permite `'self'` o `'none'`: cero APIs externas, cero CDN, cero claves pagas. Todo motor debe servirse desde el mismo origen y correr monohilo.
- **Arquitectura `v86` actual (`linux-vm` y `git-vm`):**
  - `v86 0.5.530`, núcleo **Linux 6.8.12 `i386`** (`CONFIG_SMP=n`, `CONFIG_MODULES=n`, `CONFIG_NOHIGHMEM=y`), `memory_size: 96 MiB`, Alpine `3.21.10 minirootfs x86` en `initramfs.cpio.gz` (sin disco de bloque).
  - Huella real en navegador: `~170 MB` (`linux-vm`) y `~185 MB` (`git-vm`).
  - Canal dual: `ttyS0` corre como `alumno` (UID 1000, prompt `$ `); `ttyS1` (`nexus-agente`) corre como `root` (UID 0).
  - Límites de `i386` + `96 MiB` + `SMP=n`: descarta Docker Engine real, Kubernetes/`k3s`, Chromium/Playwright real, Node.js moderno y modelos 64 bits. Sí ejecuta paquetes **Alpine `x86` (musl 32 bits)** y binarios Go compilados con `GOARCH=386`.
- **Presupuesto de `/inicio` (`docs/METRICAS.md`, `tests/metricas/presupuesto.json`):**
  - Límite bloqueante: `peso_kb ≤ 200 KB` sin caché. `/inicio` pesa hoy **`183 KB`** (`app.css` `81.4 KB` + fuentes `woff2` `66.2 KB` se sirven sin gzip): solo quedan **`~17 KB` de margen**.

---

## 2. Cinco hallazgos previos al pasar de 8 a 12 rutas (aplican a ambas propuestas)

1. **Slugs en PostgreSQL (`0010_candado.sql`):** la restricción de `site_visibility` exige solo letras minúsculas `a-z` (`^[a-z]{1,32}$`, sin guiones ni dígitos). Slugs propuestos: **`redes`**, **`qa`**, **`nube`**, **`ia`**. Siglas propuestas: **`RED`**, **`QA`**, **`NUBE`**, **`IA`** (válidas bajo `^[A-Z]{2,5}$` de `0011_constancias.sql` y sin colisiones con las 8 actuales).
2. **Numeración en portada (`internal/web/templates/home.html:77`):** `0{{numeroRuta $i}}` mostraría `010`, `011`, `012` a partir de la ruta 10; conviene formatear con `%02d` (como `numeroModulo`).
3. **Caché inmutable de imágenes VM (`internal/web/entornos.go:61`):** la regex `carpetaConVersion` (`/[a-z]+-\d+\.\d+\.\d+/`) dejó `git-vm/imagen-git-1.0.0/estado.zst` con `Cache-Control: public, max-age=300` (5 min) en lugar de `immutable` (1 año). Las nuevas imágenes deberían nombrarse `imagen-1.0.0/` o ampliar la regex.
4. **Pruebas y diseño ligados a 8 rutas:** actualizar aserciones fijas de 8 rutas (`ficha_test.go`, `routes_test.go`, `ruta_test.go`, `radar_test.go`, `visibles_test.go`, `smoke.mjs`), verificar legibilidad de 12 ejes en el radar SVG de `420 px` (la rejilla `.rutas-ocho` ya forma `4×3 = 12` equilibrado) y resolver el margen de `17 KB` en `/inicio`.
5. **Privilegios en `ttyS0` para redes e infraestructura:** `ttyS1` ya es `root`, pero `ttyS0` entra como `alumno` (UID 1000) y `maquina.js:171` detecta fin de orden esperando `$ `. Habría que decidir cómo habilitar `ip netns`, `iptables`, `tcpdump` y puertos `< 1024` en `ttyS0` (`doas` / capabilities `CAP_NET_ADMIN` y `CAP_NET_RAW`, o sesión `root` aislada manteniendo un prompt compatible).

---

## 3. Alcance real de las 4 rutas nuevas (sin repetir las 8 actuales) y su muro físico

| Ruta (slug / sigla) | Motor real viable | Qué aprende de verdad (máximo real) | Qué NO repite | Muro físico real (límite honesto) |
|---|---|---|---|---|
| **9. Redes y Protocolos** (`redes` / `RED`) | VM real **`redes-vm`** (`v86` + Linux 6.8 `i386` recompilado con `CONFIG_NAMESPACES=y`, `CONFIG_NET_NS=y`, `CONFIG_VETH=y`, `CONFIG_BRIDGE=y`, `CONFIG_NETFILTER=y`, `CONFIG_IP_NF_IPTABLES=y`, `CONFIG_IP_NF_NAT=y`, `CONFIG_PACKET=y`, `CONFIG_IPV6=y`, `CONFIG_DUMMY=y` + Alpine x86: `iproute2`, `iptables`, `tcpdump` ~360 KiB, `dnsmasq` ~162 KiB, `curl`, `openssl`, `bind-tools`/`dig`, `nginx`, `iperf3` ~77 KiB). `estado.zst`: **`~6–8 MiB`**. | IPv4/CIDR/IPv6, subredes y enrutamiento multi-salto en espacios de red locales RFC 5737, ARP/ICMP, DNS real (`A`, `AAAA`, `CNAME`, `MX`, `TXT`, TTL), NAT y cortafuegos `iptables`, TLS/X.509 real con `openssl`, proxy inverso `nginx` y captura real de paquetes con `tcpdump`. | `LIN-10` (4 órdenes básicas) y `SEG-2/4/6/12/15` (ángulo CTF/defensivo simulado). | Sin salida a internet, sin BGP global ni hardware físico; topología confinada a espacios de red locales RFC 5737 dentro de la VM. |
| **10. Pruebas y Calidad — QA** (`qa` / `QA`) | **`~0–2 MiB`** extra reutilizando **`Pyodide 3.14`** (`unittest`/`pytest` puro Python + cobertura real de sentencias y ramas), Worker JS/TS, doble caja DOM (`preview-web`) y microservicio HTTP Go `GOARCH=386` en base `v86`. | Pirámide de pruebas, TDD, `pytest`/fixtures/parametrización, dobles de prueba (mocks/stubs/fakes), cobertura de sentencias y ramas, pruebas basadas en propiedades, pruebas de mutación, contratos API contra HTTP real, pruebas reales de DOM/accesibilidad y depuración de pruebas inestables. | Los 3 retos introductorios manuales de `LOG-7`. | No cabe Chromium/Playwright real dentro de `v86` (`i386`, `96 MiB`, 1 núcleo) ni pruebas de carga con miles de usuarios concurrentes. |
| **11. Nube y CI/CD** (`nube` / `NUBE`) | VM real **`ci-vm`** (`v86` + Alpine 3.21 + Git 2.47.3 ya compilado + binarios Go `GOARCH=386` + `nginx`). `estado.zst`: **`~7–9 MiB`**. | Ejecutor de flujos YAML sobre procesos Linux reales (pruebas, artefactos, caché, códigos de salida, escaneo de secretos en registros), despliegue real Blue/Green y Canary con `/healthz`, `/readyz` y vuelta atrás en `:8080`/`:8081`/`:8082`, motor IaC declarativo local (`plan`/`apply`/`state`/`drift`), registros estructurados, métricas y SLO/presupuesto de errores. | `GIT-1..10` (ramas y PRs) y `DOCK-4..8` (Dockerfile y Compose). | Sin `dockerd` ni Kubernetes/`k3s` (`i386`, `96 MiB` RAM) ni cuentas reales en AWS/GCP/Azure (se declara en la ficha del entorno). |
| **12. Inteligencia Artificial y Agentes** (`ia` / `IA`) | Base: **`Pyodide 3.14`** + VM Alpine (**`~1–2 MiB`**). Ampliación opcional (solo Propuesta B): `Transformers.js` / `onnxruntime-web` monohilo (`numThreads=1`) + `all-MiniLM-L6-v2` cuantizado `q8` (**`23 MB`**, ~40 ms en CPU WASM, sin WebGPU). | Tokenización y presupuesto de contexto, troceado (*chunking*), búsqueda híbrida (BM25 + similitud coseno/RAG), salidas estructuradas con JSON Schema estricto, bucles reales de agentes con herramientas locales reales (archivos, SQL/PGlite), servidores y clientes **MCP reales (JSON-RPC 2.0 sobre `stdio`, especificación 2026)**, defensas contra inyección de instrucciones y evaluaciones automáticas reproducibles (evals). | `SEO-7` y `SEO-8` (solo cómo rastrean los sitios los robots de IA y `llms.txt`). | Sin LLMs grandes ni GPU. Modelos generativos pequeños (`SmolLM2-135M` `118–182 MB`, `Qwen2.5-0.5B` `390–512 MB`) quedan fuera de la calificación determinista por peso, RAM móvil y variabilidad de salida. |

---

## 4. Comparativa directa: Propuesta A vs. Propuesta B

### Propuesta A — Máximo real manteniendo `//go:embed` actual (`+15 a 18 MiB` totales)
- Entran las **4 rutas completas**: `redes-vm` (`~6–8 MiB`), `qa` (`~1–2 MiB`), `ci-vm` (`~7–9 MiB`), `ia` (`~1–2 MiB` con Python real + MCP `stdio` + RAG vectorial determinista sin ONNX pesado).
- No cambia `Dockerfile` ni `hashFS`; mantiene el binario `< 90 MiB`, dentro del margen seguro de Render Free (`512 MB` / `0.1 CPU`) y de celulares sencillos.

### Propuesta B — Refactor previo de entrega a costo `$0` (`os.DirFS` + gzip general) para subir el techo en `ia`
Prerrequisitos antes de llegar a `ia`:
1. Servir los artefactos pesados (`estado.zst`, `pyodide`, `pglite`, `.onnx`) desde disco del contenedor vía `os.DirFS`, sacándolos de `//go:embed` y de `hashFS` (definiendo también una estrategia para no inflar `.git` más allá de `158 MB`, p. ej. descarga verificada por checksum al construir la imagen Docker).
2. Habilitar compresión gzip en estáticos generales (`app.css`, HTML, JS), recuperando **`~100 KB`** de margen en `/inicio` al crecer a 12 rutas.
3. Evitar que `ort-wasm` (`10+ MiB`) quede retenido indefinidamente en `cacheGzip` sin límite.
- Desbloquea en `ia`: **embeddings neuronales reales en navegador** con `all-MiniLM-L6-v2` `q8` (`23 MB`, monohilo WASM, sin WebGPU y sin APIs de pago).

| Criterio | Propuesta A (mantener `//go:embed`) | Propuesta B (`os.DirFS` + gzip general) |
|---|---|---|
| Peso añadido estimado | `+15 a 18 MiB` | `+15 a 18 MiB` + `23 MB` modelo `q8` (+ runtime ONNX) |
| Tamaño del binario `/server` | `< 90 MiB` (actual `~65–68 MiB`) | Más ligero al sacar blobs pesados del ELF |
| RAM en Render Free (`512 MB`) | Segura (`.zst` no entra en `cacheGzip`) | Segura solo si se excluyen blobs de `hashFS` y se acota `cacheGzip` |
| Impacto en `.git` (`158 MB` hoy) | Sube `~15–18 MB` | Alto si el `.onnx` entra en Git; evitable si se baja con hash en build |
| Esfuerzo previo de infraestructura | Ninguno (solo los 5 ajustes de la sección 2) | PR previo de `os.DirFS` + gzip + manejo de artefactos pesados |
| Techo real en ruta `ia` | Python + MCP `stdio` + RAG vectorial determinista | Igual que A + **embeddings neuronales reales** (`all-MiniLM-L6-v2` `q8`) |
| Riesgo en Android gama baja | Bajo (`v86` ya acotado en `96 MiB`) | Medio en la descarga/memoria de `ia` (requiere prueba en celular real) |

---

## 5. Seis preguntas concretas para la respuesta de Claude Code

1. **Elección A vs. B:** entre la Propuesta A y la Propuesta B, ¿cuál recomiendas para mantener estable Render Free (`512 MB` / `0.1 CPU`) y el tamaño de Git (`158 MB`), o conviene arrancar con A y pasar a B únicamente al llegar a `ia`?
2. **Presupuesto de `/inicio` (`183/200 KB`):** al subir de 8 a 12 rutas, ¿prefieres activar gzip en estáticos generales o aligerar el HTML/CSS compartido?
3. **Imágenes `redes-vm` y `ci-vm`:** ¿confirmas viabilidad dentro de `96 MiB` RAM en `v86` y `≤ 8–10 MiB` por `estado.zst` (o prefieres compartir una imagen base común entre `git-vm`, `ci-vm` y `redes-vm`)? ¿Qué mecanismo prefieres para permisos de red en `ttyS0` (`doas`/capabilities vs. `root` aislado manteniendo prompt `$ `)?
4. **Motor de `qa`:** ¿confirmas reutilizar `Pyodide 3.14` + Worker JS + doble caja `web` (y un microservicio ligero en `v86` para contratos API) con casi `0 MiB` adicionales?
5. **Techo de `ia` (ONNX `23 MB`):** si elegimos la Propuesta B, ¿ves viable servir `all-MiniLM-L6-v2` `q8` + `onnxruntime-web` monohilo desde `os.DirFS` (o descargado en build de Docker con checksum para no engordar `.git`) respetando `WriteTimeout` de `120 s` y Android gama baja, o prefieres cerrar `ia` primero con Python + MCP `stdio` + RAG vectorial determinista?
6. **Orden de maquetas (Etapas 37 a 40):** cuando respondas y `DEUXMO` confirme el camino, ¿te encaja que Antigravity diseñe en este orden: **Etapa 37 (`redes`) → Etapa 38 (`qa`) → Etapa 39 (`nube`) → Etapa 40 (`ia`)**, o prefieres otro orden técnico?

---

## 6. Sin tocar

Solo se añade este archivo en `docs/sesiones/`. No se modifica código Go, plantillas, JavaScript, pruebas, automatizaciones, maquetas (`docs/diseno/`), `AGENTS.md` ni `CLAUDE.md`.
