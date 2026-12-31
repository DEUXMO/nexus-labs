package web

import (
	"bytes"
	"context"
	"errors"
	"html"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// respaldoAnterior tiene la forma del archivo que descarga la versión anterior con «Respaldo».
const respaldoAnterior = `{"screenMode":"hub","studentName":"Ana Ruiz","chosenLogicLang":"js","xp":900,"streak":4,
"progress":{
 "LOG-1":{"readSubs":[],"labOk":true,"savedAnswers":{"q1":"","q2":"","q3":""},"approved":true},
 "LOG-2":{"labOk":true,"approved":false},
 "LOG-19":{"approved":true},
 "SQL-1":{"approved":true},
 "BACK-1":"algo raro",
 "DOCK-1":{"approved":false,"dockerSolved":{"DOCK-1.1.1":true,"DOCK-1.1.2":true,"DOCK-1.1.3":false,"DOCK-99.1.1":true}},
 "DOCK-2":{"approved":true,"dockerSolved":[]}},
"chat":[{"sender":"tutor","text":"Hola"}]}`

const rutaTraer = "/cuenta/traer-progreso"

func (n *navegador) subir(archivo, contenido string, campos ...string) (*http.Response, string) {
	n.t.Helper()
	var b bytes.Buffer
	w := multipart.NewWriter(&b)
	if archivo != "" {
		f, _ := w.CreateFormFile("archivo", archivo)
		_, _ = f.Write([]byte(contenido))
	}
	for i := 0; i+1 < len(campos); i += 2 {
		_ = w.WriteField(campos[i], campos[i+1])
	}
	_ = w.Close()
	req := httptest.NewRequest(http.MethodPost, rutaTraer, &b)
	req.Header.Set("Content-Type", w.FormDataContentType())
	return n.hacer(req)
}

var datosTraslado = regexp.MustCompile(`name="texto" value="([^"]*)"`)

func TestTraerProgreso(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,entorno-docker,migracion-v1")
	if res, _ := n.get(rutaTraer); res.Header.Get("Location") != "/entrar" {
		t.Errorf("sin sesión, manda a Entrar: %d", res.StatusCode)
	}
	n.entrarComoAna()
	n.post("/aula/docker/DOCK-1.1.1/completado", nil)
	_, body := n.get("/inicio")
	contiene(t, "inicio", body, true, "¿Ya practicabas en la versión anterior?", `href="/cuenta/traer-progreso"`)
	_, body = n.get("/cuenta")
	contiene(t, "cuenta", body, true, `href="/cuenta/traer-progreso"`)
	_, body = n.get(rutaTraer)
	contiene(t, "formulario", body, true, "Respaldo", `type="file"`)

	// La vista previa no guarda nada. 12 de LOG-1, 12 de DOCK-2 y uno suelto; el otro suelto ya estaba hecho.
	res, body := n.subir("nexus_labs_progreso_2026-12-31.json", respaldoAnterior)
	contiene(t, "previa", body, true, "nexus_labs_progreso_2026-12-31.json", "<dd>+25</dd>", "<dd>1</dd>", "+250 XP", "Sumar 25 retos", "01 · Programación", "07 · Docker")
	contiene(t, "previa", body, false, "Ana Ruiz", "LOG-19", "DOCK-99", "SQL-1", "DOCK-1.1.3")
	if res.StatusCode != http.StatusOK || res.Header.Get("Cache-Control") != "private, no-store" {
		t.Errorf("previa: %d", res.StatusCode)
	}
	_, inicio := n.get("/inicio")
	contiene(t, "antes de confirmar", inicio, true, "¿Ya practicabas en la versión anterior?")

	m := datosTraslado.FindStringSubmatch(body)
	if m == nil {
		t.Fatal("la vista previa no lleva los retos que hay que confirmar")
	}
	datos := html.UnescapeString(m[1])
	res, _ = n.subir("", "", "texto", datos, "confirmar", "si")
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != rutaTraer+"?listo=1" {
		t.Fatalf("confirmar: %d", res.StatusCode)
	}
	_, body = n.get(rutaTraer + "?listo=1")
	contiene(t, "listo", body, true, "25 retos sumados", "12 de Programación", "13 de Docker")
	// Sigue con el lenguaje que usaba allí, y el inicio ya no lo ofrece.
	_, body = n.get("/cuenta")
	contiene(t, "cuenta", body, true, "Aprendes con <strong>JavaScript</strong>")
	_, body = n.get("/inicio")
	contiene(t, "inicio", body, false, "¿Ya practicabas en la versión anterior?")

	// El mismo archivo otra vez: nada que sumar.
	_, body = n.subir("a.json", respaldoAnterior)
	contiene(t, "repetido", body, true, "Ya lo tienes todo")
	contiene(t, "repetido", body, false, `value="si"`)
	n.subir("", "", "texto", datos, "confirmar", "si")
	_, body = n.get("/inicio")
	contiene(t, "repetido no suma", body, true, "<dd>260</dd>")
}

func TestTraerProgresoConservaElLenguaje(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,migracion-v1")
	n.entrarComoAna()
	n.escoger("py")
	n.subir("", "", "texto", respaldoAnterior, "confirmar", "si")
	_, body := n.get("/cuenta")
	contiene(t, "cuenta", body, true, "Aprendes con <strong>Python")
}

func TestTraerProgresoArchivoMalo(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,migracion-v1")
	n.entrarComoAna()
	for _, c := range []struct {
		nombre, archivo string
		estado          int
		dice            string
	}{
		{"vacío", "", http.StatusUnprocessableEntity, "Elige el archivo"},
		{"cortado", respaldoAnterior[:200], http.StatusUnprocessableEntity, "No pudimos leer"},
		{"otro JSON", `{"hola":1}`, http.StatusUnprocessableEntity, "No pudimos leer"},
		{"una lista", `[1,2]`, http.StatusUnprocessableEntity, "No pudimos leer"},
		{"bytes sueltos", "{\"completados\":[\"\xff\"]}", http.StatusUnprocessableEntity, "No pudimos leer"},
		{"sin avance", `{"progress":{"LOG-1":{"approved":false}}}`, http.StatusUnprocessableEntity, "no hay nada que traer"},
		{"retos inventados", `{"completados":["LOG-1.9.9","COB-1.1.1","GIT-1.1.1"]}`, http.StatusUnprocessableEntity, "no hay nada que traer"},
		{"grande", `{"progress":{}}` + strings.Repeat(" ", limiteRespaldo), http.StatusRequestEntityTooLarge, "512 KB"},
		{"enorme", strings.Repeat("x", 3*limiteRespaldo), http.StatusRequestEntityTooLarge, "512 KB"},
	} {
		res, body := n.subir("r.json", c.archivo)
		if res.StatusCode != c.estado {
			t.Errorf("%s: %d, quería %d", c.nombre, res.StatusCode, c.estado)
		}
		contiene(t, c.nombre, body, true, c.dice, `role="alert"`)
	}
	// Lo pegado se queda para corregirlo, escapado.
	_, body := n.subir("", "", "texto", `{"<script>`)
	contiene(t, "pegado", body, true, `{&#34;&lt;script&gt;</textarea>`)
	if res, _ := n.post(rutaTraer, nil); res.StatusCode != http.StatusBadRequest {
		t.Errorf("sin formulario con archivos: %d", res.StatusCode)
	}
	if _, body := n.get("/inicio"); !strings.Contains(body, "<dd>0</dd>") {
		t.Error("ningún intento fallido suma XP")
	}
	_, body = n.get(rutaTraer + "?listo=1")
	contiene(t, "sin haber traído nada", body, true, `type="file"`)
}

func TestOcultarAvisoDeTraer(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion,migracion-v1")
	n.entrarComoAna()
	res, _ := n.post("/inicio/ocultar-aviso", nil)
	if res.Header.Get("Location") != "/inicio" || !strings.Contains(res.Header.Get("Set-Cookie"), cookieSinAviso+"=oculto; Path=/inicio;") {
		t.Fatalf("ocultar: %d %q", res.StatusCode, res.Header.Get("Set-Cookie"))
	}
	req := httptest.NewRequest(http.MethodGet, "/inicio", nil)
	req.AddCookie(&http.Cookie{Name: cookieSinAviso, Value: "oculto"})
	_, body := n.hacer(req)
	contiene(t, "inicio", body, false, "¿Ya practicabas en la versión anterior?")
	_, body = n.get("/cuenta")
	contiene(t, "sigue en Mi cuenta", body, true, rutaTraer)
}

func TestTraerProgresoApagado(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-programacion")
	n.entrarComoAna()
	if res, _ := n.get(rutaTraer); res.StatusCode != http.StatusNotFound {
		t.Errorf("GET: %d", res.StatusCode)
	}
	if res, _ := n.subir("a.json", respaldoAnterior, "confirmar", "si"); res.StatusCode != http.StatusNotFound {
		t.Errorf("POST: %d", res.StatusCode)
	}
	if res, _ := n.post("/inicio/ocultar-aviso", nil); res.StatusCode != http.StatusNotFound {
		t.Errorf("ocultar: %d", res.StatusCode)
	}
	for _, p := range []string{"/inicio", "/cuenta"} {
		_, body := n.get(p)
		contiene(t, p, body, false, "traer-progreso", "versión anterior")
	}
}

// trasladosRotos falla al traer el avance, como cuando la base de datos no responde.
type trasladosRotos struct {
	progreso.Almacen
	falla bool
}

var errTraslado = errors.New("clave-interna: la base no responde")

func (p *trasladosRotos) Trasladar(ctx context.Context, id string, retos []string, xp int, cuando time.Time) (progreso.Traslado, error) {
	if p.falla {
		return progreso.Traslado{}, errTraslado
	}
	return p.Almacen.Trasladar(ctx, id, retos, xp, cuando)
}

func (p *trasladosRotos) UltimoTraslado(ctx context.Context, id string) (progreso.Traslado, error) {
	if p.falla {
		return progreso.Traslado{}, errTraslado
	}
	return p.Almacen.UltimoTraslado(ctx, id)
}

func (p *trasladosRotos) Traslados(ctx context.Context, n int) (progreso.ResumenTraslados, error) {
	if p.falla {
		return progreso.ResumenTraslados{}, errTraslado
	}
	return p.Almacen.Traslados(ctx, n)
}

// El panel cuenta los traslados y solo enseña iniciales; si la base falla, el inicio y el panel salen igual.
func TestTrasladosEnElPanel(t *testing.T) {
	roto := &trasladosRotos{Almacen: progreso.NuevaMemoria()}
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	s, err := New(Options{Flags: flags.Parse("aula,entorno-programacion,entorno-docker,migracion-v1"), Cuentas: svc, Progreso: progreso.NuevoServicio(roto)})
	if err != nil {
		t.Fatal(err)
	}
	cookie, _ := entrarComoAdmin(t, s, svc, "Jefa")
	jefa := &navegador{t: t, h: s.Handler(), cookie: cookie}
	_, body := jefa.get("/admin")
	contiene(t, "panel vacío", body, true, "Nadie ha traído su avance todavía")

	ana := &navegador{t: t, h: s.Handler()}
	ana.entrarComoAna()
	ana.subir("", "", "texto", `{"completados":["LOG-1.1.1","DOCK-1.1.1","DOCK-1.1.2"]}`, "confirmar", "si")
	_, body = jefa.get("/admin")
	contiene(t, "panel", body, true, "1 cuenta trajo 3 retos", "<td>A</td>", "<td>+1</td>", "<td>+2</td>")

	roto.falla = true
	_, body = jefa.get("/admin")
	contiene(t, "panel con la base caída", body, false, "Progreso de la versión anterior", "clave-interna")
	_, body = ana.get("/inicio")
	contiene(t, "inicio con la base caída", body, false, "¿Ya practicabas en la versión anterior?", "clave-interna")
	for _, res := range []func() (*http.Response, string){
		func() (*http.Response, string) { return ana.get(rutaTraer + "?listo=1") },
		func() (*http.Response, string) {
			return ana.subir("", "", "texto", `{"completados":["LOG-1"]}`, "confirmar", "si")
		},
	} {
		r, body := res()
		if r.StatusCode != http.StatusInternalServerError || strings.Contains(body, "clave-interna") {
			t.Errorf("con la base caída: %d", r.StatusCode)
		}
	}
}
