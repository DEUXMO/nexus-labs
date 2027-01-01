package contenido

import (
	"strconv"
	"strings"
	"testing"
	"testing/fstest"
)

func TestCargarProgramacion(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["programacion"].SinPartesApagadas(func(string) bool { return false })
	if c == nil || len(c.Niveles) != 19 {
		t.Fatalf("programación debe tener 19 niveles")
	}
	vistos := map[string]bool{}
	for _, n := range c.Niveles {
		if vistos[n.ID] {
			t.Errorf("nivel repetido %s", n.ID)
		}
		vistos[n.ID] = true
	}
	for i := 1; i <= 19; i++ {
		if id := "LOG-" + strconv.Itoa(i); !vistos[id] {
			t.Errorf("falta el nivel %s", id)
		}
	}
	n1 := c.Niveles[0]
	if n1.ID != "LOG-1" || len(n1.Retos) != 12 || len(n1.Pasos) != 4 {
		t.Fatalf("LOG-1 debe ir primero con 12 retos en 4 pasos: %s %d %d", n1.ID, len(n1.Retos), len(n1.Pasos))
	}
	r := c.Reto("LOG-1.2.3")
	if r == nil || r.Nivel != n1 {
		t.Fatal("no encuentra LOG-1.2.3")
	}
	if pos, total := r.NumeroEnPaso(); pos != 3 || total != 3 {
		t.Errorf("LOG-1.2.3 es el reto 3 de 3 de su paso, no %d de %d", pos, total)
	}
	if c.Siguiente(c.Reto("LOG-1.1.1")).ID != "LOG-1.1.2" {
		t.Error("después de LOG-1.1.1 va LOG-1.1.2")
	}
	// Al terminar un nivel se pasa al siguiente nivel publicado, en el orden del curso.
	if s := c.Siguiente(c.Reto("LOG-1.4.3")); s == nil || s.ID != "LOG-11.1.1" {
		t.Errorf("después de LOG-1 va LOG-11, no %v", s)
	}
	var ultimo *Reto
	for _, n := range c.Niveles {
		if len(n.Retos) == 0 {
			continue
		}
		ultimo = n.Retos[len(n.Retos)-1]
		// Cada nivel publicado: 4 pasos de 3 retos (base, trampa y caso), en orden.
		if len(n.Pasos) != 4 || len(n.Retos) != 12 {
			t.Errorf("%s debe tener 12 retos en 4 pasos: %d en %d", n.ID, len(n.Retos), len(n.Pasos))
			continue
		}
		for i, r := range n.Retos {
			paso, tipo := i/3+1, []string{"base", "trampa", "caso"}[i%3]
			if want := n.ID + "." + strconv.Itoa(paso) + "." + strconv.Itoa(i%3+1); r.ID != want || r.Paso != paso || r.Tipo != tipo {
				t.Errorf("%s: el reto %d debería ser %s (paso %d, %s)", r.ID, i+1, want, paso, tipo)
			}
		}
	}
	if c.Siguiente(ultimo) != nil {
		t.Error("tras el último reto publicado no hay siguiente")
	}
	if p := c.PrimeroPendiente(map[string]bool{"LOG-1.1.1": true, "LOG-1.1.2": true}); p.ID != "LOG-1.1.3" {
		t.Errorf("debe continuar en LOG-1.1.3, no %s", p.ID)
	}
	if c.Entorno != "programacion" || !c.RequiereLenguaje() || c.EntornoDe(r) != "programacion" {
		t.Errorf("metadatos del curso: entorno=%q requiere=%v entornoDe=%q", c.Entorno, c.RequiereLenguaje(), c.EntornoDe(r))
	}
	if l := c.BuscarLenguaje("py"); l == nil || l.Nombre != "Python" {
		t.Errorf("BuscarLenguaje(py): %+v", l)
	}
	// Las 6 partes suman 5+3+4+3+2+2=19 niveles y cada nivel lleva resumen y parte asignada.
	esperadosPorParte := []struct {
		numero  int
		nombre  string
		niveles int
	}{
		{1, "Lógica de programación", 5},
		{2, "Programación estructurada", 3},
		{3, "Estructuras de datos", 4},
		{4, "Algoritmos", 3},
		{5, "Objetos", 2},
		{6, "Calidad del código", 2},
	}
	if len(c.Partes) != len(esperadosPorParte) {
		t.Fatalf("programación debe tener %d partes, tiene %d", len(esperadosPorParte), len(c.Partes))
	}
	totalPartes := 0
	for i, esp := range esperadosPorParte {
		p := c.Partes[i]
		if p.Numero != esp.numero || p.Nombre != esp.nombre || p.Resumen == "" || len(p.Niveles) != esp.niveles {
			t.Errorf("parte %d: got=(%d, %q, %q, %d niveles), esperaba (%d, %q, %d niveles)", i+1, p.Numero, p.Nombre, p.Resumen, len(p.Niveles), esp.numero, esp.nombre, esp.niveles)
		}
		for _, n := range p.Niveles {
			if n.Parte != p.Numero {
				t.Errorf("nivel %s tiene Parte=%d, esperaba %d", n.ID, n.Parte, p.Numero)
			}
			totalPartes++
		}
	}
	if totalPartes != 19 {
		t.Errorf("las 6 partes deben sumar 19 niveles, suman %d", totalPartes)
	}
	for _, n := range c.Niveles {
		if strings.TrimSpace(n.Resumen) == "" {
			t.Errorf("nivel %s sin resumen de 1 línea", n.ID)
		}
	}
}

