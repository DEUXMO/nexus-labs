package web

import (
	"context"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

const flagsCobol = "aula,entorno-programacion,lenguaje-cobol,prueba-sin-cuenta"

func (n *navegador) completar(reto string) {
	n.t.Helper()
	if res, body := n.post("/aula/programacion/"+reto+"/completado", nil); res.StatusCode != http.StatusOK {
		n.t.Fatalf("completar %s: %d %s", reto, res.StatusCode, body)
	}
}

func (n *navegador) debe(pagina string, tiene, noTiene []string) {
	n.t.Helper()
	res, body := n.get(pagina)
	if res.StatusCode != http.StatusOK {
		n.t.Errorf("%s: %d hacia %s", pagina, res.StatusCode, res.Header.Get("Location"))
		return
	}
	for _, s := range tiene {
		if !strings.Contains(body, s) {
			n.t.Errorf("a %s le falta %q", pagina, s)
		}
	}
	for _, s := range noTiene {
		if strings.Contains(body, s) {
			n.t.Errorf("%s no debería decir %q", pagina, s)
		}
	}
}

// Con el interruptor apagado, COBOL no existe para nadie.
func TestCobolApagado(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,prueba-sin-cuenta")
	n.debe("/", nil, []string{"COBOL"})
	n.debe("/rutas/programacion?probar=1", []string{"¿Con qué lenguaje", "en ambos lenguajes"}, []string{"COBOL", `value="cob"`})
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{"¿Con qué lenguaje"}, []string{"COBOL", `value="cob"`})
	if res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"cob"}}); res.StatusCode != http.StatusBadRequest {
		t.Errorf("escoger COBOL apagado: %d", res.StatusCode)
	}
	n.escoger("py")
	n.debe("/cuenta", []string{"Cambiar a JavaScript"}, []string{"COBOL"})
	for _, p := range []string{"/aula/programacion/COB-1.1.1", "/aula/programacion/COB-1.1.1/datos"} {
		if res, _ := n.get(p); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s con COBOL apagado: %d", p, res.StatusCode)
		}
	}
	if res, _ := n.post("/aula/programacion/COB-1.1.1/completado", nil); res.StatusCode != http.StatusNotFound {
		t.Errorf("completar un reto de COBOL apagado: %d", res.StatusCode)
	}
}

// Quien empieza escogiendo COBOL ve solo los niveles de COBOL.
func TestAprenderConCobol(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>COBOL</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{"¿Con qué lenguaje", `value="py"`, `value="js"`, `value="cob"`, "en 19 niveles", "COBOL tiene los suyos"}, []string{"en ambos lenguajes"})
	n.escoger("cob")
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/aula/programacion/COB-1.1.1" {
		t.Errorf("el aula abre %s", res.Header.Get("Location"))
	}
	n.debe("/rutas/programacion", []string{"1 nivel ·", "Aprendes con COBOL", "Tu primer programa en COBOL", "0 de 12 retos", `href="/cuenta#lenguaje"`}, []string{"Proyecto final", "Parte 1"})
	n.debe("/aula/programacion/COB-1.1.1", []string{`data-lenguaje-activo="cob"`, `data-entorno="programacion"`, `data-editor-vacio="si"`, "main.cob", "/static/entornos/programacion/entorno.html", "cobc -x -free -j"}, []string{"python", "console.log"})
	if res, body := n.get("/aula/programacion/COB-1.1.2/datos"); res.StatusCode != http.StatusOK || !strings.Contains(body, `"entorno":"programacion"`) || !strings.Contains(body, "PROCEDURE DIVISION") {
		t.Errorf("datos de COB-1.1.2: %d", res.StatusCode)
	}
	// Un reto de Python no se abre mientras aprende COBOL.
	if res, _ := n.get("/aula/programacion/LOG-1.1.1"); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/rutas/programacion" {
		t.Errorf("LOG-1.1.1 aprendiendo COBOL: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	n.completar("COB-1.1.1")
	n.debe("/inicio", []string{"Tu primer programa en COBOL", "0 de 1 niveles"}, nil)
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/aula/programacion/COB-1.1.2" {
		t.Errorf("sigue en %s", res.Header.Get("Location"))
	}
	// Todavía no escogió entre Python y JavaScript: puede pasar a cualquiera de los dos.
	n.debe("/cuenta", []string{"Aprendes con <strong>COBOL</strong>", `value="py"`, `value="js"`}, []string{`value="cob"`})
}

