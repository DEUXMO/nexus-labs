package web

import (
	"net/http"
	"regexp"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

// Por nivel: hecho, en curso o nuevo, y a qué reto lleva cada uno (los niveles están libres).
func TestCalcularRuta(t *testing.T) {
	c := cursoProgramacion(t)
	n1, n2 := c.Niveles[0], c.Niveles[1]
	hechos := map[string]bool{n2.Retos[0].ID: true}
	for _, r := range n1.Retos {
		hechos[r.ID] = true
	}
	niveles, completos := calcularRuta(c, hechos)
	if len(niveles) != len(c.Niveles) || completos != 1 {
		t.Fatalf("niveles=%d completos=%d", len(niveles), completos)
	}
	if niveles[0].Estado != "hecho" || niveles[0].URL != urlReto(c, n1.Retos[0]) {
		t.Errorf("nivel 1 hecho, repasa desde su primer reto: %+v", niveles[0])
	}
	if niveles[1].Estado != "en-curso" || niveles[1].Hechos != 1 || niveles[1].URL != urlReto(c, n2.Retos[1]) {
		t.Errorf("nivel 2 en curso, sigue en su segundo reto: %+v", niveles[1])
	}
	if niveles[17].Estado != "nuevo" || niveles[17].URL != urlReto(c, c.Niveles[17].Retos[0]) {
		t.Errorf("el nivel 18 se puede abrir aunque no se haya llegado: %+v", niveles[17])
	}
}

func TestPaginaRuta(t *testing.T) {
	// Sin sesión: se ven los niveles, pero sin enlaces, y se invita a crear cuenta.
	n := navegadorConFlags(t, "aula,entorno-programacion")
	res, body := n.get("/rutas/programacion")
	if res.StatusCode != 200 || !strings.Contains(body, "Crear cuenta para empezar") || !strings.Contains(body, "Salida y variables") ||
		strings.Contains(body, `class="tarjeta-nivel-enlace"`) {
		t.Fatalf("ruta sin sesión: %d", res.StatusCode)
	}

	// Con sesión pero sin lenguaje: primero se escoge; los niveles aún no enlazan.
	n.entrarComoAna()
	_, body = n.get("/rutas/programacion")
	for _, want := range []string{
		"¿Con qué lenguaje quieres aprender?",
		`name="lenguaje" value="py"`, `name="lenguaje" value="js"`, `value="py" aria-labelledby="lenguaje-py" aria-describedby="lenguaje-py-detalle" checked`, "con Python</span>", "con JavaScript</span>",
	} {
		if !strings.Contains(body, want) {
			t.Errorf("a la elección de lenguaje le falta %q", want)
		}
	}
	if strings.Contains(body, `class="tarjeta-nivel `) || strings.Contains(body, "/aula/programacion") {
		t.Error("sin lenguaje no hay enlaces a los niveles ni al aula")
	}

	// Con lenguaje y algo de avance: cada nivel enlaza a su reto pendiente.
	n.escoger("py")
	n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	_, body = n.get("/rutas/programacion")
	for _, want := range []string{
		"Ruta 01 · 6 partes · 19 niveles",
		"Estás aquí",
		`id="ver-parte-1" autocomplete="off" checked>`, "+120 XP",
		`href="/aula/programacion">Continuar en el aula `, "Sigues en el reto 2 del nivel 1",
		`class="tarjeta-nivel-enlace" href="/aula/programacion/LOG-1.1.2">Continuar`,
		"<dd>1 de 12</dd>",
		"0 de 19 niveles · 1 de 228 retos",
		"Niveles 1 a 5 · 0 completados",
		"Aprendes con Python",
		`href="/rutas/web">Web: frontend y backend</a>`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("a la ruta con avance le falta %q", want)
		}
	}
	if strings.Count(body, "boton-principal") != 1 {
		t.Error("un solo botón principal")
	}
	if strings.Count(body, `type="radio" name="parte"`) != 6 || strings.Count(body, " checked>") != 1 {
		t.Error("seis tarjetas de parte y solo la actual elegida")
	}

	// Una ruta sin curso todavía existe y dice «Próximamente».
	res, body = n.get("/rutas/docker")
	if res.StatusCode != 200 || !strings.Contains(body, "Próximamente") || !strings.Contains(body, "tendrá 8 niveles") {
		t.Errorf("ruta pendiente: %d", res.StatusCode)
	}
	if res, _ = n.get("/rutas/no-existe"); res.StatusCode != 404 {
		t.Errorf("ruta inventada: %d", res.StatusCode)
	}

	// Con el aula apagada, Programación también sale como «Próximamente».
	apagada := navegadorConFlags(t, "")
	_, body = apagada.get("/rutas/programacion")
	if !strings.Contains(body, "Próximamente") || strings.Contains(body, "Crear cuenta para empezar") {
		t.Error("aula apagada: la ruta no se ofrece")
	}
}

