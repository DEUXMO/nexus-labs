package web

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/constancias"
	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

func (n *navegador) completarCurso(slug string, c *contenido.Curso, menos int) {
	n.t.Helper()
	var ids []string
	for _, x := range c.Niveles {
		for _, r := range x.Retos {
			ids = append(ids, r.ID)
		}
	}
	for _, id := range ids[:len(ids)-menos] {
		if res, _ := n.post("/aula/"+slug+"/"+id+"/completado", url.Values{}); res.StatusCode >= 300 {
			n.t.Fatalf("completar %s: %d", id, res.StatusCode)
		}
	}
}

func contiene(t *testing.T, donde, body string, si bool, textos ...string) {
	t.Helper()
	for _, x := range textos {
		if strings.Contains(body, x) != si {
			t.Errorf("%s: %q debe estar=%v", donde, x, si)
		}
	}
}

var folioEnPagina = regexp.MustCompile(`NL-\d{4}-[A-Z]+-[0-9A-Z]{4}-[0-9A-Z]{4}`)

func TestConstancias(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,entorno-git,constancias")
	if res, _ := n.get("/constancias/git"); res.Header.Get("Location") != "/entrar" {
		t.Errorf("sin sesión, manda a Entrar: %d", res.StatusCode)
	}
	n.entrarComoAna()
	cursos, err := contenido.Cargar()
	if err != nil {
		t.Fatal(err)
	}

	// A falta de un reto: en progreso, sin constancia.
	n.completarCurso("git", cursos["git"], 1)
	_, body := n.get("/constancias/git")
	contiene(t, "pendiente", body, true, "aún no está lista", "Falta 1 nivel")
	_, body = n.get("/cuenta")
	contiene(t, "cuenta en progreso", body, true, "En progreso (1)", "Te falta 1 nivel")
	contiene(t, "cuenta en progreso", body, false, "Obtenidas", "Activar el enlace")
	_, body = n.get("/rutas/git")
	contiene(t, "ruta sin terminar", body, false, "Ver tu constancia")

	// Con el último, la tiene; es privada hasta que diga lo contrario.
	n.completarCurso("git", cursos["git"], 0)
	_, body = n.get("/rutas/git")
	contiene(t, "ruta terminada", body, true, `href="/constancias/git?de=base"`)
	res, body := n.get("/constancias/git?de=base")
	contiene(t, "constancia", body, true, "Constancia de ruta completada", ">Ana</h1>", "05 · Git", "Solo para ti")
	contiene(t, "constancia", body, false, "ana@correo.com", "/verificar/")
	if res.Header.Get("Cache-Control") != "private, no-store" {
		t.Error("la constancia no se guarda en cachés")
	}
	folio := folioEnPagina.FindString(body)
	if folio == "" {
		t.Fatal("la constancia no tiene folio")
	}
	if _, otra := n.get("/constancias/git"); folioEnPagina.FindString(otra) != folio {
		t.Error("el folio no cambia al volver a mirarla")
	}
	fuera := &navegador{t: t, h: n.h}
	res, body = fuera.get("/verificar/" + folio)
	if res.StatusCode != http.StatusNotFound || strings.Contains(body, "Ana") {
		t.Errorf("privada: desde fuera no se ve: %d", res.StatusCode)
	}
	_, inventado := fuera.get("/verificar/NL-2026-GIT-0000-0000")
	if inventado != body {
		t.Error("un folio privado y uno que no existe responden igual")
	}

	// Al activar el enlace, cualquiera la comprueba, sin ver el correo.
	if res, _ := fuera.post("/cuenta/constancias", url.Values{"publicas": {"si"}}); res.Header.Get("Location") != "/entrar" {
		t.Error("sin sesión no se cambia la privacidad")
	}
	n.post("/cuenta/constancias", url.Values{"publicas": {"si"}})
	res, body = fuera.get("/verificar/" + strings.ToLower(folio))
	contiene(t, "verificar", body, true, ">Ana</h1>", "05 · Git", folio, "Constancia verificable")
	contiene(t, "verificar", body, false, "ana@correo.com", "Volver a Mis constancias", "constancia-imprimir")
	if res.StatusCode != http.StatusOK || res.Header.Get("X-Robots-Tag") != "noindex" {
		t.Errorf("verificar: %d, robots %q", res.StatusCode, res.Header.Get("X-Robots-Tag"))
	}
	_, body = n.get("/constancias/git")
	contiene(t, "constancia pública", body, true, "/verificar/"+folio)
	n.post("/cuenta/constancias", url.Values{"publicas": {"no"}})
	if res, _ := fuera.get("/verificar/" + folio); res.StatusCode != http.StatusNotFound {
		t.Error("al volver a privada deja de verse")
	}

	for _, ruta := range []string{"/constancias/no-existe", "/constancias/git?de=py", "/constancias/docker"} {
		if res, _ := n.get(ruta); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s: %d", ruta, res.StatusCode)
		}
	}
}

