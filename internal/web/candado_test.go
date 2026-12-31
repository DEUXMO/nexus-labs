package web

import (
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

func servidorEnOrden(t *testing.T, puesto bool) (*Server, *navegador) {
	t.Helper()
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Cuentas: svc, Flags: flags.Parse("aula,entorno-programacion,entorno-git,prueba-sin-cuenta,progresion-guiada"), Logger: slog.New(slog.NewTextHandler(io.Discard, nil))})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	admin := &navegador{t: t, h: s.Handler(), cookie: cookie}
	if puesto {
		admin.cambiar(candadoGeneral, "si", "aviso=visibilidad#orden")
	}
	return s, admin
}

// enNivel es el enlace de un reto de Programación por el número de su nivel: los ID no van en el orden de la ruta.
func enNivel(s *Server, nivel, reto int) string {
	return "/aula/programacion/" + s.cursos["programacion"].Niveles[nivel-1].Retos[reto-1].ID
}

func (n *navegador) completarNivel(s *Server, id string, menos int) {
	n.t.Helper()
	for _, x := range s.cursos["programacion"].Niveles {
		if x.ID == id {
			for _, r := range x.Retos[:len(x.Retos)-menos] {
				n.completar(r.ID)
			}
			return
		}
	}
	n.t.Fatalf("no existe el nivel %s", id)
}

func (n *navegador) abre(ruta string, abierto bool) {
	n.t.Helper()
	quiere := http.StatusForbidden
	if abierto {
		quiere = http.StatusOK
	}
	if res, _ := n.get(ruta); res.StatusCode != quiere {
		n.t.Errorf("%s: %d, esperaba %d", ruta, res.StatusCode, quiere)
	}
}

// La regla, sin servidor: el primero abierto, los empezados abiertos, los vacíos no cuentan.
func TestPonerCandados(t *testing.T) {
	nivel := func(numero, hechos, retos int) nivelRuta {
		n := nivelRuta{Numero: numero, Hechos: hechos, Retos: retos, Estado: "nuevo", URL: "x"}
		switch {
		case retos == 0:
			n.Estado, n.URL = "pronto", ""
		case hechos == retos:
			n.Estado = "hecho"
		case hechos > 0:
			n.Estado = "en-curso"
		}
		return n
	}
	for _, c := range []struct {
		nombre  string
		niveles []nivelRuta
		cerrado map[int][2]int // nivel → el que hay que completar y adónde ir
	}{
		{"sin avance", []nivelRuta{nivel(1, 0, 3), nivel(2, 0, 3), nivel(3, 0, 3)}, map[int][2]int{2: {1, 1}, 3: {2, 1}}},
		{"el primero hecho", []nivelRuta{nivel(1, 3, 3), nivel(2, 1, 3), nivel(3, 0, 3)}, map[int][2]int{3: {2, 2}}},
		{"saltó niveles antes del candado", []nivelRuta{nivel(1, 0, 3), nivel(2, 0, 3), nivel(3, 2, 3), nivel(4, 0, 3), nivel(5, 3, 3), nivel(6, 0, 3)}, map[int][2]int{2: {1, 1}, 4: {3, 3}}},
		{"un nivel vacío no detiene", []nivelRuta{nivel(1, 3, 3), nivel(2, 0, 0), nivel(3, 0, 3)}, nil},
		{"todo hecho", []nivelRuta{nivel(1, 3, 3), nivel(2, 3, 3)}, nil},
	} {
		ponerCandados(c.niveles, false)
		for _, n := range c.niveles {
			quiere, cerrado := c.cerrado[n.Numero]
			if cerrado != (n.Candado != nil) {
				t.Errorf("%s: nivel %d cerrado=%v", c.nombre, n.Numero, n.Candado != nil)
				continue
			}
			if cerrado && (n.Candado.Anterior.Numero != quiere[0] || n.Candado.Ir.Numero != quiere[1] || n.Candado.Ir.URL == "" || n.URL != "") {
				t.Errorf("%s: nivel %d: %+v", c.nombre, n.Numero, n.Candado)
			}
		}
	}
}