// Portada e inicio: cada ruta enlaza a su página, el estado sale del interruptor y el logo
// lleva al inicio personal si hay sesión.
func TestRutasEnlazadasYLogo(t *testing.T) {
	n := navegadorConFlags(t, "aula")
	_, body := n.get("/")
	if !strings.Contains(body, `<a class="marca" href="/"`) || !strings.Contains(body, `href="/rutas/programacion">Programación</a>`) ||
		!strings.Contains(body, "Empieza aquí") || strings.Count(body, `class="ruta ruta-mini"`) != 12 || strings.Contains(body, "fase 2") {
		t.Error("portada sin sesión: logo a la portada, rutas enlazadas y Programación disponible")
	}
	n.entrarComoAna()
	_, body = n.get("/")
	if !strings.Contains(body, `<a class="marca" href="/inicio"`) || !strings.Contains(body, `href="/inicio">Ir a tu inicio</a>`) {
		t.Error("con sesión, el logo y el botón de la portada llevan al inicio")
	}
	_, body = n.get("/inicio")
	if !strings.Contains(body, `href="/rutas/docker">Docker</a>`) || strings.Count(body, `class="ruta ruta-tarjeta"`) != 12 || !strings.Contains(body, "Próximamente") {
		t.Error("en el inicio, las rutas enlazan y las que no tienen curso dicen «Próximamente»")
	}

	apagada := navegadorConFlags(t, "")
	_, body = apagada.get("/")
	if strings.Contains(body, "Disponible") || strings.Contains(body, "Empieza aquí") || strings.Count(body, `pildora-pronto">Próximamente</span>`) != 12 {
		t.Error("con el aula apagada ninguna ruta está disponible")
	}

	// Con más rutas abiertas, cada una dice su estado.
	varias := navegadorConFlags(t, "aula,entorno-docker")
	_, body = varias.get("/")
	if strings.Count(body, `<span class="ruta-pildora">Disponible</span>`) != 1 ||
		strings.Count(body, `pildora-pronto">Próximamente</span>`) != 10 {
		t.Error("con Docker abierto, la portada distingue las rutas disponibles de las que vienen")
	}
}

// En la cabecera, el mismo enlace dice el nombre (escritorio) y «Mi cuenta» (móvil, por CSS).
// En el aula, el recordatorio de «Comprobar» viene oculto hasta que se ejecuta el código.
func TestEnlaceMiCuentaYAvisoComprobar(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	n.entrarComoAna()
	n.escoger("py")
	_, body := n.get("/inicio")
	if !strings.Contains(body, `<a class="cabecera-nombre" href="/cuenta"><span class="cabecera-avatar" aria-hidden="true">A</span><span class="nombre-completo">Ana</span><span class="nombre-corto">Mi cuenta</span></a>`) {
		t.Error("falta el enlace «Mi cuenta» de la cabecera")
	}
	_, body = n.get("/aula/programacion/LOG-1.1.1")
	if !strings.Contains(body, `id="aviso-comprobar" role="status" hidden>¿Ya cumple la tarea? Pulsa «Comprobar» para ganar tus XP.`) {
		t.Error("falta el recordatorio de «Comprobar», oculto al abrir")
	}
}

