package web

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

// activarTodo enciende en el panel los lenguajes que llegan desactivados.
func activarTodo(t *testing.T, s *Server) {
	t.Helper()
	for slug, c := range s.cursos {
		if c.RequiereLenguaje() {
			for _, l := range c.Opciones() {
				cambiarVisible(t, s, claveLenguaje(slug, l.ID), true)
			}
		}
	}
}

func cambiarVisible(t *testing.T, s *Server, clave string, activo bool) {
	t.Helper()
	slug, lenguaje, ok := s.buscarClave(clave)
	if !ok {
		t.Fatalf("no existe %s", clave)
	}
	if err := s.ajustes.Cambiar(context.Background(), ajustes.Cambio{Quien: "Ana", Clave: clave, Activo: activo}, s.permitirCambio(slug, lenguaje, activo)); err != nil {
		t.Fatalf("%s=%v: %v", clave, activo, err)
	}
}

func totalLenguajes(s *Server) int { return len(s.cursos["programacion"].Opciones()) }

func servidorConPanel(t *testing.T) (*Server, *navegador) {
	t.Helper()
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Cuentas: svc, Flags: flags.Parse("aula,entorno-programacion,entorno-git,prueba-sin-cuenta"), Logger: slog.New(slog.NewTextHandler(io.Discard, nil))})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	return s, &navegador{t: t, h: s.Handler(), cookie: cookie}
}

func (n *navegador) cambiar(clave, activo, destino string) {
	n.t.Helper()
	res, _ := n.post("/admin/visibilidad", url.Values{"clave": {clave}, "activo": {activo}})
	if res.StatusCode != http.StatusSeeOther || !strings.Contains(res.Header.Get("Location"), destino) {
		n.t.Errorf("%s=%s: %d %q, esperaba %q", clave, activo, res.StatusCode, res.Header.Get("Location"), destino)
	}
}

func alumno(t *testing.T, s *Server) *navegador {
	t.Helper()
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	return n
}

// Un lenguaje nuevo llega desactivado; los que ya se veían siguen activos.
func TestLoNuevoLlegaDesactivado(t *testing.T) {
	delete(lenguajesDeSiempre, "pro") // como si Prolog acabara de llegar
	t.Cleanup(func() { lenguajesDeSiempre["pro"] = true })
	s, admin := servidorConPanel(t)
	visita := &navegador{t: t, h: s.Handler()}
	visita.debe("/", []string{"<h3>COBOL</h3>", "<h3>Lua</h3>", "<h3>Python</h3>"}, []string{"<h3>Prolog</h3>"})
	admin.debe("/admin", []string{fmt.Sprintf("6 de %d lenguajes activos · 19 base + %d propios", totalLenguajes(s), totalLenguajes(s)-2), "Recién agregado", "8 niveles propios · PRO-1 a PRO-8", "19 niveles · compartidos con JavaScript", "Ensamblador con lenguaje máquina", "Todavía no hay cambios."}, []string{"admin-modulo\" open"})
	admin.cambiar("lenguaje:programacion/pro", "si", "aviso=visibilidad")
	visita.debe("/", []string{"<h3>Prolog</h3>"}, nil)
	admin.debe("/admin?abrir=programacion", []string{fmt.Sprintf("7 de %d lenguajes activos", totalLenguajes(s)), `admin-modulo" open`, "Jefa activó <strong>Prolog</strong> (<code>pro</code>) en 01 Programación."}, nil)
}

// Desactivar COBOL lo quita de todas partes; quien lo aprendía escoge otro y, al volver, sigue donde iba.
func TestDesactivarUnLenguajeNoPierdeElAvance(t *testing.T) {
	s, admin := servidorConPanel(t)
	n := alumno(t, s)
	n.escoger("cob")
	n.completar("COB-1.1.1")
	admin.debe("/admin?abrir=programacion&confirmar=lenguaje:programacion/cob", []string{"Desactivar <strong>COBOL</strong> lo quita de la portada", "Confirmar desactivar", `name="activo" value="no"`}, nil)
	admin.cambiar("lenguaje:programacion/cob", "no", "abrir=programacion&aviso=visibilidad#ruta-programacion")

	n.debe("/", nil, []string{"COBOL"})
	n.debe("/rutas/programacion", []string{"COBOL está en pausa. Tu avance está guardado", `value="py"`, `value="asm"`}, []string{`value="cob"`})
	n.debe("/cuenta", []string{"COBOL está en pausa y tu avance está guardado", "Tu último lenguaje fue <strong>COBOL</strong>", `value="py"`, `value="asm"`}, []string{`value="cob"`})
	n.debe("/inicio", nil, nil)
	if res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"cob"}}); res.StatusCode != http.StatusBadRequest {
		t.Errorf("escoger COBOL desactivado: %d", res.StatusCode)
	}
	for _, p := range []string{"/aula/programacion/COB-1.1.2", "/aula/programacion"} {
		if res, _ := n.get(p); res.StatusCode != http.StatusSeeOther || !strings.HasPrefix(res.Header.Get("Location"), "/rutas/programacion") {
			t.Errorf("%s: %d %s", p, res.StatusCode, res.Header.Get("Location"))
		}
	}
	// Tenía un reto abierto: puede terminarlo y se guarda.
	if res, _ := n.get("/aula/programacion/COB-1.1.2/datos"); res.StatusCode != http.StatusOK {
		t.Errorf("datos del reto abierto: %d", res.StatusCode)
	}
	n.completar("COB-1.1.2")

	n.escoger("py")
	n.completar("LOG-1.1.1")
	n.debe("/rutas/programacion", []string{"Aprendes con Python", "1 de 228 retos"}, []string{"COBOL"})
	admin.cambiar("lenguaje:programacion/cob", "si", "aviso=visibilidad")
	n.escoger("cob")
	n.debe("/rutas/programacion", []string{"Aprendes con COBOL", "2 de 96 retos"}, nil)
}