func TestCargarWeb(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["web"]
	if c == nil || len(c.Partes) != 3 || len(c.Niveles) != 10 {
		t.Fatalf("web debe tener 3 partes y 10 niveles, tiene %v", c)
	}
	if c.Entorno != "web" || c.RequiereLenguaje() {
		t.Errorf("metadatos de web inesperados: entorno=%q requiereLenguaje=%v", c.Entorno, c.RequiereLenguaje())
	}
	// WEB-9 llegó después, pero se aprende tras WEB-4: los ids no cambian, solo el orden.
	// WEB-10 es el proyecto final: 12 retos (4 pasos de 3) en el taller web.
	orden := []string{"WEB-1", "WEB-2", "WEB-3", "WEB-4", "WEB-9", "WEB-5", "WEB-6", "WEB-7", "WEB-8", "WEB-10"}
	total := 0
	for i, n := range c.Niveles {
		if n.ID != orden[i] {
			t.Errorf("nivel %d: id=%q, esperaba %q", i+1, n.ID, orden[i])
		}
		quiere := 4
		if n.ID == "WEB-10" {
			quiere = 12
		}
		if len(n.Retos) != quiere {
			t.Errorf("%s debe tener %d retos, tiene %d", n.ID, quiere, len(n.Retos))
		}
		wantEnv := "web"
		if i >= 3 && n.ID != "WEB-9" && n.ID != "WEB-10" {
			wantEnv = "api"
		}
		for _, r := range n.Retos {
			total++
			if c.EntornoDe(r) != wantEnv {
				t.Errorf("%s: EntornoDe=%q, esperaba %q", r.ID, c.EntornoDe(r), wantEnv)
			}
		}
	}
	if total != 48 {
		t.Errorf("web debe sumar 48 retos, suma %d", total)
	}
	for de, a := range map[string]string{"WEB-4.4.1": "WEB-9.1.1", "WEB-9.4.1": "WEB-5.1.1", "WEB-8.4.1": "WEB-10.1.1", "WEB-10.1.3": "WEB-10.2.1"} {
		if s := c.Siguiente(c.Reto(de)); s == nil || s.ID != a {
			t.Errorf("después de %s va %s, no %v", de, a, s)
		}
	}
}

func TestCargarSeo(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["seo"]
	if c == nil || len(c.Partes) != 4 || len(c.Niveles) != 10 {
		t.Fatalf("seo debe tener 4 partes y 10 niveles, tiene %v", c)
	}
	if c.Entorno != "web" || c.RequiereLenguaje() {
		t.Errorf("metadatos de seo inesperados: entorno=%q requiereLenguaje=%v", c.Entorno, c.RequiereLenguaje())
	}
	// Cada nivel: 12 retos (4 pasos de 3) en el taller Web.
	for i, n := range c.Niveles {
		if want := "SEO-" + strconv.Itoa(i+1); n.ID != want || len(n.Pasos) != 4 || len(n.Retos) != 12 {
			t.Fatalf("%s debe tener 4 pasos y 12 retos: %+v", want, n)
		}
		for _, r := range n.Retos {
			// SEO-10 termina con un revisor en Python: sus pasos 3 y 4 van en el editor de Programación.
			if n.ID == "SEO-10" && r.Paso >= 3 {
				if c.EntornoDe(r) != "programacion" {
					t.Errorf("%s: EntornoDe=%q, esperaba programacion", r.ID, c.EntornoDe(r))
				}
				continue
			}
			if c.EntornoDe(r) != "web" {
				t.Errorf("%s: EntornoDe=%q, esperaba web", r.ID, c.EntornoDe(r))
			}
			if !strings.Contains(strings.Join(strings.Fields(string(r.Comprobar)), ""), `"validador":"`+r.ID+`"`) {
				t.Errorf("%s: el validador debe llevar el id del reto: %s", r.ID, r.Comprobar)
			}
		}
	}
	if s := c.Siguiente(c.Reto("SEO-1.4.3")); s == nil || s.ID != "SEO-2.1.1" {
		t.Errorf("después de SEO-1.4.3 va SEO-2.1.1, no %v", s)
	}
}

func TestCargarDatos(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["datos"]
	if c == nil || len(c.Partes) != 4 || len(c.Niveles) != 28 {
		t.Fatalf("datos debe tener 4 partes y 28 niveles, tiene %v", c)
	}
	if c.Entorno != "sql" || c.RequiereLenguaje() {
		t.Errorf("metadatos de datos inesperados: entorno=%q requiereLenguaje=%v", c.Entorno, c.RequiereLenguaje())
	}
	total := 0
	for i, n := range c.Niveles {
		wantID := "SQL-" + strconv.Itoa(i+1)
		wantEnv := "sql"
		if i >= 8 {
			wantID = "NOSQL-" + strconv.Itoa(i-7)
			wantEnv = "nosql"
		}
		if i >= 16 {
			wantID = "REDIS-" + strconv.Itoa(i-15)
			wantEnv = "redis"
		}
		if i >= 22 {
			wantID = "NEO-" + strconv.Itoa(i-21)
			wantEnv = "neo4j"
		}
		if n.ID != wantID {
			t.Errorf("nivel %d: id=%q, esperaba %q", i+1, n.ID, wantID)
		}
		if len(n.Retos) != 4 {
			t.Errorf("%s debe tener 4 retos, tiene %d", n.ID, len(n.Retos))
		}
		for _, r := range n.Retos {
			total++
			if c.EntornoDe(r) != wantEnv {
				t.Errorf("%s: EntornoDe=%q, esperaba %q", r.ID, c.EntornoDe(r), wantEnv)
			}
		}
	}
	if total != 112 {
		t.Errorf("datos debe sumar 112 retos, suma %d", total)
	}
}