func TestRutaPartesYResumenes(t *testing.T) {
	c := cursoProgramacion(t).SinPartesApagadas(func(string) bool { return false })

	// 1. Sin avance: todos los niveles traen resumen, Parte 1 es Actual y sus totales cuadran (5+3+4+3+2+2=19).
	niveles, _ := calcularRuta(c, map[string]bool{})
	for _, nr := range niveles {
		if strings.TrimSpace(nr.Resumen) == "" {
			t.Errorf("nivel %d (%s) sin resumen", nr.Numero, nr.Nombre)
		}
	}
	inicio := calcularInicio(c, map[string]bool{})
	partes := calcularPartes(c, niveles, inicio.NivelNumero, inicio.Estado)
	esperados := []int{5, 3, 4, 3, 2, 2}
	if len(partes) != 6 {
		t.Fatalf("esperaba 6 partes, obtuve %d", len(partes))
	}
	for i, esp := range esperados {
		p := partes[i]
		if p.Numero != i+1 || strings.TrimSpace(p.Nombre) == "" || strings.TrimSpace(p.Resumen) == "" ||
			len(p.Niveles) != esp || p.RetosTotal != esp*12 || p.RetosHechos != 0 || p.Estado != "nuevo" {
			t.Errorf("parte %d inesperada: %+v", i+1, p)
		}
		if (i == 0 && !p.Actual) || (i > 0 && p.Actual) {
			t.Errorf("sin avance solo Parte 1 debe estar Actual (parte %d: Actual=%v)", i+1, p.Actual)
		}
	}

	// 2. Nivel 1 hecho + 3 retos del nivel 2: Parte 1 en curso (1 de 5 niveles, 15 de 60 retos).
	hechos := hechosHasta(c, 1, 3)
	niveles, _ = calcularRuta(c, hechos)
	inicio = calcularInicio(c, hechos)
	partes = calcularPartes(c, niveles, inicio.NivelNumero, inicio.Estado)
	if partes[0].NivelesHechos != 1 || partes[0].RetosHechos != 15 || partes[0].RetosTotal != 60 ||
		partes[0].Estado != "en-curso" || !partes[0].Actual {
		t.Errorf("parte 1 en curso inesperada: %+v", partes[0])
	}

	// 3. Parte 1 completa (5 niveles): Parte 1 hecha y Parte 2 Actual.
	hechos = hechosHasta(c, 5, 0)
	niveles, _ = calcularRuta(c, hechos)
	inicio = calcularInicio(c, hechos)
	partes = calcularPartes(c, niveles, inicio.NivelNumero, inicio.Estado)
	if partes[0].Estado != "hecho" || partes[0].NivelesHechos != 5 || partes[0].Actual {
		t.Errorf("parte 1 completada inesperada: %+v", partes[0])
	}
	if !partes[1].Actual || partes[1].Estado != "nuevo" {
		t.Errorf("parte 2 debería ser Actual tras completar Parte 1: %+v", partes[1])
	}

	// 4. Todo el curso completado: todas hechas y se enseña la primera.
	hechos = hechosHasta(c, len(c.Niveles), 0)
	niveles, _ = calcularRuta(c, hechos)
	inicio = calcularInicio(c, hechos)
	partes = calcularPartes(c, niveles, inicio.NivelNumero, inicio.Estado)
	for _, p := range partes {
		if p.Estado != "hecho" || p.Actual != (p.Numero == 1) {
			t.Errorf("curso terminado: parte %d estado=%q actual=%v", p.Numero, p.Estado, p.Actual)
		}
	}

	// 5. La ruta HTTP renderiza las 6 partes y los resúmenes de nivel.
	n := navegadorConFlags(t, "aula")
	res, body := n.get("/rutas/programacion")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /rutas/programacion = %d", res.StatusCode)
	}
	for _, want := range []string{
		"Parte 1 · Lógica de programación",
		"Parte 2 · Programación estructurada",
		"Parte 3 · Estructuras de datos",
		"Parte 4 · Algoritmos",
		"Parte 5 · Objetos",
		"Parte 6 · Calidad del código",
	} {
		if !strings.Contains(body, want) {
			t.Errorf("a /rutas/programacion le falta %q", want)
		}
	}
	// Decisión del dueño (2026-12-31): las tarjetas de nivel de Programación van sin descripción,
	// como en la app anterior; el resumen sigue en los datos.
	if strings.Contains(body, "tarjeta-nivel-resumen") {
		t.Error("las tarjetas de /rutas/programacion no deben llevar descripción")
	}

	if calcularPartes(nil, nil, 0, "") != nil {
		t.Error("calcularPartes(nil, ...) debe devolver nil")
	}
	nVacio := &contenido.Nivel{ID: "PRONTO-1", Numero: 1, Nombre: "Pronto"}
	cPronto := &contenido.Curso{
		Slug:    "pronto",
		Niveles: []*contenido.Nivel{nVacio},
		Partes:  []*contenido.Parte{{Numero: 1, Nombre: "Pronto", Niveles: []*contenido.Nivel{nVacio}}},
	}
	partesPronto := calcularPartes(cPronto, []nivelRuta{{Numero: 1, Retos: 0}}, 1, "nuevo")
	if len(partesPronto) != 1 || partesPronto[0].Estado != "pronto" {
		t.Errorf("parte con 0 retos debería tener estado pronto: %+v", partesPronto)
	}
}