// Quien ya aprende Python puede probar COBOL y volver: su avance y su lenguaje siguen iguales.
func TestCobolNoTocaElAvanceDePython(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.entrarComoAna()
	n.escoger("py")
	n.completar("LOG-1.1.1")
	n.completar("LOG-1.1.2")
	n.debe("/cuenta", []string{"Aprendes con <strong>Python</strong>", `value="cob">Cambiar a COBOL`}, []string{`value="js"`})
	n.escoger("cob")
	n.debe("/rutas/programacion", []string{"Aprendes con COBOL", "0 de 12 retos"}, nil)
	n.completar("COB-1.1.1")
	n.debe("/rutas/programacion", []string{"1 de 12 retos"}, nil)
	n.debe("/cuenta", []string{`value="py">Cambiar a Python`}, []string{`value="js"`})
	// A JavaScript no puede pasar, tampoco dando el rodeo por COBOL.
	if res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"js"}}); res.Header.Get("Location") != "/cuenta#lenguaje" {
		t.Errorf("JavaScript con avance en Python: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	n.escoger("py")
	n.debe("/rutas/programacion", []string{"Aprendes con Python", "2 de 228 retos", "19 niveles"}, nil)
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/aula/programacion/LOG-1.1.3" {
		t.Errorf("Python sigue en %s", res.Header.Get("Location"))
	}
	n.debe("/aula/programacion/LOG-1.1.3", []string{`data-lenguaje-activo="py"`, `data-entorno="programacion"`}, nil)
	if res, _ := n.get("/aula/programacion/COB-1.1.2"); res.StatusCode != http.StatusSeeOther {
		t.Errorf("COB-1.1.2 aprendiendo Python: %d", res.StatusCode)
	}
	n.debe("/inicio", []string{"Tu primer programa en COBOL"}, nil) // el último reto hecho sigue en su actividad
	n.escoger("cob")
	n.debe("/rutas/programacion", []string{"1 de 12 retos"}, nil)
}

// Al apagar COBOL, cada alumno vuelve a los niveles que ya tenía.
func TestApagarCobolDevuelveAlLenguajeDeAntes(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse(flagsCobol)})
	if err != nil {
		t.Fatal(err)
	}
	ctx, c := context.Background(), s.cursos["programacion"]
	const uno, dos = "alumno-1", "alumno-2"
	for _, paso := range []struct{ usuario, lenguaje string }{{uno, "js"}, {uno, "cob"}, {dos, "cob"}} {
		if err := s.guardarLenguaje(ctx, paso.usuario, c, paso.lenguaje); err != nil {
			t.Fatal(err)
		}
	}
	if l, _ := s.lenguajeActivo(ctx, uno, c); l != "cob" {
		t.Errorf("con COBOL encendido: %q", l)
	}
	apagado, err := New(Options{Flags: flags.Parse("aula,entorno-programacion"), Progreso: s.progreso})
	if err != nil {
		t.Fatal(err)
	}
	c = apagado.cursos["programacion"]
	if l, _ := apagado.lenguajeActivo(ctx, uno, c); l != "js" {
		t.Errorf("quien venía de JavaScript vuelve a JavaScript, no a %q", l)
	}
	if l, _ := apagado.lenguajeActivo(ctx, dos, c); l != "" {
		t.Errorf("quien solo escogió COBOL vuelve a escoger, no %q", l)
	}
}

// Sin cuenta también se puede probar COBOL, y lo hecho pasa a la cuenta.
func TestPruebaSinCuentaConCobol(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/rutas/programacion?probar=1", []string{`value="cob"`}, nil)
	n.escoger("cob")
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/aula/programacion/COB-1.1.1" {
		t.Fatalf("la prueba abre %s", res.Header.Get("Location"))
	}
	n.debe("/aula/programacion/COB-1.1.1", []string{`data-lenguaje-activo="cob"`, `data-prueba="si"`}, nil)
	if res, _ := n.get("/aula/programacion/LOG-1.1.1"); res.Header.Get("Location") != "/crear-cuenta" {
		t.Errorf("un reto de otro lenguaje: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	n.completar("COB-1.1.1")
	n.debe("/rutas/programacion", []string{"Aprendes con COBOL"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{"Aprendes con COBOL", "1 de 12 retos"}, nil)
}

// Un lenguaje nuevo se da de alta en varios sitios: si falta uno, esta prueba lo dice.
func TestCadaLenguajeTieneTodoLoSuyo(t *testing.T) {
	css, err := staticFiles.ReadFile("static/css/app.css")
	if err != nil {
		t.Fatal(err)
	}
	for _, v := range cursoProgramacion(t).Variantes() {
		if _, ok := flags.Known[v.Interruptor]; !ok {
			t.Errorf("%s: el interruptor %q no está en internal/flags", v.Lenguajes[0].Nombre, v.Interruptor)
		}
	}
	for _, l := range cursoProgramacion(t).Opciones() {
		f := fichaLenguaje(l.ID)
		if f == nil {
			t.Errorf("%s no tiene ficha en opcionesLenguaje", l.Nombre)
			continue
		}
		if f.Nombre != l.Nombre || f.Archivo == "" || f.Version == "" || f.Orden == "" || f.Espacios == 0 || f.Portada == "" || f.Descripcion == "" || len(f.Ejemplo) == 0 {
			t.Errorf("la ficha de %s está incompleta: %+v", l.Nombre, *f)
		}
		if _, ok := guiasRapidas[l.ID]; !ok {
			t.Errorf("%s no tiene guía rápida", l.Nombre)
		}
		if !strings.Contains(string(css), `[data-lenguaje="`+l.ID+`"] { display: inline`) && !strings.Contains(string(css), `[data-lenguaje="`+l.ID+`"],`) {
			t.Errorf("a app.css le falta la línea del botón «Empezar con %s»", l.Nombre)
		}
	}
}

func TestPropiosDe(t *testing.T) {
	c := cursoProgramacion(t)
	if p := propiosDe(c); p == nil || p.Nombres != "COBOL" || p.Tienen != "tiene" {
		t.Errorf("propios: %+v", p)
	}
	c.QuitarVariantes(func(*contenido.Curso) bool { return true })
	if p := propiosDe(c); p != nil {
		t.Errorf("sin variantes: %+v", p)
	}
}
