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

const flagsMotores = "aula,entorno-programacion,entorno-sql,entorno-nosql,entorno-redis,entorno-neo4j,catalogo-datos"

func cursoMotores(t *testing.T, f string) *contenido.Curso {
	t.Helper()
	s, err := New(Options{Flags: flags.Parse(f)})
	if err != nil {
		t.Fatal(err)
	}
	return s.cursos["datos"]
}

func (n *navegador) escogerMotor(motor string) {
	n.t.Helper()
	res, _ := n.post("/rutas/datos/lenguaje", url.Values{"lenguaje": {motor}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/aula/datos" {
		n.t.Fatalf("escoger %s: %d %s", motor, res.StatusCode, res.Header.Get("Location"))
	}
}

func (n *navegador) aulaAbre(reto string) {
	n.t.Helper()
	if res, _ := n.get("/aula/datos"); res.Header.Get("Location") != "/aula/datos/"+reto {
		n.t.Errorf("el aula abre %q, esperaba %s", res.Header.Get("Location"), reto)
	}
}

func (n *navegador) completarDatos(reto string) {
	n.t.Helper()
	if res, body := n.post("/aula/datos/"+reto+"/completado", nil); res.StatusCode != http.StatusOK {
		n.t.Fatalf("completar %s: %d %s", reto, res.StatusCode, body)
	}
}

// Repartir por motores no pierde ni repite ningún nivel, y cada uno empieza en el 1.
func TestPorMotoresTieneTodosLosNiveles(t *testing.T) {
	plano, c := cursoMotores(t, strings.TrimSuffix(flagsMotores, ",catalogo-datos")), cursoMotores(t, flagsMotores)
	if plano.RequiereLenguaje() || plano.Motores {
		t.Fatal("con el interruptor apagado, Bases de datos no se elige por motor")
	}
	total := 0
	for _, v := range append([]*contenido.Curso{c}, c.Variantes()...) {
		for i, n := range v.Niveles {
			total++
			if n.Numero != i+1 || n.Parte != 0 {
				t.Errorf("%s: número %d y parte %d, esperaba %d y 0", n.ID, n.Numero, n.Parte, i+1)
			}
			for _, r := range n.Retos {
				if r.Nivel != n || v.Reto(r.ID) != r || plano.EntornoDe(plano.Reto(r.ID)) != v.EntornoDe(r) {
					t.Errorf("%s quedó mal repartido", r.ID)
				}
			}
		}
	}
	if total != len(plano.Niveles) {
		t.Errorf("%d niveles repartidos de %d", total, len(plano.Niveles))
	}
	for _, r := range plano.Niveles {
		if r.Parte == 0 {
			t.Errorf("repartir cambió el curso original en %s", r.ID)
		}
	}
	css, err := staticFiles.ReadFile("static/css/app.css")
	if err != nil {
		t.Fatal(err)
	}
	for _, l := range c.Opciones() {
		f := fichaLenguaje(l.ID)
		if f == nil || f.Nombre != l.Nombre || f.Archivo == "" || f.Descripcion == "" || len(f.Ejemplo) == 0 {
			t.Errorf("la ficha de %s está incompleta", l.Nombre)
		}
		if !strings.Contains(string(css), `[data-lenguaje="`+l.ID+`"],`) {
			t.Errorf("a app.css le falta la línea del botón «Empezar con %s»", l.Nombre)
		}
	}
}

func TestElegirMotor(t *testing.T) {
	n := navegadorConFlags(t, flagsMotores)
	n.debe("/", []string{"28 niveles"}, nil)
	n.debe("/rutas/datos", []string{"PostgreSQL, MySQL, MongoDB, Redis y Neo4j"}, nil)
	n.entrarComoAna()
	n.debe("/rutas/datos", []string{"¿Con qué base de datos quieres practicar?", `value="pg"`, `value="my"`, `value="mongo"`, `value="redis"`, `value="neo"`, "Relacionales · SQL", "No relacionales · NoSQL"}, []string{"lenguaje quieres"})

	n.escogerMotor("redis")
	n.aulaAbre("REDIS-1.1.1")
	n.debe("/rutas/datos", []string{"Practicas con Redis", "6 niveles", "0 de 24 retos", `href="/cuenta#motor"`}, []string{"SQL-1", "Parte 1"})
	n.debe("/aula/datos/REDIS-1.1.1", []string{`data-motor-datos="redis"`, `data-lenguaje-activo=""`, `data-entorno="redis"`}, nil)
	n.completarDatos("REDIS-1.1.1")

	// Entre motores se cambia siempre, también entre los que comparten niveles y con retos hechos.
	n.escogerMotor("my")
	n.aulaAbre("SQL-1.1.1")
	n.completarDatos("SQL-1.1.1")
	n.escogerMotor("pg")
	n.debe("/rutas/datos", []string{"Practicas con PostgreSQL", "1 de 32 retos"}, nil)
	n.debe("/cuenta", []string{"Tu motor en Bases de datos", "Practicas con <strong>PostgreSQL", "Tu lenguaje en Programación"}, nil)
	n.escogerMotor("redis")
	n.aulaAbre("REDIS-1.2.1")

	// Un enlace a un reto de otro motor se abre, sin cambiar el que escogió.
	n.debe("/aula/datos/NOSQL-1.1.1", []string{`data-motor-datos="mongo"`}, nil)
	n.aulaAbre("REDIS-1.2.1")
}

// Quien ya tenía avance antes del catálogo sigue donde iba, sin que se le pregunte.
func TestMotorSegunElAvance(t *testing.T) {
	for reto, esperado := range map[string][2]string{"SQL-1.1.1": {"PostgreSQL", "SQL-1.2.1"}, "NOSQL-1.1.1": {"MongoDB", "NOSQL-1.2.1"}, "NEO-1.1.1": {"Neo4j", "NEO-1.2.1"}} {
		n := navegadorConFlags(t, flagsMotores)
		n.entrarComoAna()
		n.completarDatos(reto)
		n.debe("/rutas/datos", []string{"Practicas con " + esperado[0]}, []string{"quieres practicar"})
		n.aulaAbre(esperado[1])
		n.escogerMotor("redis")
		n.aulaAbre("REDIS-1.1.1")
	}
}

// Un motor cuyo entorno está apagado no se ofrece.
func TestMotorApagadoNoSeOfrece(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-sql,entorno-nosql,catalogo-datos")
	n.entrarComoAna()
	n.debe("/rutas/datos", []string{`value="mongo"`}, []string{`value="redis"`, `value="neo"`})
	if res, _ := n.post("/rutas/datos/lenguaje", url.Values{"lenguaje": {"redis"}}); res.StatusCode != http.StatusBadRequest {
		t.Errorf("redis apagado: %d", res.StatusCode)
	}
}

// El administrador apaga un motor: quien estaba en él escoge otro y vuelve a donde iba cuando se enciende.
func TestApagarUnMotor(t *testing.T) {
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Cuentas: svc, Flags: flags.Parse(flagsMotores), Logger: slog.New(slog.NewTextHandler(io.Discard, nil))})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	admin, ana := &navegador{t: t, h: s.Handler(), cookie: cookie}, alumno(t, s)
	admin.debe("/admin", []string{"5 de 5 motores activos", "PostgreSQL", "Neo4j"}, nil)
	ana.escogerMotor("redis")
	ana.completarDatos("REDIS-1.1.1")
	admin.cambiar("lenguaje:datos/redis", "no", "aviso=visibilidad")
	ana.debe("/rutas/datos", []string{"Redis está en pausa"}, []string{`value="redis"`})
	admin.cambiar("lenguaje:datos/redis", "si", "aviso=visibilidad")
	ana.aulaAbre("REDIS-1.2.1")
}