// Encender el interruptor no cambia nada hasta que el administrador pone el candado.
func TestCandadoLlegaQuitado(t *testing.T) {
	s, admin := servidorEnOrden(t, false)
	n := alumno(t, s)
	n.escoger("py")
	n.debe("/rutas/programacion", []string{"Puedes abrir cualquier nivel"}, []string{"Bloqueado", "Ver requisito", `id="requisito"`})
	n.abre(enNivel(s, 3, 1), true)
	admin.debe("/admin", []string{"Niveles en orden con candado", "Ahora todas las rutas son de acceso libre"}, nil)

	// Con el interruptor apagado no existe ni en el panel.
	_, otra := servidorConPanel(t)
	otra.debe("/admin", nil, []string{"Niveles en orden con candado"})
	otra.cambiar(candadoGeneral, "si", "error=no-existe")
	if res, _ := n.post("/admin/visibilidad", url.Values{"clave": {candadoGeneral}, "activo": {"si"}}); res.StatusCode != http.StatusForbidden {
		t.Errorf("un alumno puso el candado: %d", res.StatusCode)
	}
}

func TestNivelesEnOrden(t *testing.T) {
	s, admin := servidorEnOrden(t, true)
	n := alumno(t, s)
	n.escoger("py")
	n.abre(enNivel(s, 1, 1), true)
	n.abre(enNivel(s, 2, 1), false)
	n.completarNivel(s, "LOG-1", 1)
	n.debe("/rutas/programacion", []string{"Avanza en orden", "Completa el Nivel 1 para abrirlo (te falta 1 reto).", "Ver requisito", "Se abre al completar el Nivel 2.", "Esta parte se abre al completar el", "Desde el nivel", `id="requisito"`}, []string{"Puedes abrir cualquier nivel", "Modo administrador"})

	// Un enlace directo explica qué falta y adónde ir.
	res, cuerpo := n.get(enNivel(s, 3, 1))
	for _, quiere := range []string{"Nivel bloqueado todavía", "Se abre al completar el <strong>Nivel 2</strong>", "Falta 1 reto", "Ir al Nivel 1", "/rutas/programacion"} {
		if !strings.Contains(cuerpo, quiere) {
			t.Errorf("falta %q", quiere)
		}
	}
	if res.StatusCode != http.StatusForbidden || res.Header.Get("Cache-Control") != "private, no-store" {
		t.Errorf("%d %s", res.StatusCode, res.Header.Get("Cache-Control"))
	}

	// El último reto del nivel anuncia el que se abre; al completarlo, se abre.
	nivel1 := s.cursos["programacion"].Niveles[0]
	ultimo := nivel1.Retos[len(nivel1.Retos)-1].ID
	n.debe("/aula/programacion/"+ultimo, []string{"Abrir el nivel 2", "data-abre=\"Nivel 1 completado"}, nil)
	n.completar(ultimo)
	n.debe("/aula/programacion/"+ultimo, []string{"Siguiente reto"}, []string{"data-abre"})
	n.abre(enNivel(s, 2, 1), true)
	n.abre(enNivel(s, 3, 1), false)

	// En el último reto de un nivel con otros pendientes, el botón no lleva a un nivel cerrado.
	nivel2 := s.cursos["programacion"].Niveles[1]
	n.debe("/aula/programacion/"+nivel2.Retos[len(nivel2.Retos)-1].ID, []string{"Ir a un reto que te falta", `data-siguiente="` + enNivel(s, 2, 1) + `"`}, []string{"data-abre"})

	// Una ruta puede pasar a libre sin quitar el candado general, y al revés.
	admin.cambiar(claveCandado("programacion"), "no", "aviso=visibilidad#orden")
	n.abre(enNivel(s, 3, 1), true)
	n.debe("/rutas/programacion", []string{"Puedes abrir cualquier nivel"}, []string{"Bloqueado"})
	n.completar(s.cursos["programacion"].Niveles[3-1].Retos[0].ID)
	admin.cambiar(claveCandado("programacion"), "si", "aviso=visibilidad#orden")
	n.abre(enNivel(s, 3, 2), true) // ya lo empezó: no se vuelve a cerrar
	n.abre(enNivel(s, 4, 1), false)
	admin.cambiar(candadoGeneral, "no", "aviso=visibilidad#orden")
	n.abre(enNivel(s, 4, 1), true)
	admin.debe("/admin", []string{"Jefa quitó el candado de los niveles en <strong>toda la academia</strong>", "Jefa puso el candado de los niveles en <strong>01 Programación</strong>"}, nil)
	admin.debe("/admin/cuentas?registro=orden", []string{"toda la academia"}, nil)
	admin.cambiar(claveCandado("nada"), "si", "error=no-existe")
}