func TestCargarGitLinuxQARedesNubeEIA(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	casos := []struct {
		slug    string
		prefijo string
		partes  int
		niveles int
		retos   int
		entorno string
		// El proyecto final cierra el curso con 12 retos (4 pasos de 3); los demás niveles tienen 4.
		proyecto string
		// Niveles que llegaron después y se aprenden antes: los ids no cambian, solo el orden.
		orden []string
	}{
		{"git", "GIT", 4, 10, 48, "git", "GIT-10", nil},
		{"linux", "LIN", 5, 16, 72, "linux", "LIN-11",
			[]string{"LIN-1", "LIN-2", "LIN-3", "LIN-4", "LIN-5", "LIN-6", "LIN-12", "LIN-7", "LIN-8", "LIN-9", "LIN-10", "LIN-13", "LIN-14", "LIN-15", "LIN-16", "LIN-11"}},
		{"qa", "QA", 4, 10, 40, "qa", "", nil},
		{"redes", "RED", 4, 10, 40, "redes-vm", "", nil},
		{"nube", "NUBE", 4, 10, 40, "nube-vm", "", nil},
		{"ia", "IA", 4, 10, 40, "ia", "", nil},
	}
	for _, tc := range casos {
		c := cursos[tc.slug]
		if c == nil || len(c.Partes) != tc.partes || len(c.Niveles) != tc.niveles {
			t.Fatalf("%s debe tener %d partes y %d niveles, tiene %v", tc.slug, tc.partes, tc.niveles, c)
		}
		if c.Entorno != tc.entorno || c.RequiereLenguaje() {
			t.Errorf("%s metadatos inesperados: entorno=%q requiereLenguaje=%v", tc.slug, c.Entorno, c.RequiereLenguaje())
		}
		total := 0
		for i, n := range c.Niveles {
			wantID := tc.prefijo + "-" + strconv.Itoa(i+1)
			if tc.orden != nil {
				wantID = tc.orden[i]
			}
			if n.ID != wantID {
				t.Errorf("%s nivel %d: id=%q, esperaba %q", tc.slug, i+1, n.ID, wantID)
			}
			quiere := 4
			if n.ID == tc.proyecto {
				quiere = 12
			}
			if len(n.Retos) != quiere {
				t.Errorf("%s debe tener %d retos, tiene %d", n.ID, quiere, len(n.Retos))
			}
			for _, r := range n.Retos {
				total++
				if c.EntornoDe(r) != tc.entorno {
					t.Errorf("%s: EntornoDe=%q, esperaba %q", r.ID, c.EntornoDe(r), tc.entorno)
				}
			}
		}
		if total != tc.retos {
			t.Errorf("%s debe sumar %d retos, suma %d", tc.slug, tc.retos, total)
		}
	}
}

func TestCargarSeguridad(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["seguridad"]
	// SEG-19 y SEG-20 (equipo azul) van en la parte 2, entre SEG-3 y SEG-4. Los IDs SEG-n nunca cambian,
	// así nadie pierde lo que ya hizo.
	orden := []string{"SEG-1", "SEG-2", "SEG-3", "SEG-19", "SEG-20", "SEG-4", "SEG-5", "SEG-6", "SEG-7", "SEG-8",
		"SEG-9", "SEG-10", "SEG-11", "SEG-12", "SEG-13", "SEG-14", "SEG-15", "SEG-16"}
	// Entorno de los niveles que no se hacen en el laboratorio de Seguridad.
	entornoDe := map[string]string{"SEG-19": "linux", "SEG-20": "programacion"}
	if c == nil || len(c.Partes) != 4 || len(c.Niveles) != len(orden) {
		t.Fatalf("seguridad debe tener 4 partes y %d niveles, tiene %v", len(orden), c)
	}
	if c.Entorno != "seguridad" || c.RequiereLenguaje() {
		t.Errorf("seguridad metadatos inesperados: entorno=%q requiereLenguaje=%v", c.Entorno, c.RequiereLenguaje())
	}
	total := 0
	for i, n := range c.Niveles {
		if n.ID != orden[i] {
			t.Errorf("seguridad nivel %d: id=%q, esperaba %q", i+1, n.ID, orden[i])
		}
		quiere, retos := "seguridad", 4
		if e, ok := entornoDe[n.ID]; ok {
			quiere, retos = e, 12
		}
		if len(n.Retos) != retos {
			t.Errorf("%s debe tener %d retos, tiene %d", n.ID, retos, len(n.Retos))
		}
		for _, r := range n.Retos {
			total++
			if c.EntornoDe(r) != quiere {
				t.Errorf("%s: EntornoDe=%q, esperaba %s", r.ID, c.EntornoDe(r), quiere)
			}
			if len(r.Comprobar) == 0 || (quiere != "programacion" && len(r.Escenario) == 0) {
				t.Errorf("%s: faltan escenario o comprobar", r.ID)
			}
		}
	}
	if total != 88 {
		t.Errorf("seguridad debe sumar 88 retos, suma %d", total)
	}
}

