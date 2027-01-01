package contenido

import (
	"strings"
	"testing"
)

// Cada ruta trae su ficha completa: Cargar falla si no, así que el servidor no arranca con una a medias.
func TestFichasCompletas(t *testing.T) {
	cursos, err := Cargar()
	if err != nil {
		t.Fatal(err)
	}
	var orden []string
	for _, c := range EnOrden(cursos) {
		orden = append(orden, c.Slug)
	}
	if got := strings.Join(orden, " "); got != "programacion web seo datos git linux docker seguridad qa redes nube ia" {
		t.Errorf("orden de las rutas: %s", got)
	}
	// El avance de los alumnos se guarda con estos IDs: LOG y DOCK vienen de la app anterior.
	for slug, p := range map[string]string{"programacion": "LOG", "docker": "DOCK"} {
		if cursos[slug].Ficha.Prefijos[0] != p {
			t.Errorf("%s ya no usa el prefijo %s", slug, p)
		}
	}
	// Repartir la ruta por motores no pierde la ficha.
	if m := cursos["datos"].PorMotores(); m.Ficha.Orden == 0 || m.Variantes()[0].Ficha.Orden == 0 {
		t.Error("PorMotores pierde la ficha de Bases de datos")
	}
}

func TestFichaIncompletaNoCarga(t *testing.T) {
	bueno := func() map[string]*Curso {
		return map[string]*Curso{
			"a": {Slug: "a", Nombre: "A", Niveles: []*Nivel{{ID: "A-1", Retos: []*Reto{{ID: "A-1.1.1"}}}}, Ficha: Ficha{Resumen: "r", Orden: 10, Sigla: "AA", Prefijos: []string{"A"}, MotorReal: &MotorReal{Sustituye: "x", Entorno: "y", Retos: []string{"A-1."}}}},
			"b": {Slug: "b", Nombre: "B", Niveles: []*Nivel{{ID: "B-1"}}, Ficha: Ficha{Resumen: "r", Orden: 20, Sigla: "BB", Prefijos: []string{"B"}}},
		}
	}
	if err := revisarFichas(bueno()); err != nil {
		t.Fatalf("una ficha completa no carga: %v", err)
	}
	for dice, romper := range map[string]func(a, b *Curso){
		"falta «nombre»":           func(a, _ *Curso) { a.Nombre = " " },
		"falta «resumen»":          func(a, _ *Curso) { a.Ficha.Resumen = "" },
		"falta «orden»":            func(a, _ *Curso) { a.Ficha.Orden = 0 },
		"ya es de a":               func(_, b *Curso) { b.Ficha.Orden = 10 },
		"de 2 a 5 letras":          func(a, _ *Curso) { a.Ficha.Sigla = "ABCDEF" },
		"la sigla AA ya es de a":   func(_, b *Curso) { b.Ficha.Sigla = "AA" },
		"falta «prefijos»":         func(a, _ *Curso) { a.Ficha.Prefijos = nil },
		`prefijo "A" está vacío o`: func(_, b *Curso) { b.Ficha.Prefijos = []string{"B", "A"} },
		"no empieza por ninguno":   func(a, _ *Curso) { a.variantes = []*Curso{{Niveles: []*Nivel{{ID: "Z-1"}}}} },
		"«motor_real» necesita":    func(a, _ *Curso) { a.Ficha.MotorReal.Entorno = "" },
		"ya lo sustituye a":        func(a, b *Curso) { b.Ficha.MotorReal = a.Ficha.MotorReal },
		`guía "a" ya es de a`:      func(a, b *Curso) { a.Ficha.Guias = []Guia{{ID: "a", Tema: "A"}}; b.Ficha.Guias = a.Ficha.Guias },
		"le falta «tema»":          func(a, _ *Curso) { a.Ficha.Guias = []Guia{{ID: "zz"}} },
		`nombra "A-2." y ningún`:   func(a, _ *Curso) { a.Ficha.MotorReal.Retos = []string{"A-2."} },
	} {
		c := bueno()
		romper(c["a"], c["b"])
		if err := revisarFichas(c); err == nil || !strings.Contains(err.Error(), dice) {
			t.Errorf("esperaba un error con «%s» y salió: %v", dice, err)
		}
	}
}