func TestRutaSinEleccionDeLenguaje(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse("aula,entorno-docker")})
	if err != nil {
		t.Fatal(err)
	}
	s.cursos["docker"] = cursoDockerSintetico(t)
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()

	// Como el curso no requiere lenguaje, en /rutas/docker no muestra selector de lenguaje.
	res, body := n.get("/rutas/docker")
	if res.StatusCode != 200 {
		t.Fatalf("/rutas/docker = %d", res.StatusCode)
	}
	if strings.Contains(body, `id="lenguaje"`) || strings.Contains(body, "¿Con qué lenguaje") {
		t.Error("un curso sin elección de lenguaje no debe mostrar el bloque #lenguaje")
	}
	if !strings.Contains(body, "Arrancar y detener contenedores.") && !strings.Contains(body, "Contenedores") {
		t.Error("debe mostrar los niveles de la ruta")
	}
	if !strings.Contains(body, `href="/aula/docker/DOCK-1.1.1"`) {
		t.Error("sin elección de lenguaje, el nivel debe enlazar directo al reto")
	}
}

func TestRutaDockerInterruptor(t *testing.T) {
	// Con entorno-docker apagado, /rutas/docker dice Próximamente.
	apagado := navegadorConFlags(t, "aula")
	res, body := apagado.get("/rutas/docker")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `id="titulo-pronto"`) {
		t.Fatalf("con entorno-docker apagado esperaba Próximamente, obtuve %d", res.StatusCode)
	}

	// Con entorno-docker encendido, muestra las 3 partes reales y 8 niveles sin pedir lenguaje.
	encendido := navegadorConFlags(t, "aula,entorno-docker")
	encendido.entrarComoAna()
	res, body = encendido.get("/rutas/docker")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /rutas/docker = %d", res.StatusCode)
	}
	if strings.Contains(body, `id="titulo-pronto"`) || strings.Contains(body, `id="lenguaje"`) {
		t.Error("con entorno-docker encendido no debe mostrar Próximamente ni selector de lenguaje")
	}
	if got := strings.Count(body, `class="tarjeta-nivel `); got != 8 {
		t.Errorf("esperaba 8 niveles en /rutas/docker, hay %d", got)
	}
	if !strings.Contains(body, "Orquestación Multi-Contenedor con Docker Compose") || !strings.Contains(body, `href="/aula/docker/DOCK-1.1.1"`) {
		t.Error("faltan el nivel DOCK-6 o el enlace directo al primer reto DOCK-1.1.1")
	}
}