// Quien tenía un reto abierto cuando se pone el candado puede terminarlo y se le guarda.
func TestCandadoNoPierdeLoAbierto(t *testing.T) {
	s, admin := servidorEnOrden(t, false)
	n := alumno(t, s)
	n.escoger("py")
	n.abre(enNivel(s, 5, 1), true)
	admin.cambiar(candadoGeneral, "si", "aviso=visibilidad")
	if res, _ := n.get(enNivel(s, 5, 1) + "/datos"); res.StatusCode != http.StatusOK {
		t.Errorf("datos del reto abierto: %d", res.StatusCode)
	}
	n.completar(s.cursos["programacion"].Niveles[5-1].Retos[0].ID)
	n.abre(enNivel(s, 5, 2), true)
}

func TestCandadoAdministrador(t *testing.T) {
	s, admin := servidorEnOrden(t, true)
	admin.escoger("py")
	admin.abre(enNivel(s, 3, 1), true)
	admin.debe("/rutas/programacion", []string{"Modo administrador:", "Bloqueado para alumnos", "Abrir como admin", "?como=estudiante"}, []string{"Ver requisito", "data-abre"})
	admin.debe("/rutas/programacion?como=estudiante", []string{"Así la ve un estudiante", "Ver requisito", "Volver al modo administrador"}, []string{"Abrir como admin"})
	admin.debe("/admin?confirmar="+candadoGeneral, []string{"Quitar el candado general deja abiertos", "Todas las rutas van en orden"}, nil)
}

// Cada lenguaje con niveles propios lleva su orden, y sin cuenta el nivel 1 se prueba igual.
func TestCandadoPorLenguajeYSinCuenta(t *testing.T) {
	s, _ := servidorEnOrden(t, true)
	n := alumno(t, s)
	n.escoger("cob")
	n.abre("/aula/programacion/COB-1.1.1", true)
	n.abre("/aula/programacion/COB-2.1.1", false)
	visita := &navegador{t: t, h: s.Handler()}
	visita.debe("/rutas/programacion", nil, []string{"Bloqueado", "Ver requisito"})
}

// En ninguna ruta puede quedar un alumno sin un nivel abierto, haga lo que haga.
func TestCandadoSiempreHayUnNivelAbierto(t *testing.T) {
	s, _ := servidorEnOrden(t, false)
	var cursos []*contenido.Curso
	for _, c := range s.cursos {
		cursos = append(cursos, c)
		for _, l := range c.Opciones() {
			cursos = append(cursos, c.Para(l.ID))
		}
	}
	for _, c := range cursos {
		hechos := map[string]bool{}
		for {
			niveles, completos := calcularRuta(c, hechos)
			ponerCandados(niveles, false)
			if p := c.PrimeroPendiente(hechos); hechos[p.ID] {
				if completos == 0 {
					t.Errorf("%s: sin niveles", c.Slug)
				}
				break
			} else {
				for _, n := range niveles {
					if n.Numero == p.Nivel.Numero && n.Candado != nil {
						t.Fatalf("%s: el reto pendiente %s está en un nivel cerrado", c.Slug, p.ID)
					}
				}
				hechos[p.ID] = true
			}
		}
	}
}