func TestCargarDocker(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["docker"]
	if c == nil || len(c.Niveles) != 8 {
		t.Fatalf("docker debe tener 8 niveles, tiene %v", c)
	}
	if c.Entorno != "docker" || c.RequiereLenguaje() {
		t.Errorf("metadatos de docker inesperados: entorno=%q requiereLenguaje=%v", c.Entorno, c.RequiereLenguaje())
	}

	totalRetos := 0
	for i, n := range c.Niveles {
		wantID := "DOCK-" + strconv.Itoa(i+1)
		if n.ID != wantID {
			t.Errorf("nivel %d: id=%q, esperaba %q", i+1, n.ID, wantID)
		}
		if len(n.Pasos) != 4 || len(n.Retos) != 12 {
			t.Errorf("%s debe tener 12 retos en 4 pasos: %d en %d", n.ID, len(n.Retos), len(n.Pasos))
			continue
		}
		if strings.TrimSpace(n.Resumen) == "" {
			t.Errorf("nivel %s sin resumen de 1 línea", n.ID)
		}
		for j, r := range n.Retos {
			totalRetos++
			paso, tipo := j/3+1, []string{"base", "trampa", "caso"}[j%3]
			wantReto := n.ID + "." + strconv.Itoa(paso) + "." + strconv.Itoa(j%3+1)
			if r.ID != wantReto || r.Paso != paso || r.Tipo != tipo {
				t.Errorf("%s: reto %d got=(%q, paso %d, %s), want=%q", n.ID, j+1, r.ID, r.Paso, r.Tipo, wantReto)
			}
			if c.EntornoDe(r) != "docker" {
				t.Errorf("%s: EntornoDe=%q, esperaba docker", r.ID, c.EntornoDe(r))
			}
			if len(r.Escenario) == 0 || len(r.Comprobar) == 0 {
				t.Errorf("%s: faltan escenario o comprobar", r.ID)
			}
		}
	}
	if totalRetos != 96 {
		t.Errorf("docker debe tener 96 retos, suman %d", totalRetos)
	}
	if s := c.Siguiente(c.Reto("DOCK-1.4.3")); s == nil || s.ID != "DOCK-2.1.1" {
		t.Errorf("después de DOCK-1.4.3 va DOCK-2.1.1, no %v", s)
	}
	if c.Siguiente(c.Reto("DOCK-8.4.3")) != nil {
		t.Error("tras DOCK-8.4.3 no hay siguiente")
	}

	esperados := []int{3, 2, 3}
	if len(c.Partes) != len(esperados) {
		t.Fatalf("docker debe tener 3 partes, tiene %d", len(c.Partes))
	}
	suma := 0
	for i, wantLen := range esperados {
		p := c.Partes[i]
		if p.Numero != i+1 || strings.TrimSpace(p.Nombre) == "" || strings.TrimSpace(p.Resumen) == "" || len(p.Niveles) != wantLen {
			t.Errorf("parte %d inesperada: num=%d nombre=%q niveles=%d (esperaba %d)", i+1, p.Numero, p.Nombre, len(p.Niveles), wantLen)
		}
		for _, n := range p.Niveles {
			if n.Parte != p.Numero {
				t.Errorf("nivel %s tiene Parte=%d, esperaba %d", n.ID, n.Parte, p.Numero)
			}
			suma++
		}
	}
	if suma != 8 {
		t.Errorf("las 3 partes de docker deben sumar 8 niveles, suman %d", suma)
	}
}

func TestHTMLEnLinea(t *testing.T) {
	got := string(HTMLEnLinea("Muestra `<b>`\n\ny **ojo**."))
	if got != "Muestra <code>&lt;b&gt;</code> y <strong>ojo</strong>." {
		t.Errorf("en una línea, escapado y con formato: %q", got)
	}
}

func TestHTMLEscapaYDaFormato(t *testing.T) {
	got := string(HTML("Usa `print(\"<b>\")` y **ojo** con *esto*.\n\n<script>alert(1)</script> ``a `b` c``"))
	want := `<p>Usa <code>print(&#34;&lt;b&gt;&#34;)</code> y <strong>ojo</strong> con <em>esto</em>.</p>` +
		`<p>&lt;script&gt;alert(1)&lt;/script&gt; <code>a ` + "`b`" + ` c</code></p>`
	if got != want {
		t.Errorf("\n got: %s\nwant: %s", got, want)
	}
	if strings.Contains(string(HTML("`**no**`")), "<strong>") {
		t.Error("dentro del código no se aplica formato")
	}
}

