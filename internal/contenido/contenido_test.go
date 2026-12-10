package contenido

import (
	"strconv"
	"strings"
	"testing"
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
	if c.Siguiente(c.Reto("LOG-1.4.3")) != nil {
		t.Error("tras el último reto publicado no hay siguiente")
	}
	if p := c.PrimeroPendiente(map[string]bool{"LOG-1.1.1": true, "LOG-1.1.2": true}); p.ID != "LOG-1.1.3" {
		t.Errorf("debe continuar en LOG-1.1.3, no %s", p.ID)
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
