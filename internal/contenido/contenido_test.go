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
	c := cursos["programacion"]
	if c == nil || len(c.Niveles) != 18 {
		t.Fatalf("programación debe tener 18 niveles")
	}
	vistos := map[string]bool{}
	for _, n := range c.Niveles {
		if vistos[n.ID] {
			t.Errorf("nivel repetido %s", n.ID)
		}
		vistos[n.ID] = true
	}
	for i := 1; i <= 18; i++ {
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
	}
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