// Quien no llega a escoger otro vuelve solo a su lenguaje cuando se reactiva.
func TestReactivarDevuelveAlLenguaje(t *testing.T) {
	s, _ := servidorConPanel(t)
	n := alumno(t, s)
	n.escoger("asm")
	n.completar("ASM-1.1.1")
	cambiarVisible(t, s, "lenguaje:programacion/asm", false)
	n.debe("/rutas/programacion", []string{"Ensamblador está en pausa"}, nil)
	cambiarVisible(t, s, "lenguaje:programacion/asm", true)
	n.debe("/rutas/programacion", []string{"Aprendes con Ensamblador", "1 de 72 retos"}, nil)
}

// Python y JavaScript comparten niveles: si se desactiva el suyo sigue con el otro y, al volver, recupera el suyo.
func TestDesactivarPythonConAvance(t *testing.T) {
	s, _ := servidorConPanel(t)
	n := alumno(t, s)
	n.escoger("py")
	n.completar("LOG-1.1.1")
	cambiarVisible(t, s, "lenguaje:programacion/py", false)
	(&navegador{t: t, h: s.Handler()}).debe("/", []string{"main.js", `data-codigo="py" hidden`}, []string{"Python", "data-ver"})
	n.debe("/rutas/programacion", []string{"Python está en pausa", `value="js"`}, []string{`value="py"`})
	n.escoger("js")
	n.debe("/rutas/programacion", []string{"Aprendes con JavaScript", "1 de 228 retos"}, nil)
	n.debe("/cuenta", []string{"Aprendes con <strong>JavaScript</strong>", "Python está en pausa. Cuando vuelva"}, []string{`value="py"`, "Entre Python y JavaScript"})
	n.completar("LOG-1.1.2")
	// Prueba otro lenguaje y vuelve: el suyo sigue siendo Python.
	n.escoger("cob")
	n.escoger("js")
	cambiarVisible(t, s, "lenguaje:programacion/py", true)
	n.debe("/rutas/programacion", []string{"Aprendes con Python", "2 de 228 retos"}, nil)
	n.debe("/cuenta", nil, []string{`value="js"`, "en pausa"})
}

// Sin Python ni JavaScript, la ruta enseña los niveles de los que quedan y nada menciona a los otros dos.
func TestSinPythonNiJavaScript(t *testing.T) {
	s, admin := servidorConPanel(t)
	for _, l := range []string{"py", "js", "asm", "lua", "pro"} {
		cambiarVisible(t, s, claveLenguaje("programacion", l), false)
	}
	visita := &navegador{t: t, h: s.Handler()}
	visita.debe("/", []string{"<h3>COBOL</h3>", "<h3>C</h3>"}, []string{"<h3>Python</h3>", "¿Python o JavaScript?"})
	visita.debe("/rutas/programacion?probar=1", []string{`value="cob"`, `value="c"`, "Empieza por COBOL."}, []string{"Python", "JavaScript"})
	n := alumno(t, s)
	n.debe("/rutas/programacion", []string{`value="cob"`}, []string{"Python", "JavaScript"})
	n.debe("/inicio", nil, nil)
	n.escoger("c")
	n.debe("/cuenta", []string{"Aprendes con <strong>C</strong>", "Cambiar a </span>COBOL"}, []string{"Python", "JavaScript"})

	// El último no se puede apagar solo, ni con el botón ni mandando el formulario a mano.
	admin.cambiar("lenguaje:programacion/cob", "no", "aviso=visibilidad")
	admin.debe("/admin?abrir=programacion&confirmar=lenguaje:programacion/c", []string{"Último activo", "Es el último lenguaje activo y no se puede desactivar solo", fmt.Sprintf("1 de %d lenguajes activos", totalLenguajes(s))}, []string{"Desactivar <strong>C</strong>"})
	admin.cambiar("lenguaje:programacion/c", "no", "error=ultimo-lenguaje")
	n.debe("/rutas/programacion", []string{"Aprendes con C"}, nil)
	otro := &navegador{t: t, h: s.Handler()}
	otro.debe("/rutas/programacion?probar=1", []string{`value="c"`}, []string{`value="cob"`})
}

