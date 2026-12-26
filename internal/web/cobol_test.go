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

const flagsCobol = "aula,entorno-programacion,prueba-sin-cuenta"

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

// Quien empieza escogiendo COBOL ve solo los niveles de COBOL.
func TestAprenderConCobol(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>COBOL</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{"¿Con qué lenguaje", `value="py"`, `value="js"`, `value="cob"`, "en 19 niveles", "COBOL, Ensamblador, C, Lua, Prolog, Forth, Fortran y TypeScript tienen los suyos"}, []string{"en ambos lenguajes"})
	n.escoger("cob")
	if res, _ := n.get("/aula/programacion"); res.Header.Get("Location") != "/aula/programacion/COB-1.1.1" {
		t.Errorf("el aula abre %s", res.Header.Get("Location"))
	}
	n.debe("/rutas/programacion", []string{"8 niveles ·", "Aprendes con COBOL", "Tu primer programa en COBOL", "Dinero y formato", "0 de 96 retos", `href="/cuenta#lenguaje"`}, []string{"Proyecto final", "Parte 1"})
	n.debe("/aula/programacion/COB-1.1.1", []string{`data-lenguaje-activo="cob"`, `data-entorno="programacion"`, `data-editor-vacio="si"`, "main.cob", "/static/entornos/programacion/entorno.html", "cobc -x -free -j"}, []string{"python", "console.log"})
	if res, body := n.get("/aula/programacion/COB-1.1.2/datos"); res.StatusCode != http.StatusOK || !strings.Contains(body, `"entorno":"programacion"`) || !strings.Contains(body, "PROCEDURE DIVISION") {
		t.Errorf("datos de COB-1.1.2: %d", res.StatusCode)
	}
	// Un reto de Python no se abre mientras aprende COBOL.
	if res, _ := n.get("/aula/programacion/LOG-1.1.1"); res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/rutas/programacion" {
		t.Errorf("LOG-1.1.1 aprendiendo COBOL: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
	n.completar("COB-1.1.1")
	n.debe("/inicio", []string{"Tu primer programa en COBOL", "0 de 8 niveles"}, nil)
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
	n.debe("/cuenta", []string{"Aprendes con <strong>Python</strong>", `value="cob"`, `Cambiar a </span>COBOL`}, []string{`value="js"`})
	n.escoger("cob")
	n.debe("/rutas/programacion", []string{"Aprendes con COBOL", "0 de 96 retos"}, nil)
	n.completar("COB-1.1.1")
	n.debe("/rutas/programacion", []string{"1 de 96 retos"}, nil)
	n.debe("/cuenta", []string{`value="py"`, `Cambiar a </span>Python`, "Tu base guardada", "Fijo tras tu primer reto"}, []string{`value="js"`})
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
	n.debe("/rutas/programacion", []string{"1 de 96 retos"}, nil)
}

// Al escoger otro lenguaje no se borra el que comparte niveles: así se puede volver a él, también con una
// versión anterior de la academia que no conozca los demás.
func TestEscogerOtroConservaElCompartido(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse(flagsCobol)})
	if err != nil {
		t.Fatal(err)
	}
	ctx, c := context.Background(), s.cursos["programacion"]
	for _, id := range []string{"js", "cob"} {
		if err := s.guardarLenguaje(ctx, "alumno-1", c, id); err != nil {
			t.Fatal(err)
		}
	}
	if l, _ := s.lenguajeActivo(ctx, "alumno-1", c); l != "cob" {
		t.Errorf("aprendiendo COBOL: %q", l)
	}
	if l, _ := s.progreso.Lenguaje(ctx, "alumno-1", c.Slug); l != "js" {
		t.Errorf("su lenguaje de los niveles compartidos: %q", l)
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
	n.debe("/rutas/programacion", []string{"Aprendes con COBOL", "1 de 96 retos"}, nil)
}

