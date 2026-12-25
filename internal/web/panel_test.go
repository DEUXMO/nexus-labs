package web

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

type panelPrueba struct {
	t   *testing.T
	srv *Server
	h   http.Handler
	adm *http.Cookie
}

func nuevoPanel(t *testing.T, interruptores string) *panelPrueba {
	t.Helper()
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria())
	srv, err := New(Options{Cuentas: svc, Flags: flags.Parse(interruptores), Logger: slog.New(slog.NewTextHandler(io.Discard, nil))})
	if err != nil {
		t.Fatal(err)
	}
	adm, _ := entrarComoAdmin(t, srv, svc, "Admin")
	return &panelPrueba{t: t, srv: srv, h: srv.Handler(), adm: adm}
}

func (p *panelPrueba) pedir(c *http.Cookie, metodo, ruta string, form url.Values) (int, string, string) {
	p.t.Helper()
	req := httptest.NewRequest(metodo, ruta, strings.NewReader(form.Encode()))
	if metodo == http.MethodPost {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	if c != nil {
		req.AddCookie(c)
	}
	rec := httptest.NewRecorder()
	p.h.ServeHTTP(rec, req)
	return rec.Code, rec.Body.String(), rec.Header().Get("Location")
}

func (p *panelPrueba) ver(c *http.Cookie, ruta string) string {
	p.t.Helper()
	_, body, _ := p.pedir(c, http.MethodGet, ruta, nil)
	return body
}

func (p *panelPrueba) cambiar(ruta, activo string) string {
	p.t.Helper()
	code, _, loc := p.pedir(p.adm, http.MethodPost, ruta, url.Values{"activo": {activo}})
	if code != http.StatusSeeOther {
		p.t.Fatalf("POST %s: %d", ruta, code)
	}
	return loc
}

const flagsPanel = "aula,entorno-programacion,entorno-git,prueba-sin-cuenta"

// Solo un administrador cambia rutas y lenguajes, y nunca desde otra web.
func TestPanelSoloAdministradores(t *testing.T) {
	p := nuevoPanel(t, flagsPanel)
	est, _ := entrarEnNavegador(t, p.srv, "Estu", "estu@nexus.local", "una frase larga")
	no := url.Values{"activo": {"no"}}
	for _, ruta := range []string{"/admin/rutas/git", "/admin/rutas/programacion/lenguajes/cob"} {
		if code, _, loc := p.pedir(nil, http.MethodPost, ruta, no); code != http.StatusSeeOther || loc != "/entrar" {
			t.Errorf("%s sin sesión: %d %s", ruta, code, loc)
		}
		if code, _, _ := p.pedir(est, http.MethodPost, ruta, no); code != http.StatusForbidden {
			t.Errorf("%s como estudiante: %d", ruta, code)
		}
		req := httptest.NewRequest(http.MethodPost, ruta, strings.NewReader(no.Encode()))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		req.Header.Set("Origin", "https://otro-sitio.ejemplo")
		req.AddCookie(p.adm)
		rec := httptest.NewRecorder()
		p.h.ServeHTTP(rec, req)
		if rec.Code != http.StatusForbidden {
			t.Errorf("%s desde otra web: %d", ruta, rec.Code)
		}
	}
	if code, _, _ := p.pedir(est, http.MethodGet, "/admin/cuentas", nil); code != http.StatusForbidden {
		t.Errorf("/admin/cuentas como estudiante: %d", code)
	}
	if !p.srv.ajustes.RutaActiva("git") || !p.srv.ajustes.LenguajeActivo("programacion", "cob") {
		t.Error("alguien sin permiso cambió un ajuste")
	}
	for _, ruta := range []string{"/admin/rutas/nada", "/admin/rutas/git/lenguajes/py", "/admin/rutas/programacion/lenguajes/nada"} {
		if code, _, _ := p.pedir(p.adm, http.MethodPost, ruta, no); code != http.StatusNotFound {
			t.Errorf("%s no existe: %d", ruta, code)
		}
	}
	if code, _, _ := p.pedir(p.adm, http.MethodPost, "/admin/rutas/git", url.Values{"activo": {"quizá"}}); code != http.StatusNotFound || !p.srv.ajustes.RutaActiva("git") {
		t.Errorf("un valor raro no cambia nada: %d", code)
	}
}

func TestPanelRutas(t *testing.T) {
	p := nuevoPanel(t, flagsPanel)
	est, _ := entrarEnNavegador(t, p.srv, "Estu", "estu@nexus.local", "una frase larga")

	if body := p.ver(p.adm, "/admin?confirmar=git"); !strings.Contains(body, "Confirmar ocultar") || !strings.Contains(body, "2 de 7") {
		t.Error("apagar una ruta pide confirmar")
	}
	if !p.srv.ajustes.RutaActiva("git") {
		t.Error("abrir la confirmación no cambia nada")
	}
	p.cambiar("/admin/rutas/git", "no")
	if body := p.ver(est, "/rutas/git"); !strings.Contains(body, "Próximamente") {
		t.Error("la ruta apagada dice «Próximamente»")
	}
	if code, _, _ := p.pedir(est, http.MethodGet, "/aula/git/GIT-1.1.1", nil); code != http.StatusNotFound {
		t.Errorf("el aula de una ruta apagada no se abre: %d", code)
	}
	if body := p.ver(p.adm, "/admin"); !strings.Contains(body, "1 de 7") || !strings.Contains(body, "desactivó <strong>Git</strong>") {
		t.Error("el panel cuenta la ruta apagada y anota quién lo hizo")
	}
	p.cambiar("/admin/rutas/git", "si")
	if code, _, _ := p.pedir(est, http.MethodGet, "/aula/git/GIT-1.1.1", nil); code != http.StatusOK {
		t.Errorf("al encenderla vuelve: %d", code)
	}

	// Lo que la configuración del servidor no permite, el panel no lo enciende.
	if loc := p.cambiar("/admin/rutas/web", "si"); !strings.Contains(loc, "error=no-publicable") {
		t.Errorf("web está apagada en FLAGS: %s", loc)
	}
	if body := p.ver(p.adm, "/admin?confirmar=web&error=no-publicable"); strings.Contains(body, "Confirmar ocultar") || !strings.Contains(body, "Está apagada en la configuración del servidor") {
		t.Error("una ruta en borrador no se puede tocar y dice por qué")
	}
}

func TestPanelLenguajes(t *testing.T) {
	p := nuevoPanel(t, flagsPanel)
	est, _ := entrarEnNavegador(t, p.srv, "Estu", "estu@nexus.local", "una frase larga")
	escoger := func(id string) (int, string) {
		code, _, loc := p.pedir(est, http.MethodPost, "/rutas/programacion/lenguaje", url.Values{"lenguaje": {id}})
		return code, loc
	}
	superar := func(reto string) {
		t.Helper()
		if code, _, _ := p.pedir(est, http.MethodPost, "/aula/programacion/"+reto+"/completado", nil); code != http.StatusOK {
			t.Fatalf("superar %s: %d", reto, code)
		}
	}
	const cob, py, js = "/admin/rutas/programacion/lenguajes/cob", "/admin/rutas/programacion/lenguajes/py", "/admin/rutas/programacion/lenguajes/js"

	// Todos los del catálogo salen solos en el panel.
	body := p.ver(p.adm, "/admin?abrir=programacion")
	for _, l := range p.srv.cursos["programacion"].Opciones() {
		if !strings.Contains(body, `id="lenguaje-`+l.ID+`"`) {
			t.Errorf("falta %s en el panel", l.Nombre)
		}
	}
	if strings.Contains(p.ver(p.adm, "/admin"), `id="lenguaje-py"`) || !strings.Contains(p.ver(p.adm, "/admin?confirmar=programacion/cob"), "Desactivar <strong>COBOL</strong>") {
		t.Error("cerrado no enseña los lenguajes; al apagar uno pide confirmar")
	}

	// Un estudiante de COBOL lo pierde de vista, escoge otro y conserva su avance.
	if code, _ := escoger("cob"); code != http.StatusSeeOther {
		t.Fatalf("escoger COBOL: %d", code)
	}
	superar("COB-1.1.1")
	p.cambiar(cob, "no")
	for _, ruta := range []string{"/", "/cuenta", "/rutas/programacion"} {
		if b := p.ver(est, ruta); strings.Contains(b, `value="cob"`) || strings.Contains(b, "<h3>COBOL</h3>") {
			t.Errorf("%s sigue ofreciendo COBOL", ruta)
		}
	}
	if b := p.ver(est, "/rutas/programacion"); !strings.Contains(b, "COBOL está en pausa por ahora") || !strings.Contains(b, `value="py"`) {
		t.Error("se le explica y se le pide otro lenguaje")
	}
	if code, _, loc := p.pedir(est, http.MethodGet, "/aula/programacion", nil); code != http.StatusSeeOther || loc != "/rutas/programacion#lenguaje" {
		t.Errorf("el aula manda a escoger: %d %s", code, loc)
	}
	if code, _ := escoger("cob"); code != http.StatusBadRequest {
		t.Errorf("COBOL apagado no se puede escoger: %d", code)
	}
	if code, _, _ := p.pedir(est, http.MethodGet, "/inicio", nil); code != http.StatusOK {
		t.Errorf("el inicio sigue funcionando: %d", code)
	}
	escoger("py")
	superar("LOG-1.1.1")
	p.cambiar(cob, "si")
	escoger("cob")
	if _, _, loc := p.pedir(est, http.MethodGet, "/aula/programacion", nil); loc != "/aula/programacion/COB-1.1.2" {
		t.Errorf("al volver COBOL retoma donde iba: %s", loc)
	}

	// Con Python apagado sigue en JavaScript mientras tanto (comparten retos) y vuelve solo a Python.
	escoger("py")
	if _, loc := escoger("js"); loc != "/cuenta#lenguaje" {
		t.Errorf("con retos hechos y Python encendido no se cambia: %s", loc)
	}
	p.cambiar(py, "no")
	if b := p.ver(est, "/"); strings.Contains(b, "¿Python o JavaScript?") {
		t.Error("la portada no compara con un lenguaje apagado")
	}
	if _, loc := escoger("js"); loc != "/aula/programacion" {
		t.Fatalf("con Python apagado sí puede seguir en JavaScript: %s", loc)
	}
	if b := p.ver(est, "/aula/programacion/LOG-1.1.2"); !strings.Contains(b, "main.js") {
		t.Error("sigue en JavaScript mientras tanto")
	}
	superar("LOG-1.1.2")
	p.cambiar(py, "si")
	if b := p.ver(est, "/aula/programacion/LOG-1.1.3"); !strings.Contains(b, "main.py") || !strings.Contains(b, "Reto 3 de 12") {
		t.Error("al volver Python retoma con él")
	}
	hechos, err := p.srv.progreso.Completados(context.Background(), idDe(t, p.srv, "estu@nexus.local"), "")
	if err != nil || len(hechos) != 3 {
		t.Errorf("nadie pierde su avance: %v %v", hechos, err)
	}

	// El último activo no se apaga solo; el módulo entero sí, y conserva el estado de cada uno.
	for _, l := range p.srv.cursos["programacion"].Opciones() {
		if l.ID != "py" {
			p.cambiar("/admin/rutas/programacion/lenguajes/"+l.ID, "no")
		}
	}
	if loc := p.cambiar(py, "no"); !strings.Contains(loc, "error=ultimo-lenguaje") || !p.srv.ajustes.LenguajeActivo("programacion", "py") {
		t.Errorf("el último lenguaje no se apaga: %s", loc)
	}
	if b := p.ver(p.adm, "/admin?abrir=programacion&confirmar=programacion/py"); !strings.Contains(b, "Es el último lenguaje activo") || strings.Contains(b, "Desactivar <strong>Python</strong>") {
		t.Error("el panel lo explica y no ofrece apagarlo")
	}
	p.cambiar(js, "si")
	p.cambiar("/admin/rutas/programacion", "no")
	if b := p.ver(p.adm, "/admin?abrir=programacion"); !strings.Contains(b, "En pausa · 2 guardados activos") || strings.Contains(b, "confirmar=programacion/") {
		t.Error("módulo en pausa: se ven los estados guardados y no se tocan")
	}
	if b := p.ver(est, "/rutas/programacion"); !strings.Contains(b, "Próximamente") {
		t.Error("el módulo apagado dice «Próximamente»")
	}
	p.cambiar("/admin/rutas/programacion", "si")
	if !p.srv.ajustes.LenguajeActivo("programacion", "js") || p.srv.ajustes.LenguajeActivo("programacion", "cob") {
		t.Error("al reactivar el módulo cada lenguaje recupera su estado")
	}
}

// Con base de datos, un lenguaje sin decidir llega apagado y el panel lo marca.
func TestPanelLenguajeRecienAgregado(t *testing.T) {
	p := nuevoPanel(t, flagsPanel)
	mem := ajustes.NuevaMemoria()
	p.srv.ajustes = ajustes.NuevoServicio(mem)
	if err := p.srv.ajustes.CambiarLenguaje(context.Background(), "programacion", "py", []string{"py"}, true, ajustes.Suceso{Actor: "x"}); err != nil {
		t.Fatal(err)
	}
	if b := p.ver(p.adm, "/admin?abrir=programacion"); !strings.Contains(b, "Recién agregado") {
		t.Error("el panel marca lo recién agregado")
	}
	if b := p.ver(nil, "/"); strings.Contains(b, "<h3>COBOL</h3>") || !strings.Contains(b, "<h3>Python</h3>") {
		t.Error("la portada solo enseña los activados")
	}
	if b := p.ver(nil, "/rutas/programacion?probar=1"); strings.Contains(b, `value="cob"`) || !strings.Contains(b, `value="py"`) {
		t.Error("la elección solo ofrece los activados")
	}
}

// La prueba sin cuenta también respeta los ajustes y no pierde lo hecho en los retos compartidos.
func TestPanelYPruebaSinCuenta(t *testing.T) {
	p := nuevoPanel(t, flagsPanel)
	cookie := &http.Cookie{Name: "prueba", Value: "py.3"}
	p.cambiar("/admin/rutas/programacion/lenguajes/py", "no")
	if _, _, loc := p.pedir(cookie, http.MethodGet, "/aula/programacion", nil); loc != "/rutas/programacion?probar=1" {
		t.Errorf("con su lenguaje apagado escoge otro: %s", loc)
	}
	req := httptest.NewRequest(http.MethodPost, "/rutas/programacion/lenguaje", strings.NewReader("lenguaje=js"))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.AddCookie(cookie)
	rec := httptest.NewRecorder()
	p.h.ServeHTTP(rec, req)
	if c := rec.Result().Cookies(); len(c) != 1 || c[0].Value != "js.3" {
		t.Errorf("conserva los dos retos al pasar a JavaScript: %v", c)
	}
	p.cambiar("/admin/rutas/programacion", "no")
	if b := p.ver(nil, "/"); strings.Contains(b, "Probar el primer reto") || !strings.Contains(b, "Crear cuenta gratis") {
		t.Error("con el módulo apagado no se ofrece la prueba")
	}
}

func TestPanelCuentas(t *testing.T) {
	p := nuevoPanel(t, flagsPanel)
	entrarEnNavegador(t, p.srv, "Leo <b>Paz</b>", "leo@nexus.local", "una frase larga")
	leo := idDe(t, p.srv, "leo@nexus.local")

	b := p.ver(p.adm, "/admin/cuentas")
	for _, want := range []string{"Todas (2)", "Administradores (1)", "leo@nexus.local", "Último administrador", "Leo &lt;b&gt;Paz&lt;/b&gt;", "Todavía no hay cambios anotados"} {
		if !strings.Contains(b, want) {
			t.Errorf("en Cuentas falta %q", want)
		}
	}
	if b := p.ver(p.adm, "/admin/cuentas?buscar=LEO@"); !strings.Contains(b, "leo@nexus.local") || strings.Contains(b, "admin@nexus.local") {
		t.Error("buscar por correo")
	}
	if b := p.ver(p.adm, "/admin/cuentas?rol=administrador&buscar=leo"); !strings.Contains(b, "Ninguna cuenta coincide con «leo»") {
		t.Error("buscar sin resultados")
	}
	if b := p.ver(p.adm, "/admin/cuentas?confirmar="+leo); !strings.Contains(b, "Confirmar cambio") {
		t.Error("cambiar un rol pide confirmar")
	}
	p.pedir(p.adm, http.MethodPost, "/admin/usuarios/"+leo+"/rol", url.Values{"rol": {"administrador"}})
	p.pedir(p.adm, http.MethodPost, "/admin/usuarios/"+leo+"/rol", url.Values{"rol": {"administrador"}}) // repetir no se anota
	b = p.ver(p.adm, "/admin/cuentas?registro=cuentas")
	if strings.Count(b, "hizo administrador a <strong>Leo &lt;b&gt;Paz&lt;/b&gt;</strong>") != 1 {
		t.Error("el cambio de rol queda anotado una vez")
	}
	if b := p.ver(p.adm, "/admin/cuentas?registro=rutas"); strings.Contains(b, "hizo administrador a") {
		t.Error("el registro se filtra por tipo")
	}
}

// Con PostgreSQL caída el panel abre, avisa y bloquea los interruptores.
func TestPanelBaseCaida(t *testing.T) {
	p := nuevoPanel(t, flagsPanel)
	p.srv.db = pingerFalso{err: errBase}
	b := p.ver(p.adm, "/admin?abrir=programacion&confirmar=git")
	if !strings.Contains(b, "Reintentar conexión") || !strings.Contains(b, "Interruptores bloqueados") {
		t.Error("avisa de que la base no responde")
	}
	if strings.Contains(b, `method="post"`) || strings.Contains(b, "Confirmar") || strings.Contains(b, errBase.Error()) {
		t.Error("sin base no se ofrece ningún cambio ni se enseña el error interno")
	}
}

func idDe(t *testing.T, srv *Server, correo string) string {
	t.Helper()
	us, err := srv.cuentas.ListarUsuarios(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, u := range us {
		if u.Correo == correo {
			return u.ID
		}
	}
	t.Fatalf("no está %s", correo)
	return ""
}

func servidorVacio(t *testing.T) *Server {
	t.Helper()
	srv, err := New(Options{})
	if err != nil {
		t.Fatal(err)
	}
	return srv
}
