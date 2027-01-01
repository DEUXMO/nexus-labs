// Package flags implementa interruptores de funciones (skill safe-shipping-feature-flags).
// Una función nueva se publica apagada y se enciende con la variable FLAGS="aula,radar",
// sin desplegar código otra vez. Apagarla es el plan de vuelta atrás.
//
// Cada interruptor tiene dueño, criterio de éxito y fecha de revisión. En esa fecha se decide:
// encenderlo para todos y borrar el interruptor, o retirar la función entera (unshipping).
// Un guardrail hace fallar la CI si falta algún dato o si la fecha ya pasó.
package flags

import "strings"

// Flag describe un interruptor y el compromiso de revisarlo.
type Flag struct {
	Descripcion string
	Dueno       string // usuario de GitHub que decide encenderlo o retirarlo
	Criterio    string // qué tiene que pasar para encenderlo para todos
	Revisar     string // AAAA-MM-DD: fecha límite para decidir
}

// Known lista los interruptores válidos. Un nombre fuera de esta lista se ignora,
// así un error de escritura en FLAGS no enciende nada por accidente.
var Known = map[string]Flag{
	"aula": {
		Descripcion: "Pantalla del reto con editor (fase 2)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 18 retos LOG se completan en móvil y escritorio sin errores, dentro del presupuesto de métricas, y el dueño lo prueba una semana",
		Revisar:     "2027-03-31",
	},
	"entorno-programacion": {
		Descripcion: "Editor de Python y JavaScript dentro del aula (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los retos publicados se ejecutan y comprueban en Chrome, Firefox y Safari (móvil y escritorio) sin errores durante una semana",
		Revisar:     "2027-03-31",
	},
	"programacion-archivos": {
		Descripcion: "Programación: la parte 7, con programas de varios archivos (nivel LOG-20). Apagado, la parte no se ve ni cuenta para el avance",
		Dueno:       "DEUXMO",
		Criterio:    "Los 6 retos LOG-20 aprueban con su solución en Python y JavaScript, rechazan el código inicial y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-docker": {
		Descripcion: "Taller Docker simulado en navegador con retos DOCK-1..8 (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 96 retos DOCK-1..8 aprueban con su solución, rechazan el estado inicial y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores ni regresiones",
		Revisar:     "2027-06-30",
	},
	"entorno-web": {
		Descripcion: "Taller Web aislado (HTML, CSS y JS en doble caja) para retos Frontend (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 12 retos WEB-1..3 aprueban con su solución, rechazan el estado inicial y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-api": {
		Descripcion: "Cliente de API simulado en memoria (HTTP/JSON) para retos Backend (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 20 retos WEB-4..8 aprueban con su solución, rechazan el estado inicial y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-sql": {
		Descripcion: "Consola SQL simulada en memoria para retos de bases de datos relacionales (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 32 retos SQL-1..8 aprueban con su solución, rechazan el estado inicial y trampas, y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-sql-pg": {
		Descripcion: "Prototipo: la consola SQL con PostgreSQL real (PGlite) en el navegador del alumno, en lugar del simulador",
		Dueno:       "DEUXMO",
		Criterio:    "Los 32 retos SQL-1..8 aprueban con su solución y rechazan inicial y trampa con PostgreSQL real, y la consola arranca en menos de 10 s en un Android de gama baja",
		Revisar:     "2027-03-31",
	},
	"entorno-nosql": {
		Descripcion: "Explorador NoSQL documental simulado en memoria para retos MongoDB/JSON (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 32 retos NOSQL-1..8 aprueban con su solución, rechazan el estado inicial y trampas, y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-redis": {
		Descripcion: "Consola Redis simulada en memoria y su parte del curso Bases de datos; apagado, la parte no se ve (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 24 retos REDIS-1..6 aprueban con su solución, rechazan el estado inicial y trampas, y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-neo4j": {
		Descripcion: "Explorador de grafos con Cypher simulado en memoria y su parte del curso Bases de datos; apagado, la parte no se ve (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 24 retos NEO-1..6 aprueban con su solución, rechazan el estado inicial y trampas, y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-git": {
		Descripcion: "Taller Git simulado en memoria para retos de control de versiones y ramas (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 36 retos GIT-1..9 aprueban con su solución, rechazan el estado inicial y trampas, y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-linux": {
		Descripcion: "Terminal Linux simulada en memoria para retos de navegación, archivos, tuberías y red (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 40 retos LIN-1..10 aprueban con su solución, rechazan el estado inicial y trampas, y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-linux-vm": {
		Descripcion: "Prototipo: los retos LIN-1 y LIN-2 en una terminal Linux real (Alpine en v86) que corre en el navegador del alumno. Apagado, la ven solo las cuentas de administrador",
		Dueno:       "DEUXMO",
		Criterio:    "Los 8 retos LIN-1..2 aprueban con su solución y rechazan el estado inicial dentro de la máquina, y la terminal queda lista en menos de 10 s en un Android de gama baja",
		Revisar:     "2027-03-31",
	},
	"entorno-git-vm": {
		Descripcion: "Los retos GIT-1..10 con Git 2.47 de verdad en una máquina Linux que corre en el navegador, con servidor remoto y propuestas de cambio sin internet. Apagado, lo ven solo las cuentas de administrador",
		Dueno:       "DEUXMO",
		Criterio:    "Los 48 retos GIT-1..10 aprueban con su solución y rechazan el estado inicial y las trampas dentro de la máquina, y la terminal queda lista en menos de 10 s en un Android de gama baja",
		Revisar:     "2027-06-30",
	},
	"entorno-seguridad": {
		Descripcion: "Laboratorio de Ciberseguridad Blue/Red/Purple aislado en memoria con retos SEG-1..16 (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 64 retos SEG-1..16 aprueban con su solución, rechazan el estado inicial y trampas, bloquean destinos fuera de RFC 5737 y pasan smoke.mjs en Chrome, Firefox y WebKit sin errores",
		Revisar:     "2027-06-30",
	},
	"entorno-qa": {
		Descripcion: "Aula de pruebas y calidad: pytest y coverage de verdad sobre Python en el navegador, con retos QA-1..10 (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 40 retos QA-1..10 aprueban con su solución, rechazan el estado inicial y las pruebas que no detectan nada, y la primera descarga termina en un Android de gama baja",
		Revisar:     "2027-06-30",
	},
	"entorno-ia": {
		Descripcion: "Laboratorio de IA: Python de verdad en el navegador con búsqueda, citas, JSON Schema, agentes, MCP en memoria y evaluaciones, con retos IA-1..10. El modelo de lenguaje es simulado y la pantalla lo dice. Apagado, lo pueden probar solo las cuentas de administrador (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 40 retos IA-1..10 aprueban con su solución y rechazan el estado inicial y los errores típicos, y en un teléfono Android real se escribe, se ejecuta y se lee el resultado sin perder el código",
		Revisar:     "2027-06-30",
	},
	"entorno-nube-vm": {
		Descripcion: "Laboratorio de Nube: un Linux de verdad en el navegador con Git, un intérprete de Go, pipeline, infraestructura declarada y proxy, con retos NUBE-1..10. Apagado, lo pueden probar solo las cuentas de administrador (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 40 retos NUBE-1..10 aprueban con su solución y rechazan el estado inicial y las trampas dentro de la máquina, y en un teléfono Android real la descarga termina, la terminal responde y la pestaña no se cierra por memoria",
		Revisar:     "2027-06-30",
	},
	"entorno-redes-vm": {
		Descripcion: "Laboratorio de Redes: cuatro equipos Linux de verdad en el navegador (iproute2, iptables, tcpdump, nginx, dnsmasq) con retos RED-1..10. Apagado, lo pueden probar solo las cuentas de administrador (docs/ENTORNOS.md)",
		Dueno:       "DEUXMO",
		Criterio:    "Los 40 retos RED-1..10 aprueban con su solución y rechazan el estado inicial y las trampas dentro de la máquina, y en un teléfono Android real la descarga termina, la terminal responde y la pestaña no se cierra por memoria",
		Revisar:     "2027-06-30",
	},
	"recuperar-clave": {
		Descripcion: "«¿Olvidaste tu contraseña?»: enlace por correo (Brevo) para crear una nueva",
		Dueno:       "DEUXMO",
		Criterio:    "El correo llega (aunque sea a correo no deseado) y el enlace funciona en móvil y escritorio durante dos semanas sin errores en los registros",
		Revisar:     "2027-03-31",
	},
	"prueba-sin-cuenta": {
		Descripcion: "Hacer el nivel 1 de Programación sin cuenta y pasar el avance a la cuenta al crearla",
		Dueno:       "DEUXMO",
		Criterio:    "Durante dos semanas, quienes prueban sin cuenta la crean sin perder retos y no hay errores «pasar la prueba a la cuenta» en los registros",
		Revisar:     "2027-03-31",
	},
	"guia": {
		Descripcion: "Página /guia: las fichas de la guía rápida de todas las rutas, con buscador y botón de copiar",
		Dueno:       "DEUXMO",
		Criterio:    "Se busca y se copia en Chrome, Firefox y Safari (móvil y escritorio) sin errores durante una semana",
		Revisar:     "2027-03-31",
	},
	"catalogo-datos": {
		Descripcion: "Bases de datos se elige por motor (PostgreSQL, MySQL, MongoDB, Redis o Neo4j), como los lenguajes de Programación",
		Dueno:       "DEUXMO",
		Criterio:    "Quien ya tenía retos hechos sigue donde iba y se cambia de motor en Chrome, Firefox y Safari (móvil y escritorio) sin errores durante una semana",
		Revisar:     "2027-03-31",
	},
	"progresion-guiada": {
		Descripcion: "Niveles en orden: cada nivel se abre al completar el anterior. Se enciende por rutas en /admin (Etapa 27)",
		Dueno:       "DEUXMO",
		Criterio:    "Con el candado puesto en una ruta durante dos semanas, ningún alumno pierde el acceso a un nivel que ya había empezado y nadie queda sin un nivel abierto",
		Revisar:     "2027-06-30",
	},
	"oauth-google": {
		Descripcion: "Entrar y crear cuenta con Google, además del correo y la contraseña (Etapa 26). Necesita GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET",
		Dueno:       "DEUXMO",
		Criterio:    "Con las credenciales reales: crear cuenta, entrar, vincular una cuenta que ya existía, desvincular y cancelar funcionan en computador y en móvil",
		Revisar:     "2027-06-30",
	},
	"migracion-v1": {
		Descripcion: "Traer a esta academia los retos hechos en la versión anterior, con su archivo de respaldo (Etapa 25)",
		Dueno:       "DEUXMO",
		Criterio:    "Un respaldo real de la versión anterior suma sus retos una sola vez y no cambia nada más, en Chrome, Firefox y Safari (móvil y escritorio)",
		Revisar:     "2027-06-30",
	},
	"portafolio-publico": {
		Descripcion: "Portafolio público: una página /u/alias con el avance del alumno, si él la publica (Etapa 35)",
		Dueno:       "DEUXMO",
		Criterio:    "Publicar, compartir, imprimir y volver a privado funcionan en Chrome, Firefox y Safari (móvil y escritorio), y un portafolio privado u oculto no se distingue de uno que no existe",
		Revisar:     "2027-06-30",
	},
	"constancias": {
		Descripcion: "Constancia de ruta completada: se imprime y, si el alumno quiere, se comprueba con un enlace (Etapa 28)",
		Dueno:       "DEUXMO",
		Criterio:    "Quien termina una ruta ve e imprime su constancia en Chrome, Firefox y Safari (móvil y escritorio), y un folio privado no se puede comprobar desde fuera",
		Revisar:     "2027-06-30",
	},
	"radar": {
		Descripcion: "Radar de progreso (fase 4)",
		Dueno:       "DEUXMO",
		Criterio:    "El radar muestra el progreso real de al menos una ruta completa y no sube el LCP del inicio más de 200 ms",
		Revisar:     "2027-06-30",
	},
}

// Set guarda qué interruptores están encendidos.
type Set map[string]bool

// Parse convierte "aula, radar" en un Set.
func Parse(raw string) Set {
	s := Set{}
	for _, part := range strings.Split(raw, ",") {
		name := strings.ToLower(strings.TrimSpace(part))
		if _, ok := Known[name]; ok {
			s[name] = true
		}
	}
	return s
}

// On indica si un interruptor está encendido.
func (s Set) On(name string) bool { return s[name] }
