# Atajos del proyecto. `make check` es lo que hay que pasar antes de dar algo por terminado.
PORT ?= 3000
BASE_URL ?= http://localhost:$(PORT)

.PHONY: run build fmt vet test test-db entornos maquinas ui metricas credenciales check

run:            ## Arranca el servidor (sin DATABASE_URL solo muestra pantallas)
	go run ./cmd/server

build:          ## Compila el binario en bin/server
	go build -o bin/server ./cmd/server

fmt:            ## Formatea el código Go
	gofmt -w .

vet:
	@test -z "$$(gofmt -l .)" || (echo "Archivos sin formato (ejecuta make fmt):"; gofmt -l .; exit 1)
	go vet ./...

test:           ## Pruebas de Go + guardrails (las de base de datos se saltan sin TEST_DATABASE_URL)
	go test -count=1 ./...

test-db:        ## Pruebas con PostgreSQL real: TEST_DATABASE_URL=postgres://... make test-db
	@test -n "$$TEST_DATABASE_URL" || (echo "Define TEST_DATABASE_URL"; exit 1)
	go test -count=1 ./...

entornos:       ## Cada reto aprueba con su solución y no con el código inicial (Programación, Docker, Web, SEO y GEO, API, SQL, NoSQL, Redis, Neo4j, Git, Linux, Seguridad, QA, COBOL, ensamblador, C, Lua, Prolog, Forth, Fortran y TypeScript)
	node tests/entornos/programacion/probar.cjs
	node tests/entornos/programacion/ordenar.cjs
	node tests/entornos/docker/probar.cjs
	node tests/entornos/web/probar.cjs
	node tests/entornos/seo/probar.cjs
	node tests/entornos/api/probar.cjs
	node tests/entornos/sql/probar.cjs
	node tests/entornos/sql-pg/probar.mjs
	node tests/entornos/nosql/probar.cjs
	node tests/entornos/redis/probar.cjs
	node tests/entornos/neo4j/probar.cjs
	node tests/entornos/git/probar.cjs
	node tests/entornos/linux/probar.cjs
	node tests/entornos/seguridad/probar.cjs
	printf '%s\n' motor QA-1 QA-2 QA-3 QA-4 QA-5 QA-6 QA-7 QA-8 QA-9 QA-10 | xargs -P 4 -I{} node tests/entornos/qa/probar.cjs {}
	node tests/entornos/ia/probar.cjs
	node tests/entornos/programacion/cobol/probar.cjs
	node tests/entornos/programacion/ensamblador/probar.cjs
	node tests/entornos/programacion/c/probar.cjs
	node --no-warnings tests/entornos/programacion/lua/probar.cjs
	node tests/entornos/programacion/prolog/probar.cjs
	node tests/entornos/programacion/forth/probar.cjs
	node tests/entornos/programacion/fortran/probar.cjs
	node tests/entornos/programacion/typescript/probar.cjs
	node tests/entornos/marco.cjs

maquinas:       ## Los retos de Linux, Git, Redes y Nube, tecleados en la máquina Linux de verdad (unos 10 minutos)
	node tests/entornos/linux-vm/probar.mjs
	# Teclea los 48 retos en la máquina; en tres partes a la vez tarda un tercio.
	printf '%s\n' 1/3 2/3 3/3 | xargs -P 3 -I{} env PARTE={} node tests/entornos/git-vm/probar.mjs
	# --liftoff-only: las cuatro máquinas arrancan sin esperar a que Node optimice el emulador; las pruebas son las mismas.
	printf '%s\n' 1/4 2/4 3/4 4/4 | xargs -P 4 -I{} env PARTE={} node --liftoff-only tests/entornos/redes-vm/probar.mjs
	printf '%s\n' 1/4 2/4 3/4 4/4 | xargs -P 4 -I{} env PARTE={} node --liftoff-only tests/entornos/nube-vm/probar.mjs

ui:             ## Prueba de pantalla con Playwright contra un servidor ya arrancado
	BASE_URL=$(BASE_URL) node tests/ui/smoke.mjs

metricas:       ## Mide la experiencia real contra tests/metricas/presupuesto.json (servidor ya arrancado)
	BASE_URL=$(BASE_URL) node tests/metricas/medir.mjs /tmp/metricas.json

credenciales:   ## Busca claves en todos los commits de la rama (Linux x64; descarga gitleaks la primera vez)
	.github/credenciales/revisar.sh

check: vet test entornos maquinas ## Verificación mínima antes de subir una rama