// Un lenguaje nuevo se da de alta en varios sitios: si falta uno, esta prueba lo dice.
func TestCadaLenguajeTieneTodoLoSuyo(t *testing.T) {
	css, err := staticFiles.ReadFile("static/css/app.css")
	if err != nil {
		t.Fatal(err)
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
	if p := propiosDe(c); p == nil || p.Nombres != "COBOL, Ensamblador, C, Lua, Prolog, Forth, Fortran y TypeScript" || p.Tienen != "tienen" {
		t.Errorf("propios: %+v", p)
	}
	if p := propiosDe(&contenido.Curso{Lenguajes: c.Lenguajes}); p != nil {
		t.Errorf("sin variantes: %+v", p)
	}
}

// Ensamblador entra igual que COBOL: su nivel, su editor con lenguaje máquina y su avance aparte.
func TestAprenderConEnsamblador(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>Ensamblador</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{`value="asm"`, "Suma 5 y 3", "a0 = 8"}, nil)
	n.escoger("asm")
	n.debe("/rutas/programacion", []string{"Aprendes con Ensamblador", "Habla con el procesador", "0 de 72 retos"}, []string{"COBOL"})
	n.debe("/aula/programacion/ASM-1.1.2", []string{`data-lenguaje-activo="asm"`, `data-entorno="programacion"`, "main.s", "RISC-V", "Cuánto vale cada registro"}, []string{"Python"})
	n.completar("ASM-1.1.1")
	n.escoger("cob")
	n.debe("/rutas/programacion", []string{"Aprendes con COBOL", "0 de 96 retos"}, nil)
	n.escoger("asm")
	n.debe("/rutas/programacion", []string{"1 de 72 retos"}, nil)
}

// C entra igual: su nivel, su editor y su avance aparte.
func TestAprenderConC(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>C</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{`value="c"`}, nil)
	n.escoger("c")
	n.debe("/rutas/programacion", []string{"Aprendes con C", "Tu primer programa en C", "0 de 96 retos"}, []string{"COBOL"})
	n.debe("/aula/programacion/C-1.1.2", []string{`data-lenguaje-activo="c"`, `data-entorno="programacion"`, "main.c", "C17"}, []string{"Paso a paso"})
	n.completar("C-1.1.1")
	n.escoger("asm")
	n.debe("/rutas/programacion", []string{"Aprendes con Ensamblador", "0 de 72 retos"}, nil)
	n.escoger("c")
	n.debe("/rutas/programacion", []string{"1 de 96 retos"}, nil)
}

// Lua entra igual: su nivel, su editor y su avance aparte.
func TestAprenderConLua(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>Lua</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{`value="lua"`}, nil)
	n.escoger("lua")
	n.debe("/rutas/programacion", []string{"Aprendes con Lua", "Tu primer programa en Lua", "0 de 96 retos"}, []string{"COBOL"})
	n.debe("/aula/programacion/LUA-1.1.2", []string{`data-lenguaje-activo="lua"`, `data-entorno="programacion"`, "main.lua", "Lua 5.4"}, []string{"Paso a paso"})
	n.completar("LUA-1.1.1")
	n.escoger("c")
	n.debe("/rutas/programacion", []string{"Aprendes con C", "0 de 96 retos"}, nil)
	n.escoger("lua")
	n.debe("/rutas/programacion", []string{"1 de 96 retos"}, nil)
}

// Prolog entra igual: su nivel, su editor y su avance aparte.
func TestAprenderConProlog(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>Prolog</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{`value="pro"`, "Pregunta un nombre", "Quien = ana"}, nil)
	n.escoger("pro")
	n.debe("/rutas/programacion", []string{"Aprendes con Prolog", "Pregúntale a Prolog", "0 de 96 retos"}, []string{"COBOL"})
	n.debe("/aula/programacion/PRO-1.1.2", []string{`data-lenguaje-activo="pro"`, `data-entorno="programacion"`, "main.pl", "Prolog"}, []string{"Paso a paso"})
	n.completar("PRO-1.1.1")
	n.escoger("lua")
	n.debe("/rutas/programacion", []string{"Aprendes con Lua", "0 de 96 retos"}, nil)
	n.escoger("pro")
	n.debe("/rutas/programacion", []string{"1 de 96 retos"}, nil)
}