// En Programación hay una por los niveles comunes y otra por cada lenguaje con niveles propios.
func TestConstanciasPorLenguaje(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,constancias")
	n.entrarComoAna()
	cursos, err := contenido.Cargar()
	if err != nil {
		t.Fatal(err)
	}
	n.escoger("js")
	n.completarCurso("programacion", cursos["programacion"].SinPartesApagadas(func(string) bool { return false }), 0)
	n.escoger("cob")
	n.completarCurso("programacion", cursos["programacion"].Variante("cob"), 0)
	_, body := n.get("/cuenta")
	contiene(t, "cuenta", body, true, "Obtenidas (2)", "01 · Programación (JavaScript)", "01 · Programación (COBOL)", "/constancias/programacion?de=cob")
	_, body = n.get("/constancias/programacion?de=cob")
	contiene(t, "la de COBOL", body, true, "(COBOL)")
	_, body = n.get("/constancias/programacion?de=lua")
	contiene(t, "la de Lua", body, true, "aún no está lista", "(Lua)")
	_, body = n.get("/rutas/programacion")
	contiene(t, "ruta en COBOL", body, true, `/constancias/programacion?de=cob`)
}

func TestConstanciasApagadas(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,entorno-git")
	n.entrarComoAna()
	for _, ruta := range []string{"/constancias/git", "/verificar/NL-2026-GIT-0000-0000"} {
		if res, _ := n.get(ruta); res.StatusCode != http.StatusNotFound {
			t.Errorf("%s: %d", ruta, res.StatusCode)
		}
	}
	if res, _ := n.post("/cuenta/constancias", url.Values{"publicas": {"si"}}); res.StatusCode != http.StatusNotFound {
		t.Errorf("privacidad: %d", res.StatusCode)
	}
	_, body := n.get("/cuenta")
	contiene(t, "cuenta", body, false, "Mis constancias", "constancia.css")
}

// Cada ruta tiene sus siglas, y con ellas sale un folio que la base acepta.
func TestSiglasDeFolio(t *testing.T) {
	cursos, err := contenido.Cargar()
	if err != nil {
		t.Fatal(err)
	}
	for _, r := range Rutas {
		if !regexp.MustCompile(`^[A-Z]{2,5}$`).MatchString(cursos[r.Slug].Ficha.Sigla) {
			t.Errorf("la ruta %s necesita siglas de 2 a 5 letras: %q", r.Slug, cursos[r.Slug].Ficha.Sigla)
		}
	}
}

// constanciasRotas falla en la operación que se le diga, como cuando la base de datos no responde.
type constanciasRotas struct {
	constancias.Almacen
	falla string
}

func (a *constanciasRotas) error(operacion string) error {
	if a.falla == operacion {
		return errors.New("clave-interna: la base no responde")
	}
	return nil
}

func (a *constanciasRotas) Emitir(ctx context.Context, c constancias.Constancia) error {
	if err := a.error("emitir"); err != nil {
		return err
	}
	return a.Almacen.Emitir(ctx, c)
}

