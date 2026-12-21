package web

import (
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

func cursoProgramacion(t *testing.T) *contenido.Curso {
	t.Helper()
	cursos, err := contenido.Cargar()
	if err != nil {
		t.Fatal(err)
	}
	c := cursos["programacion"]
	if c == nil || len(c.Niveles) < 6 {
		t.Fatal("falta el curso de Programación con sus niveles")
	}
	return c
}

// hechosHasta marca como completados todos los retos de los primeros niveles completos
// y los primeros retos del siguiente.
func hechosHasta(c *contenido.Curso, nivelesCompletos, retosExtra int) map[string]bool {
	h := map[string]bool{}
	for i, n := range c.Niveles {
		for j, r := range n.Retos {
			if i < nivelesCompletos || (i == nivelesCompletos && j < retosExtra) {
				h[r.ID] = true
			}
		}
	}
	return h
}

func nombres(v vistaInicio) (todos []string, actual string, hechos int) {
	for _, n := range v.Niveles {
		todos = append(todos, n.Nombre)
		if n.Actual {
			actual = n.Nombre
		}
		if n.Hecho {
			hechos++
		}
	}
	return
}

func TestInicioSinAvance(t *testing.T) {
	c := cursoProgramacion(t)
	v := calcularInicio(c, map[string]bool{"DOCK-1.1.1": true}) // avance en otra ruta no cuenta
	todos, actual, hechos := nombres(v)
	if v.Estado != "nuevo" || v.NivelNumero != 1 || len(todos) != 5 || actual != c.Niveles[0].Nombre || hechos != 0 {
		t.Fatalf("sin avance: %+v", v)
	}
}

func TestInicioEnCurso(t *testing.T) {
	c := cursoProgramacion(t)
	// Dos niveles completos y 4 retos del tercero: sigue en el reto 5 del nivel 3.
	v := calcularInicio(c, hechosHasta(c, 2, 4))
	n3 := c.Niveles[2]
	if v.Estado != "en-curso" || v.NivelNumero != 3 || v.NivelNombre != n3.Nombre || v.RetoNumero != 5 || v.RetosNivel != len(n3.Retos) {
		t.Fatalf("en curso: %+v", v)
	}
	if v.URL != "/aula/programacion/"+n3.Retos[4].ID {
		t.Errorf("Continuar debe llevar al reto pendiente, no a %q", v.URL)
	}
	if v.NivelesHechos != 2 || v.TotalNiveles != len(c.Niveles) {
		t.Errorf("niveles hechos %d de %d", v.NivelesHechos, v.TotalNiveles)
	}
	todos, actual, hechos := nombres(v)
	if len(todos) != 5 || todos[0] != c.Niveles[0].Nombre || actual != n3.Nombre || hechos != 2 {
		t.Errorf("fila de niveles: %v actual=%q hechos=%d", todos, actual, hechos)
	}

	// Más adelante, la fila se mueve para que el actual quede al centro.
	v = calcularInicio(c, hechosHasta(c, 9, 0))
	todos, actual, _ = nombres(v)
	if v.NivelNumero != 10 || todos[2] != c.Niveles[9].Nombre || actual != c.Niveles[9].Nombre {
		t.Errorf("nivel 10 al centro: %v actual=%q", todos, actual)
	}

	// En el último nivel, la fila no se sale de la lista.
	ultimo := len(c.Niveles) - 1
	v = calcularInicio(c, hechosHasta(c, ultimo, 0))
	todos, actual, _ = nombres(v)
	if len(todos) != 5 || todos[4] != c.Niveles[ultimo].Nombre || actual != c.Niveles[ultimo].Nombre {
		t.Errorf("último nivel: %v actual=%q", todos, actual)
	}

	// Un reto suelto más adelante no cambia dónde sigue: el primero pendiente manda.
	h := hechosHasta(c, 0, 1)
	h[c.Niveles[5].Retos[0].ID] = true
	if v = calcularInicio(c, h); v.NivelNumero != 1 || v.RetoNumero != 2 {
		t.Errorf("con un reto suelto: %+v", v)
	}
}

func TestInicioTerminado(t *testing.T) {
	c := cursoProgramacion(t)
	v := calcularInicio(c, hechosHasta(c, len(c.Niveles), 0))
	_, actual, hechos := nombres(v)
	if v.Estado != "terminado" || v.NivelesHechos != len(c.Niveles) || actual != "" || hechos != 5 {
		t.Fatalf("terminado: %+v", v)
	}
	if v.URL != "/aula/programacion/"+c.Primero().ID {
		t.Errorf("Repasar debe llevar al primer reto, no a %q", v.URL)
	}
}

// La página completa: tras completar un reto, el inicio invita a continuar donde quedó.
func TestInicioContinuar(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	n.entrarComoAna()
	_, body := n.get("/inicio")
	if !strings.Contains(body, "Empezar nivel 1") || !strings.Contains(body, "Empiezas aquí") {
		t.Fatal("sin avance, el inicio invita a empezar")
	}
	n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	_, body = n.get("/inicio")
	for _, want := range []string{
		"Sigue donde lo dejaste",
		"reto 2 de 12",
		`href="/aula/programacion/LOG-1.1.2">Continuar nivel 1</a>`,
		"En curso · 0 de 18 niveles",
		"Nivel 1 de 18:",
	} {
		if !strings.Contains(body, want) {
			t.Errorf("al inicio con avance le falta %q", want)
		}
	}
	if strings.Contains(body, "Empezar nivel 1") || strings.Count(body, "boton-principal") != 1 {
		t.Error("con avance hay un solo botón principal, y es Continuar")
	}

	// Con el aula apagada, el botón se ve pero no lleva a ninguna parte.
	apagada := navegadorConFlags(t, "")
	apagada.entrarComoAna()
	if _, body := apagada.get("/inicio"); strings.Contains(body, `href="/aula/`) {
		t.Error("con el aula apagada, el inicio no enlaza al aula")
	}
}