// Un error en los archivos de contenido debe parar el arranque con un mensaje que diga dónde está.
func TestContenidoMalFormadoFalla(t *testing.T) {
	indice := `{"nombre":"P","niveles":[{"id":"LOG-1","nombre":"Uno"},{"id":"LOG-2","nombre":"Dos"}]}`
	reto := func(id string, paso int, extra string) string {
		return `{"id":"` + id + `","paso":` + strconv.Itoa(paso) + `,"titulo":"T","explicacion":"e","tarea":"t","pista":"p",` +
			`"inicial":{"py":"x","js":"x"},"comprobar":{"casos":[]}` + extra + `}`
	}
	nivel := func(id, nombre string, retos ...string) string {
		return `{"id":"` + id + `","nombre":"` + nombre + `","pasos":["a"],"retos":[` + strings.Join(retos, ",") + `]}`
	}
	casos := map[string]map[string]string{
		"sin índice":               {},
		"índice roto":              {"p/indice.json": "{"},
		"nivel roto":               {"p/indice.json": indice, "p/LOG-1.json": "{"},
		"nombre distinto":          {"p/indice.json": indice, "p/LOG-1.json": nivel("LOG-1", "Otro")},
		"id de otro nivel":         {"p/indice.json": indice, "p/LOG-1.json": nivel("LOG-1", "Uno", reto("LOG-2.1.1", 1, ""))},
		"paso inexistente":         {"p/indice.json": indice, "p/LOG-1.json": nivel("LOG-1", "Uno", reto("LOG-1.2.1", 2, ""))},
		"reto repetido":            {"p/indice.json": indice, "p/LOG-1.json": nivel("LOG-1", "Uno", reto("LOG-1.1.1", 1, ""), reto("LOG-1.1.1", 1, ""))},
		"falta texto en un idioma": {"p/indice.json": indice, "p/LOG-1.json": nivel("LOG-1", "Uno", strings.Replace(reto("LOG-1.1.1", 1, ""), `"tarea":"t"`, `"tarea":{"py":"t"}`, 1))},
		"falta comprobación":       {"p/indice.json": indice, "p/LOG-1.json": nivel("LOG-1", "Uno", strings.Replace(reto("LOG-1.1.1", 1, ""), `,"comprobar":{"casos":[]}`, "", 1))},
		"parte con nivel ajeno":    {"p/indice.json": `{"nombre":"P","partes":[{"numero":1,"nombre":"Base","niveles":["LOG-1","LOG-99"]}],"niveles":[{"id":"LOG-1","nombre":"Uno"},{"id":"LOG-2","nombre":"Dos"}]}`},
		"parte con nivel repetido": {"p/indice.json": `{"nombre":"P","partes":[{"numero":1,"nombre":"A","niveles":["LOG-1"]},{"numero":2,"nombre":"B","niveles":["LOG-1","LOG-2"]}],"niveles":[{"id":"LOG-1","nombre":"Uno"},{"id":"LOG-2","nombre":"Dos"}]}`},
		"parte omite nivel":        {"p/indice.json": `{"nombre":"P","partes":[{"numero":1,"nombre":"Base","niveles":["LOG-1"]}],"niveles":[{"id":"LOG-1","nombre":"Uno"},{"id":"LOG-2","nombre":"Dos"}]}`},
		"parte repetida":           {"p/indice.json": `{"nombre":"P","partes":[{"numero":1,"nombre":"A","niveles":["LOG-1"]},{"numero":1,"nombre":"B","niveles":["LOG-2"]}],"niveles":[{"id":"LOG-1","nombre":"Uno"},{"id":"LOG-2","nombre":"Dos"}]}`},
		"parte sin niveles":        {"p/indice.json": `{"nombre":"P","partes":[{"numero":1,"nombre":"A","niveles":[]}],"niveles":[{"id":"LOG-1","nombre":"Uno"}]}`},
		"parte inválida":           {"p/indice.json": `{"nombre":"P","partes":[{"numero":0,"nombre":"","niveles":["LOG-1"]}],"niveles":[{"id":"LOG-1","nombre":"Uno"}]}`},
		"lenguaje vacío":           {"p/indice.json": `{"nombre":"P","lenguajes":[""],"niveles":[{"id":"LOG-1","nombre":"Uno"}]}`},
	}
	casos["falta explicación en curso único"] = map[string]string{
		"p/indice.json": `{"nombre":"P","lenguajes":[],"niveles":[{"id":"LOG-1","nombre":"Uno"}]}`,
		"p/LOG-1.json":  `{"id":"LOG-1","nombre":"Uno","pasos":["a"],"retos":[{"id":"LOG-1.1.1","paso":1,"titulo":"T","explicacion":"","tarea":"t","pista":"p","inicial":"x","comprobar":{"ok":true}}]}`,
	}
	conVariante := func(v string) string {
		return `{"nombre":"P","niveles":[{"id":"LOG-1","nombre":"Uno"}],"variantes":[` + v + `]}`
	}
	uno := nivel("LOG-1", "Uno", reto("LOG-1.1.1", 1, ""))
	casos["variante sin lenguaje"] = map[string]string{"p/indice.json": conVariante(`{"niveles":[]}`), "p/LOG-1.json": uno}
	casos["variante repite lenguaje"] = map[string]string{"p/indice.json": conVariante(`{"lenguaje":"py","niveles":[]}`), "p/LOG-1.json": uno}
	casos["variante sin retos"] = map[string]string{"p/indice.json": conVariante(`{"lenguaje":"cob","niveles":[{"id":"COB-1","nombre":"Uno"}]}`), "p/LOG-1.json": uno}
	casos["variante repite reto"] = map[string]string{"p/indice.json": conVariante(`{"lenguaje":"cob","niveles":[{"id":"LOG-1","nombre":"Uno"}]}`), "p/LOG-1.json": strings.Replace(uno, `{"py":"x","js":"x"}`, `"x"`, 1)}
	for nombre, archivos := range casos {
		fsys := fstest.MapFS{}
		for k, v := range archivos {
			fsys[k] = &fstest.MapFile{Data: []byte(v)}
		}
		if _, err := cargarCurso(fsys, "p"); err == nil {
			t.Errorf("%s: debería fallar al cargar", nombre)
		}
	}
	// Bien formado: el nivel sin archivo queda sin retos y el curso sigue en el siguiente publicado.
	fsys := fstest.MapFS{
		"p/indice.json": {Data: []byte(`{"nombre":"P","niveles":[{"id":"LOG-1","nombre":"Uno"},{"id":"LOG-2","nombre":"Dos"},{"id":"LOG-3","nombre":"Tres"}]}`)},
		"p/LOG-1.json":  {Data: []byte(nivel("LOG-1", "Uno", reto("LOG-1.1.1", 1, "")))},
		"p/LOG-3.json":  {Data: []byte(nivel("LOG-3", "Tres", reto("LOG-3.1.1", 1, "")))},
	}
	c, err := cargarCurso(fsys, "p")
	if err != nil {
		t.Fatal(err)
	}
	if sig := c.Siguiente(c.Reto("LOG-1.1.1")); sig == nil || sig.ID != "LOG-3.1.1" {
		t.Errorf("tras LOG-1 sin más retos se salta el nivel vacío LOG-2: %v", sig)
	}
	if p := c.PrimeroPendiente(map[string]bool{"LOG-1.1.1": true, "LOG-3.1.1": true}); p.ID != "LOG-1.1.1" {
		t.Errorf("con todo hecho vuelve al primero, no a %s", p.ID)
	}
	if (&Curso{}).Primero() != nil {
		t.Error("un curso sin retos no tiene primero")
	}
}