// Desactivar el módulo entero: los estudiantes ven «Próximamente» y cada lenguaje conserva su estado.
func TestDesactivarElModulo(t *testing.T) {
	s, admin := servidorConPanel(t)
	n := alumno(t, s)
	n.escoger("py")
	n.completar("LOG-1.1.1")
	admin.cambiar("lenguaje:programacion/cob", "no", "aviso=visibilidad")
	admin.debe("/admin?confirmar=ruta:programacion", []string{`admin-modulo" open`, "Desactivar todo el módulo <strong>Programación</strong>"}, nil)
	admin.cambiar("ruta:programacion", "no", "abrir=programacion&aviso=visibilidad")
	admin.debe("/admin?abrir=programacion&confirmar=lenguaje:programacion/py", []string{"Módulo en pausa: ningún estudiante ve Programación ahora", "En pausa (activo)", "6 guardados activos", fmt.Sprintf("%d en pausa (6 guardados)", totalLenguajes(s)), "1 de 7", "Jefa desactivó el módulo completo <strong>Programación</strong>."}, []string{"Confirmar desactivar"})
	admin.cambiar("lenguaje:programacion/js", "no", "error=modulo-pausa")

	visita := &navegador{t: t, h: s.Handler()}
	visita.debe("/", []string{`ruta-pronto">Próximamente`, "Puedes empezar por cualquiera"}, []string{"Elige con qué lenguaje aprender", "Empiezas por Programación"})
	visita.debe("/rutas/programacion", []string{"Próximamente", "en pausa por ahora"}, []string{"tu avance está guardado"})
	if res, _ := visita.get("/aula/programacion"); res.Header.Get("Location") != "/rutas/programacion" {
		t.Errorf("el aula en pausa: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	n.debe("/rutas/programacion", []string{"tu avance está guardado"}, []string{"Continuar en el aula"})
	n.debe("/inicio", []string{"Git"}, nil)
	n.debe("/cuenta", nil, []string{"Tu lenguaje en"})
	n.completar("LOG-1.1.2") // el reto que tenía abierto
	if res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"c"}}); res.StatusCode != http.StatusNotFound {
		t.Errorf("escoger lenguaje con el módulo en pausa: %d", res.StatusCode)
	}

	admin.cambiar("ruta:programacion", "si", "aviso=visibilidad")
	n.debe("/rutas/programacion", []string{"Aprendes con Python", "2 de 228 retos"}, nil)
	visita.debe("/", []string{"<h3>Python</h3>"}, []string{"<h3>COBOL</h3>"})
}

// Las demás rutas tienen un solo interruptor; una apagada en FLAGS no se puede abrir desde el panel.
func TestOcultarUnaRuta(t *testing.T) {
	s, admin := servidorConPanel(t)
	visita := &navegador{t: t, h: s.Handler()}
	admin.debe("/admin?confirmar=ruta:git", []string{"Ocultar <strong>Git</strong> no borra el avance", "Confirmar ocultar", "enciende <code>entorno-web</code> en <code>FLAGS</code>"}, []string{`admin-modulo" open`})
	admin.cambiar("ruta:git", "no", "aviso=visibilidad#ruta-git")
	visita.debe("/rutas/git", []string{"en pausa por ahora"}, nil)
	admin.debe("/admin", []string{"Jefa ocultó <strong>04 Git</strong>.", "En borrador"}, nil)
	admin.cambiar("ruta:git", "si", "aviso=visibilidad")
	admin.debe("/admin", []string{"Jefa publicó <strong>04 Git</strong>."}, nil)
	admin.cambiar("ruta:git", "si", "aviso=visibilidad") // ya estaba: no se anota dos veces
	if h, _ := s.ajustes.Actividad(context.Background(), "", 10); len(h) != 2 {
		t.Errorf("registro: %+v", h)
	}
	visita.debe("/rutas/web", []string{"Esta ruta está en preparación"}, nil)
}