// Forth entra igual, y su editor enseña la pila al lado de cada línea.
func TestAprenderConForth(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>Forth</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{`value="for"`, "Calcula el doble"}, nil)
	n.escoger("for")
	n.debe("/rutas/programacion", []string{"Aprendes con Forth", "Piensa con la pila", "0 de 12 retos"}, []string{"COBOL"})
	n.debe("/aula/programacion/FOR-1.1.2", []string{`data-lenguaje-activo="for"`, `data-entorno="programacion"`, "main.fs", "Forth"}, []string{"Paso a paso"})
	n.completar("FOR-1.1.1")
	n.escoger("pro")
	n.debe("/rutas/programacion", []string{"Aprendes con Prolog", "0 de 96 retos"}, nil)
	n.escoger("for")
	n.debe("/rutas/programacion", []string{"1 de 12 retos"}, nil)
}

// Fortran entra igual.
func TestAprenderConFortran(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>Fortran</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{`value="ftn"`, "Calcula tres a la vez"}, nil)
	n.escoger("ftn")
	n.debe("/rutas/programacion", []string{"Aprendes con Fortran", "Fórmulas que calculan", "0 de 12 retos"}, []string{"COBOL"})
	n.debe("/aula/programacion/FTN-1.1.2", []string{`data-lenguaje-activo="ftn"`, `data-entorno="programacion"`, "main.f90", "Fortran"}, []string{"Paso a paso"})
	n.completar("FTN-1.1.1")
	n.escoger("for")
	n.debe("/rutas/programacion", []string{"Aprendes con Forth", "0 de 12 retos"}, nil)
	n.escoger("ftn")
	n.debe("/rutas/programacion", []string{"1 de 12 retos"}, nil)
}

// TypeScript entra igual, y su compilador se sirve comprimido y con caché larga: pesa 3,4 MB.
func TestAprenderConTypeScript(t *testing.T) {
	n := navegadorConFlags(t, flagsCobol)
	n.debe("/", []string{"<h3>TypeScript</h3>"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/programacion", []string{`value="ts"`, "Con su tipo"}, nil)
	n.escoger("ts")
	n.debe("/rutas/programacion", []string{"Aprendes con TypeScript", "Avisos antes de fallar", "0 de 12 retos"}, []string{"COBOL"})
	n.debe("/aula/programacion/TS-1.1.2", []string{`data-lenguaje-activo="ts"`, `data-entorno="programacion"`, "main.ts", "TypeScript"}, []string{"Paso a paso"})
	n.completar("TS-1.1.1")
	n.escoger("ftn")
	n.debe("/rutas/programacion", []string{"Aprendes con Fortran", "0 de 12 retos"}, nil)
	n.escoger("ts")
	n.debe("/rutas/programacion", []string{"1 de 12 retos"}, nil)

	req, _ := http.NewRequest(http.MethodGet, "/static/entornos/programacion/lenguajes/typescript/typescript-6.0.3/typescript.js", nil)
	req.Header.Set("Accept-Encoding", "gzip")
	res, body := n.hacer(req)
	if res.Header.Get("Content-Encoding") != "gzip" || !strings.Contains(res.Header.Get("Cache-Control"), "immutable") || len(body) > 1200<<10 {
		t.Errorf("compilador: %v, %d bytes", res.Header, len(body))
	}
	if res, _ := n.get("/static/entornos/programacion/lenguajes/typescript/motor.js"); strings.Contains(res.Header.Get("Cache-Control"), "immutable") {
		t.Error("motor.js cambia sin cambiar de nombre: no puede quedarse guardado para siempre")
	}
}