// COBOL se escoge en Programación, pero trae sus propios niveles: los de Python y JavaScript no cambian.
func TestLenguajeConNivelesPropios(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["programacion"]
	var ids []string
	for _, l := range c.Opciones() {
		ids = append(ids, l.ID)
	}
	if got := strings.Join(ids, ","); got != "py,js,cob,asm,c,lua,pro,for,ftn,ts" {
		t.Errorf("opciones de Programación: %s", got)
	}
	v := c.Variante("cob")
	if v == nil || c.Para("cob") != v || c.Para("py") != c || c.Para("") != c || c.Variante("js") != nil {
		t.Fatal("COBOL tiene niveles propios; Python y JavaScript comparten los del curso")
	}
	if v.Slug != c.Slug || v.Entorno != c.Entorno || len(v.Lenguajes) != 1 || v.RequiereLenguaje() {
		t.Errorf("COBOL: slug %q, entorno %q, lenguajes %v", v.Slug, v.Entorno, v.Lenguajes)
	}
	if len(v.Niveles) != 8 || v.Niveles[7].ID != "COB-8" || v.Primero().ID != "COB-1.1.1" || len(v.Niveles[0].Pasos) != 4 || len(v.Niveles[0].Retos) != 12 {
		t.Errorf("COB-1 debe tener 12 retos en 4 pasos")
	}
	for _, nivel := range v.Niveles {
		if len(nivel.Retos) != 12 || len(nivel.Pasos) != 4 {
			t.Errorf("%s debe tener 12 retos en 4 pasos", nivel.ID)
		}
		for i, r := range nivel.Retos {
			want := nivel.ID + "." + strconv.Itoa(i/3+1) + "." + strconv.Itoa(i%3+1)
			if r.ID != want || r.Tipo != []string{"base", "trampa", "caso"}[i%3] || v.EntornoDe(r) != "programacion" {
				t.Errorf("reto %d: %s (%s, %s), esperaba %s", i+1, r.ID, r.Tipo, v.EntornoDe(r), want)
			}
		}
	}
	if !v.Reto("COB-1.1.1").Inicial.Vacio("cob") || v.Reto("COB-1.1.2").Inicial.Vacio("cob") {
		t.Error("COB-1.1.1 empieza con el editor vacío y COB-1.1.2 con código")
	}
	if c.Reto("COB-1.1.1") != nil || v.Reto("LOG-1.1.1") != nil || c.BuscarReto("COB-1.1.1") == nil || c.BuscarReto("LOG-1.1.1") == nil || c.BuscarReto("COB-9.9.9") != nil {
		t.Error("cada lenguaje tiene sus retos, y BuscarReto los encuentra todos")
	}
	if n := (*Curso)(nil); n.RequiereLenguaje() || n.BuscarLenguaje("py") != nil || n.Variantes() != nil {
		t.Error("un curso nulo no ofrece lenguajes")
	}
}