func TestRutaWebInterruptor(t *testing.T) {
	apagado := navegadorConFlags(t, "aula")
	res, body := apagado.get("/rutas/web")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `id="titulo-pronto"`) {
		t.Fatalf("con entorno-web apagado esperaba Próximamente, obtuve %d", res.StatusCode)
	}

	encendido := navegadorConFlags(t, "aula,entorno-web,entorno-api")
	encendido.entrarComoAna()
	res, body = encendido.get("/rutas/web")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /rutas/web = %d", res.StatusCode)
	}
	if strings.Contains(body, `id="titulo-pronto"`) || strings.Contains(body, `id="lenguaje"`) {
		t.Error("con entorno-web encendido no debe mostrar Próximamente ni selector de lenguaje")
	}
	if got := strings.Count(body, `class="tarjeta-nivel `); got != 10 {
		t.Errorf("esperaba 10 niveles en /rutas/web, hay %d", got)
	}
	if !strings.Contains(body, `href="/aula/web/WEB-1.1.1"`) || !strings.Contains(body, "Frontend: HTML, CSS y JavaScript") {
		t.Error("faltan la parte Frontend o el enlace directo al reto WEB-1.1.1")
	}
}

func TestRutaDatosInterruptor(t *testing.T) {
	apagado := navegadorConFlags(t, "aula")
	res, body := apagado.get("/rutas/datos")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `id="titulo-pronto"`) {
		t.Fatalf("con entorno-sql apagado esperaba Próximamente, obtuve %d", res.StatusCode)
	}

	encendido := navegadorConFlags(t, "aula,entorno-sql,entorno-nosql")
	encendido.entrarComoAna()
	res, body = encendido.get("/rutas/datos")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /rutas/datos = %d", res.StatusCode)
	}
	if strings.Contains(body, `id="titulo-pronto"`) || strings.Contains(body, `id="lenguaje"`) {
		t.Error("con entorno-sql encendido no debe mostrar Próximamente ni selector de lenguaje")
	}
	if got := strings.Count(body, `class="tarjeta-nivel `); got != 16 {
		t.Errorf("esperaba 16 niveles en /rutas/datos, hay %d", got)
	}
	if !strings.Contains(body, `href="/aula/datos/SQL-1.1.1"`) || !strings.Contains(body, "SQL: tablas, consultas y relaciones") {
		t.Error("faltan la parte SQL o el enlace directo al reto SQL-1.1.1")
	}
}

func TestRutasGitYLinuxInterruptor(t *testing.T) {
	casos := []struct {
		slug    string
		flag    string
		niveles int
		reto    string
		texto   string
	}{
		{"git", "entorno-git", 10, "GIT-1.1.1", "git init"},
		{"linux", "entorno-linux", 16, "LIN-1.1.1", "pwd"},
	}
	for _, tc := range casos {
		apagado := navegadorConFlags(t, "aula")
		res, body := apagado.get("/rutas/" + tc.slug)
		if res.StatusCode != http.StatusOK || !strings.Contains(body, `id="titulo-pronto"`) {
			t.Fatalf("con %s apagado /rutas/%s esperaba Próximamente, obtuve %d", tc.flag, tc.slug, res.StatusCode)
		}

		encendido := navegadorConFlags(t, "aula,"+tc.flag)
		encendido.entrarComoAna()
		res, body = encendido.get("/rutas/" + tc.slug)
		if res.StatusCode != http.StatusOK {
			t.Fatalf("GET /rutas/%s = %d", tc.slug, res.StatusCode)
		}
		if strings.Contains(body, `id="titulo-pronto"`) || strings.Contains(body, `id="lenguaje"`) {
			t.Errorf("con %s encendido no debe mostrar Próximamente ni selector de lenguaje", tc.flag)
		}
		if got := strings.Count(body, `class="tarjeta-nivel `); got != tc.niveles {
			t.Errorf("esperaba %d niveles en /rutas/%s, hay %d", tc.niveles, tc.slug, got)
		}
		if !strings.Contains(body, `href="/aula/`+tc.slug+`/`+tc.reto+`"`) {
			t.Errorf("falta enlace directo a %s en /rutas/%s", tc.reto, tc.slug)
		}
	}
}