func TestCambiarVisibilidadProtegido(t *testing.T) {
	s, admin := servidorConPanel(t)
	form := url.Values{"clave": {"ruta:git"}, "activo": {"no"}}
	if res, _ := (&navegador{t: t, h: s.Handler()}).post("/admin/visibilidad", form); res.Header.Get("Location") != "/entrar" {
		t.Errorf("sin sesión: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	if res, _ := alumno(t, s).post("/admin/visibilidad", form); res.StatusCode != http.StatusForbidden {
		t.Errorf("un estudiante: %d", res.StatusCode)
	}
	for _, c := range []struct{ clave, activo string }{
		{"ruta:otra", "no"}, {"lenguaje:programacion/zz", "si"}, {"lenguaje:git/py", "si"}, {"ruta:programacion/py", "no"}, {"", "si"}, {"ruta:git", "quizás"},
	} {
		admin.cambiar(c.clave, c.activo, "error=no-existe")
	}
	if e := s.ajustes.Estado(); len(e) != 0 {
		t.Errorf("no debía cambiar nada: %v", e)
	}
	for q, dice := range map[string]string{"no-existe": "no existe", "ultimo-lenguaje": "Es el último lenguaje activo", "modulo-pausa": "El módulo está desactivado", "sin-guardar": "No se pudo guardar el cambio"} {
		admin.debe("/admin?error="+q, []string{dice}, nil)
	}
}

type ajustesRotos struct{ *ajustes.Memoria }

func (ajustesRotos) Cambiar(context.Context, ajustes.Cambio, func(ajustes.Estado) error) error {
	return errBase
}
func (ajustesRotos) Actividad(context.Context, string, int) ([]ajustes.Cambio, error) {
	return nil, errBase
}
func (ajustesRotos) Anotar(context.Context, ajustes.Cambio) error { return errBase }

// Si la base no responde, el panel lo dice, bloquea los interruptores y no cambia nada.
func TestPanelSinBase(t *testing.T) {
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{DB: pingerFalso{err: errors.New("caída")}, Cuentas: svc, Flags: flags.Parse("aula"), Ajustes: ajustes.NuevoServicio(ajustesRotos{ajustes.NuevaMemoria()}), Logger: slog.New(slog.NewTextHandler(io.Discard, nil))})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	n := &navegador{t: t, h: s.Handler(), cookie: cookie}
	n.debe("/admin?abrir=programacion", []string{"PostgreSQL sin respuesta.", "Reintentar conexión", "Interruptores bloqueados"}, nil)
	_, body := n.get("/admin?abrir=programacion")
	if hay, bloqueados := strings.Count(body, `class="admin-interruptor"`), strings.Count(body, `disabled></button>`); hay != 7+totalLenguajes(s) || bloqueados != hay {
		t.Errorf("%d interruptores, %d bloqueados", hay, bloqueados)
	}
	n.cambiar("ruta:programacion", "no", "error=sin-guardar")
	(&navegador{t: t, h: s.Handler()}).debe("/", []string{"<h3>Python</h3>"}, nil)
}

// Lo hecho sin cuenta en un lenguaje que se desactiva no se pierde, aunque pruebe otro.
func TestPruebaSinCuentaConLenguajeDesactivado(t *testing.T) {
	s, _ := servidorConPanel(t)
	n := &navegador{t: t, h: s.Handler()}
	n.escoger("cob")
	n.completar("COB-1.1.1")
	otro := &navegador{t: t, h: s.Handler(), prueba: n.prueba}
	cambiarVisible(t, s, "lenguaje:programacion/cob", false)
	n.debe("/rutas/programacion?probar=1", []string{`value="py"`}, []string{`value="cob"`})
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/rutas/programacion?probar=1" {
		t.Errorf("la prueba en pausa abre %s", res.Header.Get("Location"))
	}
	n.completar("COB-1.1.2") // el reto que tenía abierto
	n.escoger("py")
	n.completar("LOG-1.1.1")
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{"Aprendes con Python", "1 de 228 retos"}, nil)

	// Quien solo probó COBOL y crea la cuenta ve que está en pausa.
	res, _ := otro.post("/crear-cuenta", url.Values{"nombre": {"Eva"}, "correo": {"eva@correo.com"}, "clave": {"una frase larga"}})
	if res.StatusCode != http.StatusSeeOther || !strings.Contains(res.Header.Get("Location"), "prueba=guardada") {
		t.Errorf("crear la cuenta: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	otro.debe("/rutas/programacion", []string{"COBOL está en pausa"}, nil)

	cambiarVisible(t, s, "lenguaje:programacion/cob", true)
	otro.debe("/rutas/programacion", []string{"Aprendes con COBOL", "1 de 96 retos"}, nil)
	n.escoger("cob")
	n.debe("/rutas/programacion", []string{"2 de 96 retos"}, nil)
}