func TestCursoSinLenguajesYPorLenguajeTexto(t *testing.T) {
	// Curso sintético de herramienta única ("lenguajes": []) con escenario y sin inicial.
	fsys := fstest.MapFS{
		"docker/indice.json": {Data: []byte(`{
			"nombre": "Docker",
			"lenguajes": [],
			"niveles": [{"id":"DOCK-1","nombre":"Contenedores","resumen":"Arrancar y detener contenedores."}]
		}`)},
		"docker/DOCK-1.json": {Data: []byte(`{
			"id": "DOCK-1",
			"nombre": "Contenedores",
			"pasos": ["Primer paso"],
			"retos": [{
				"id": "DOCK-1.1.1",
				"paso": 1,
				"tipo": "base",
				"titulo": "Listar contenedores",
				"entorno": "docker-cli",
				"explicacion": "Usa ` + "`docker ps`" + ` para listar.",
				"ejemplo": "docker ps -a",
				"despues": "Muestra activos y detenidos.",
				"tarea": "Lista los contenedores.",
				"pista": "Escribe ` + "`docker ps`" + `.",
				"escenario": {"contenedores": ["web"]},
				"comprobar": {"comando": "docker ps"},
				"exito": "¡Bien!"
			}]
		}`)},
		"vacio/nota.txt": {Data: []byte("no es un curso")},
	}
	cursos, err := CargarFS(fsys)
	if err != nil {
		t.Fatal(err)
	}
	if len(cursos) != 1 || cursos["docker"] == nil {
		t.Fatalf("cargarTodos debió descubrir solo docker: %+v", cursos)
	}
	c := cursos["docker"]
	if c.Entorno != "docker" || c.RequiereLenguaje() || len(c.Lenguajes) != 0 {
		t.Errorf("curso sin lenguajes: entorno=%q requiere=%v lenguajes=%v", c.Entorno, c.RequiereLenguaje(), c.Lenguajes)
	}
	if len(c.Opciones()) != 0 || c.BuscarLenguaje("py") != nil {
		t.Error("curso sin lenguajes no debe devolver opciones")
	}
	r := c.Reto("DOCK-1.1.1")
	if r == nil || c.EntornoDe(r) != "docker-cli" || c.EntornoDe(nil) != "docker" {
		t.Errorf("entorno del reto: %q / %q", c.EntornoDe(r), c.EntornoDe(nil))
	}
	if r.Explicacion.Texto("") != "Usa `docker ps` para listar." || r.Tarea.Texto("otro") != "Lista los contenedores." {
		t.Errorf("Texto() con cadena plana falló: %q / %q", r.Explicacion.Texto(""), r.Tarea.Texto("otro"))
	}
	// Curso de herramienta única con varios archivos en inicial y sin escenario debe cargar bien.
	fsys["docker/DOCK-1.json"] = &fstest.MapFile{Data: []byte(`{
		"id": "DOCK-1",
		"nombre": "Contenedores",
		"pasos": ["Primer paso"],
		"retos": [{
			"id": "DOCK-1.1.1",
			"paso": 1,
			"titulo": "Página con script",
			"explicacion": "e",
			"tarea": "t",
			"pista": "p",
			"inicial": {"index.html": "<h1>Hola</h1>", "js": "console.log(1)"},
			"comprobar": {"ok": true}
		}]
	}`)}
	cMulti, err := cargarCurso(fsys, "docker")
	if err != nil {
		t.Fatalf("curso sin lenguajes con inicial multi-archivo debería cargar: %v", err)
	}
	rMulti := cMulti.Reto("DOCK-1.1.1")
	if rMulti == nil || rMulti.Inicial["index.html"] != "<h1>Hola</h1>" || rMulti.Inicial["js"] != "console.log(1)" {
		t.Errorf("inicial multi-archivo inesperado: %+v", rMulti)
	}
	// Si no tiene escenario ni inicial (ni siquiera con cadenas vacías), debe fallar.
	fsys["docker/DOCK-1.json"] = &fstest.MapFile{Data: []byte(`{
		"id": "DOCK-1",
		"nombre": "Contenedores",
		"pasos": ["Primer paso"],
		"retos": [{
			"id": "DOCK-1.1.1",
			"paso": 1,
			"titulo": "Sin inicial ni escenario",
			"explicacion": "e",
			"tarea": "t",
			"pista": "p",
			"comprobar": {"ok": true}
		}]
	}`)}
	if _, err := cargarCurso(fsys, "docker"); err == nil {
		t.Error("sin lenguajes, sin inicial y sin escenario debe fallar")
	}

	// CargarFS ignora archivos en la raíz, propaga error en subcarpetas rotas y resuelve lenguaje desconocido ("go").
	if _, err := CargarFS(fstest.MapFS{"nota.txt": {Data: []byte("suelto")}, "roto/indice.json": {Data: []byte("{")}}); err == nil {
		t.Error("CargarFS debe propagar error de indice.json roto")
	}
	goFS := fstest.MapFS{
		"nota.txt":       {Data: []byte("ignorar")},
		"go/indice.json": {Data: []byte(`{"nombre":"Go","lenguajes":["go"],"niveles":[{"id":"GO-1","nombre":"Bases"}]}`)},
		"go/GO-1.json":   {Data: []byte(`{"id":"GO-1","nombre":"Bases","pasos":["Paso"],"retos":[{"id":"GO-1.1.1","paso":1,"titulo":"Hola","explicacion":"e","tarea":"t","pista":"p","inicial":"fmt.Println()","comprobar":{"ok":true}}]}`)},
	}
	cursosGo, err := CargarFS(goFS)
	if err != nil {
		t.Fatalf("curso con lenguaje go falló: %v", err)
	}
	if got := cursosGo["go"].Lenguajes; len(got) != 1 || got[0] != (Lenguaje{ID: "go", Nombre: "go"}) {
		t.Errorf("lenguaje desconocido inesperado: %+v", got)
	}

	// Receptores nil y PorLenguaje.TieneContenido en casos vacíos/espacios/con texto.
	var nilCurso *Curso
	if nilCurso.BuscarLenguaje("py") != nil || len(nilCurso.Opciones()) != 0 || nilCurso.EntornoDe(nil) != "" {
		t.Error("métodos sobre *Curso nil deben devolver nil / vacío")
	}
	if (PorLenguaje{}).TieneContenido() || (PorLenguaje{"a": "  \t\n "}).TieneContenido() || !(PorLenguaje{"a": "ok"}).TieneContenido() {
		t.Error("TieneContenido devolvió resultado inesperado")
	}
}