func TestRutaSeguridadInterruptor(t *testing.T) {
	apagado := navegadorConFlags(t, "aula")
	res, body := apagado.get("/rutas/seguridad")
	if res.StatusCode != http.StatusOK || !strings.Contains(body, `id="titulo-pronto"`) {
		t.Fatalf("con entorno-seguridad apagado esperaba Próximamente, obtuve %d", res.StatusCode)
	}

	encendido := navegadorConFlags(t, "aula,entorno-seguridad")
	encendido.entrarComoAna()
	res, body = encendido.get("/rutas/seguridad")
	if res.StatusCode != http.StatusOK {
		t.Fatalf("GET /rutas/seguridad = %d", res.StatusCode)
	}
	if strings.Contains(body, `id="titulo-pronto"`) || strings.Contains(body, `id="lenguaje"`) {
		t.Error("con entorno-seguridad encendido no debe mostrar Próximamente ni selector de lenguaje")
	}
	if got := strings.Count(body, `class="tarjeta-nivel `); got != 18 {
		t.Errorf("esperaba 18 niveles en /rutas/seguridad, hay %d", got)
	}
	if !strings.Contains(body, `href="/aula/seguridad/SEG-1.1.1"`) || !strings.Contains(body, "Red Team CTF") {
		t.Error("faltan el enlace directo a SEG-1.1.1 o la parte Red Team CTF en /rutas/seguridad")
	}
}

// Palabras acordadas: Ruta, Parte, Nivel y Reto. Las antiguas no se enseñan al estudiante.
func TestPalabrasRetiradas(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,entorno-docker,entorno-web,entorno-git")
	n.entrarComoAna()
	n.escoger("py")
	etiquetas := regexp.MustCompile(`(?s)<!--.*?-->|<[^>]*>`)
	// «Basado en el material … del curso …» cita la fuente original y se conserva.
	fuentes := regexp.MustCompile(`Basado en [^<]*`)
	viejas := regexp.MustCompile(`(?i)\b(áreas?|cursos?|módulos?|modular|taller(es)?|nexus code)\b|\bPaso \d+ de \d+`)
	for _, pagina := range []string{"/", "/inicio", "/cuenta", "/rutas/programacion", "/rutas/docker", "/admin", "/no-existe",
		"/aula/programacion/LOG-1.1.1", "/aula/docker/DOCK-1.1.1", "/aula/web/WEB-1.1.1", "/aula/git/GIT-1.1.1"} {
		_, body := n.get(pagina)
		if v := viejas.FindString(strings.ReplaceAll(etiquetas.ReplaceAllString(fuentes.ReplaceAllString(body, ""), " "), "En curso", "")); v != "" {
			t.Errorf("%s todavía dice %q", pagina, v)
		}
	}
}

// Las páginas de error dicen qué pasó y llevan a un sitio útil, con y sin sesión.
func TestPaginasDeError(t *testing.T) {
	n := navegadorConFlags(t, "aula")
	if res, body := n.get("/no-existe"); res.StatusCode != 404 || !strings.Contains(body, `href="/">Ir a la portada</a>`) {
		t.Errorf("404 sin sesión: %d", res.StatusCode)
	}
	n.entrarComoAna()
	if res, body := n.get("/no-existe"); res.StatusCode != 404 || !strings.Contains(body, `href="/inicio">Ir a tu inicio <`) ||
		!strings.Contains(body, `href="/rutas/programacion">Ver la ruta de Programación</a>`) {
		t.Errorf("404 con sesión: %d", res.StatusCode)
	}
	if res, body := n.get("/admin"); res.StatusCode != 403 || !strings.Contains(body, "Esta página es solo para administradores") {
		t.Errorf("403: %d", res.StatusCode)
	}
}
