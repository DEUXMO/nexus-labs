package contenido

import "testing"

func TestPorMotores(t *testing.T) {
	cs, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	datos := cs["datos"]
	total := 0
	for _, n := range datos.Niveles {
		total += len(n.Retos)
	}
	c := datos.PorMotores()
	if c == datos || !c.Motores || len(datos.Lenguajes) != 0 {
		t.Fatal("el reparto tiene que ser otro curso y no tocar el original")
	}

	// Entre todos los motores están los mismos retos, sin repetir, y cada tramo se numera desde 1.
	vistos := map[string]bool{}
	for _, v := range append([]*Curso{c}, c.variantes...) {
		for i, n := range v.Niveles {
			if n.Numero != i+1 {
				t.Errorf("%s: el nivel %d lleva el número %d", v.Lenguajes[0].ID, i+1, n.Numero)
			}
			for _, r := range n.Retos {
				if vistos[r.ID] || datos.Reto(r.ID) == nil || r.Nivel != n {
					t.Errorf("%s: repetido, desconocido o fuera de su nivel", r.ID)
				}
				vistos[r.ID] = true
			}
		}
	}
	if len(vistos) != total {
		t.Errorf("hay %d retos repartidos y el curso tiene %d", len(vistos), total)
	}

	// Un reto de SQL se hace con el motor relacional del alumno; uno de MongoDB, siempre con MongoDB.
	sql, mongo := c.Niveles[0].Retos[0], c.Para("mongo").Niveles[0].Retos[0]
	for _, k := range []struct {
		reto         *Reto
		suyo, quiere string
	}{{sql, "my", "my"}, {sql, "mongo", "pg"}, {sql, "", "pg"}, {mongo, "pg", "mongo"}, {mongo, "mongo", "mongo"}} {
		if m := c.MotorDe(k.reto, k.suyo); m != k.quiere {
			t.Errorf("MotorDe(%s, %q) = %q, quiero %q", k.reto.ID, k.suyo, m, k.quiere)
		}
	}

	if prog := cs["programacion"]; prog.PorMotores() != prog {
		t.Error("un curso sin motores no se reparte")
	}
	if esMotor("cobol") || !esMotor("neo") {
		t.Error("esMotor no distingue un motor de un lenguaje")
	}
}