// Un inicial "" es un editor vacío a propósito; si falta la clave del lenguaje, es un olvido.
func TestInicialVacioAProposito(t *testing.T) {
	cargar := func(inicial string) (map[string]*Curso, error) {
		return CargarFS(fstest.MapFS{
			"p/indice.json": {Data: []byte(`{"nombre":"P","niveles":[{"id":"LOG-1","nombre":"Uno"}]}`)},
			"p/LOG-1.json": {Data: []byte(`{"id":"LOG-1","nombre":"Uno","pasos":["a"],"retos":[{"id":"LOG-1.1.1","paso":1,"titulo":"T",` +
				`"explicacion":"e","tarea":"t","pista":"p","inicial":` + inicial + `,"comprobar":{"ok":true}}]}`)},
		})
	}
	cursos, err := cargar(`{"py":"","js":"x"}`)
	if err != nil {
		t.Fatalf("un inicial vacío a propósito debe cargar: %v", err)
	}
	if r := cursos["p"].Reto("LOG-1.1.1"); !r.Inicial.Vacio("py") || r.Inicial.Vacio("js") {
		t.Errorf("solo Python está vacío: %+v", r.Inicial)
	}
	for _, malo := range []string{`{"js":"x"}`, `{"py":"  ","js":"x"}`} {
		if _, err := cargar(malo); err == nil {
			t.Errorf("inicial %s debería fallar: parece un olvido", malo)
		}
	}
}

// El plan aprobado para el nivel 1 en Python: Base y Caso desde cero, Trampa con código.
func TestNivel1PythonDesdeCero(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	for _, n := range cursos["programacion"].Niveles {
		for _, r := range n.Retos {
			quiere := n.ID == "LOG-1" && r.Tipo != "trampa"
			if r.Inicial.Vacio("py") != quiere {
				t.Errorf("%s (%s): editor vacío en Python = %v, se esperaba %v", r.ID, r.Tipo, !quiere, quiere)
			}
			if r.Inicial.Vacio("js") {
				t.Errorf("%s: JavaScript no cambia todavía", r.ID)
			}
		}
	}
}

// Los retos de varios archivos traen, en cada lenguaje, los archivos que acompañan al principal.
func TestVariosArchivos(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["programacion"]
	n := c.Reto("LOG-20.1.1").Nivel
	if n.Parte != 7 || len(n.Retos) != 6 {
		t.Fatalf("LOG-20 va en la parte 7 con 6 retos, no en la %d con %d", n.Parte, len(n.Retos))
	}
	for _, r := range n.Retos {
		for _, l := range []string{"py", "js"} {
			if len(r.Archivos[l]) == 0 {
				t.Errorf("%s: faltan los otros archivos en %s", r.ID, l)
			}
			for _, a := range r.Archivos[l] {
				if a.Tipo() != l && a.Tipo() != "json" {
					t.Errorf("%s: %s no es de %s", r.ID, a.Nombre, l)
				}
			}
		}
	}
	if v := c.SinPartesApagadas(func(string) bool { return false }); len(v.Niveles) != 19 || v.Reto("LOG-20.1.1") != nil {
		t.Error("con programacion-archivos apagado, el curso sigue con sus 19 niveles")
	}
	for nombre, vale := range map[string]bool{"precios.py": true, "main.py": false, "../x.py": false, "Precios.py": false, "a.txt": false} {
		r := *n.Retos[0]
		r.Archivos = map[string][]Archivo{"py": {{Nombre: nombre, Codigo: "x = 1"}}}
		if err := validar(c, n, &r); (err == nil) != vale {
			t.Errorf("archivo %q: vale=%v, error=%v", nombre, vale, err)
		}
	}
}

func TestSinPartesApagadas(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["datos"]
	if c.SinPartesApagadas(func(string) bool { return true }) != c {
		t.Error("con todo encendido debe ser el mismo curso")
	}
	v := c.SinPartesApagadas(func(string) bool { return false })
	if len(v.Partes) != 2 || len(v.Niveles) != 16 || v.Reto("REDIS-1.1.1") != nil || v.Reto("NOSQL-8.4.1") == nil {
		t.Errorf("sin Redis ni Neo4j deben quedar 2 partes y 16 niveles, quedan %d y %d", len(v.Partes), len(v.Niveles))
	}
	if s := v.Siguiente(v.Reto("NOSQL-8.4.1")); s != nil {
		t.Errorf("después del último reto visible no va %s", s.ID)
	}
	soloNeo := c.SinPartesApagadas(func(i string) bool { return i == "entorno-neo4j" })
	if s := soloNeo.Siguiente(soloNeo.Reto("NOSQL-8.4.1")); s == nil || s.ID != "NEO-1.1.1" {
		t.Errorf("sin Redis, después de NoSQL va NEO-1.1.1, no %v", s)
	}
	if len(c.Partes) != 4 || c.Reto("REDIS-1.1.1") == nil {
		t.Error("el curso original no debe cambiar")
	}
}
