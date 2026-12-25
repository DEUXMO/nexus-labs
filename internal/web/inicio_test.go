package web

import (
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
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

	if v.Parte != "Parte 1 · "+c.Partes[0].Nombre || v.RetosHechosNivel != 4 {
		t.Errorf("parte %q, retos del nivel %d", v.Parte, v.RetosHechosNivel)
	}

	// Más adelante se ven los niveles de la parte donde sigue: el 10 está en la parte 3 (9 a 12).
	v = calcularInicio(c, hechosHasta(c, 9, 0))
	todos, actual, hechos = nombres(v)
	if v.NivelNumero != 10 || len(todos) != 4 || todos[1] != c.Niveles[9].Nombre || actual != c.Niveles[9].Nombre || hechos != 1 {
		t.Errorf("nivel 10: %v actual=%q hechos=%d", todos, actual, hechos)
	}

	// Un curso sin partes muestra todos sus niveles.
	sinPartes := *c
	sinPartes.Partes = nil
	if v = calcularInicio(&sinPartes, nil); v.Parte != "" || len(v.Niveles) != len(c.Niveles) {
		t.Errorf("sin partes: %q con %d niveles", v.Parte, len(v.Niveles))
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
	if v.Estado != "terminado" || v.NivelesHechos != len(c.Niveles) || actual != "" || hechos != len(c.Partes[len(c.Partes)-1].Niveles) {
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
	if !strings.Contains(body, "Empezar nivel 1") || !strings.Contains(body, "Empieza aquí") {
		t.Fatal("sin avance, el inicio invita a empezar")
	}
	n.post("/aula/programacion/LOG-1.1.1/completado", nil)
	_, body = n.get("/inicio")
	for _, want := range []string{
		"Sigue donde lo dejaste",
		"Nivel actual: Salida y variables",
		"Reto 2 de 12",
		`href="/aula/programacion/LOG-1.1.2">Continuar donde lo dejé`,
		`data-ruta="programacion" data-estado="En curso"`,
		"0 de 19 niveles",
		"1 de 5 retos completados",
		"Reto completado · ",
		"Próximamente",
	} {
		if !strings.Contains(body, want) {
			t.Errorf("al inicio con avance le falta %q", want)
		}
	}
	// Racha y XP se dicen una sola vez, y se sale desde Mi cuenta.
	if strings.Count(body, ">XP<") != 1 || strings.Count(body, "<dt>Racha") != 1 || strings.Contains(body, `action="/salir"`) {
		t.Error("el inicio repite la racha, los XP o «Cerrar sesión»")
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

// La semana va de lunes a domingo, en UTC como la racha.
func TestMetaSemanal(t *testing.T) {
	jueves := time.Date(2026, 12, 24, 15, 0, 0, 0, time.UTC)
	en := func(dias, horas int) progreso.Hecho {
		return progreso.Hecho{Cuando: time.Date(2026, 12, 21+dias, horas, 0, 0, 0, time.UTC)}
	}
	m := calcularMeta([]progreso.Hecho{en(3, 9), en(1, 23), en(0, 0), en(-1, 23)}, 5, jueves)
	if m.Hechos != 3 || m.Avance != 60 || !m.Dias[0].Hecho || !m.Dias[1].Hecho || m.Dias[2].Hecho || !m.Dias[3].Hecho || !m.Dias[3].Hoy {
		t.Errorf("semana: %+v", m)
	}
	if m.Resumen != "Días con retos: lunes, martes, jueves; hoy es jueves" {
		t.Errorf("resumen: %q", m.Resumen)
	}
	if m = calcularMeta([]progreso.Hecho{en(6, 1), en(6, 2), en(6, 3), en(6, 4)}, 3, jueves.AddDate(0, 0, 3)); m.Avance != 100 || !m.Dias[6].Hoy {
		t.Errorf("la meta pasada se queda en 100 %%: %+v", m)
	}
	if m = calcularMeta(nil, 5, jueves); m.Hechos != 0 || !strings.Contains(m.Resumen, "ninguno todavía") {
		t.Errorf("semana vacía: %+v", m)
	}
}

func TestRitmoSemanal(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	if res, _ := n.post("/inicio/ritmo", url.Values{"ritmo": {"8"}}); res.Header.Get("Location") != "/entrar" {
		t.Error("sin sesión se pide entrar")
	}
	n.entrarComoAna()
	res, _ := n.post("/inicio/ritmo", url.Values{"ritmo": {"8"}})
	if ks := res.Cookies(); res.StatusCode != http.StatusSeeOther || len(ks) != 1 || ks[0].Name != "ritmo" || ks[0].Value != "8" || !ks[0].HttpOnly {
		t.Errorf("elegir ritmo: %d %v", res.StatusCode, ks)
	}
	if res, _ = n.post("/inicio/ritmo", url.Values{"ritmo": {"999"}}); len(res.Cookies()) != 0 {
		t.Error("un ritmo que no existe no se guarda")
	}
	for valor, quiere := range map[string]int{"3": 3, "8": 8, "0": 5, "x": 5} {
		r, _ := http.NewRequest(http.MethodGet, "/inicio", nil)
		r.AddCookie(&http.Cookie{Name: "ritmo", Value: valor})
		if got := ritmoElegido(r); got != quiere {
			t.Errorf("ritmo %q: %d, esperaba %d", valor, got, quiere)
		}
	}
}

// «Sigue donde lo dejaste» habla de la ruta del último reto, no siempre de la primera.
func TestInicioSigueEnLaUltimaRuta(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,entorno-docker")
	n.entrarComoAna()
	if res, _ := n.post("/aula/docker/DOCK-1.1.1/completado", nil); res.StatusCode != http.StatusOK {
		t.Fatalf("completar Docker: %d", res.StatusCode)
	}
	if _, body := n.get("/inicio"); !strings.Contains(body, `href="/aula/docker/DOCK-1.1.2">Continuar donde lo dejé`) {
		t.Error("el inicio debe continuar en Docker")
	}
}