func (a *constanciasRotas) DeUsuario(ctx context.Context, id string) ([]constancias.Constancia, error) {
	if err := a.error("leer"); err != nil {
		return nil, err
	}
	return a.Almacen.DeUsuario(ctx, id)
}

func (a *constanciasRotas) Publica(ctx context.Context, folio string) (constancias.Constancia, error) {
	if err := a.error("verificar"); err != nil {
		return constancias.Constancia{}, err
	}
	return a.Almacen.Publica(ctx, folio)
}

func (a *constanciasRotas) Compartidas(ctx context.Context, id string) (bool, error) {
	if err := a.error("privacidad"); err != nil {
		return false, err
	}
	return a.Almacen.Compartidas(ctx, id)
}

func (a *constanciasRotas) Compartir(ctx context.Context, id string, publicas bool, cuando time.Time) error {
	if err := a.error("compartir"); err != nil {
		return err
	}
	return a.Almacen.Compartir(ctx, id, publicas, cuando)
}

// Si la base falla, se dice sin enseñar el error por dentro ni dar por buena una constancia; al volver, todo sigue.
func TestConstanciasConLaBaseCaida(t *testing.T) {
	roto := &constanciasRotas{Almacen: constancias.NuevaMemoria()}
	s, err := New(Options{Flags: flags.Parse("aula,entorno-git,constancias"), Constancias: constancias.NuevoServicio(roto)})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	cursos, err := contenido.Cargar()
	if err != nil {
		t.Fatal(err)
	}
	n.completarCurso("git", cursos["git"], 0)
	falla := func(operacion string, res *http.Response, body string) {
		t.Helper()
		if res.StatusCode != http.StatusInternalServerError || strings.Contains(body, "clave-interna") || folioEnPagina.MatchString(body) {
			t.Errorf("%s: %d", operacion, res.StatusCode)
		}
	}
	for _, operacion := range []string{"emitir", "leer", "privacidad"} {
		roto.falla = operacion
		res, body := n.get("/constancias/git")
		falla(operacion, res, body)
	}
	roto.falla = "verificar"
	res, body := n.get("/verificar/NL-2026-GIT-0000-0000")
	falla("verificar", res, body)
	roto.falla = "compartir"
	res, body = n.post("/cuenta/constancias", url.Values{"publicas": {"si"}})
	falla("compartir", res, body)

	roto.falla = ""
	if _, body := n.get("/constancias/git"); !folioEnPagina.MatchString(body) {
		t.Error("al volver la base, tiene su constancia")
	}
	if ya, _ := roto.Compartidas(context.Background(), "nadie"); ya {
		t.Error("sin haberlo dicho, no se comparte")
	}
	if res, _ := n.post("/cuenta/constancias", url.Values{"publicas": {strings.Repeat("x", 1<<20)}}); res.StatusCode != http.StatusRequestEntityTooLarge {
		t.Errorf("formulario enorme: %d", res.StatusCode)
	}
}

// Un lenguaje o una ruta que ya no existen no rompen una constancia vieja.
func TestTituloDeConstancia(t *testing.T) {
	srv, _ := nuevoServidorConAdmin(t)
	for _, c := range []struct{ slug, pista, lenguaje, quiero string }{
		{"datos", pistaSQL, "", "04 · Bases de datos (SQL)"},
		{"programacion", pistaBase, "py", "01 · Programación (Python)"},
		{"git", pistaBase, "", "05 · Git"},
		{"retirada", pistaBase, "", "retirada"},
	} {
		if got := srv.tituloPista(c.slug, c.pista, c.lenguaje); got != c.quiero {
			t.Errorf("%s/%s: %q, quería %q", c.slug, c.pista, got, c.quiero)
		}
	}
	if (pistaRuta{}).Sigue() != 0 || (pistaRuta{}).Completa() {
		t.Error("una ruta sin niveles no se completa ni tiene siguiente")
	}
}
