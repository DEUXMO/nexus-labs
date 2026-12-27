package web

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

type pingerFalso struct{ err error }

func (p pingerFalso) Ping(context.Context) error { return p.err }

type almacenAdminRoto struct {
	*cuentas.Memoria
	fallaListar  bool
	fallaCambiar bool
}

func (a almacenAdminRoto) ListarUsuarios(ctx context.Context) ([]cuentas.Usuario, error) {
	if a.fallaListar {
		return nil, errors.New("fallo listar")
	}
	return a.Memoria.ListarUsuarios(ctx)
}

func (a almacenAdminRoto) CambiarRol(ctx context.Context, id, rol string) error {
	if a.fallaCambiar {
		return errors.New("fallo cambiar")
	}
	return a.Memoria.CambiarRol(ctx, id, rol)
}

func nuevoServidorConAdmin(t *testing.T) (*Server, *cuentas.Servicio) {
	t.Helper()
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria()).ConAdmins([]string{"admin@nexus.local"})
	srv, err := New(Options{
		Cuentas: svc,
		Flags:   flags.Parse("aula,entorno-programacion,entorno-git"),
	})
	if err != nil {
		t.Fatal(err)
	}
	return srv, svc
}

func entrarEnNavegador(t *testing.T, srv *Server, nombre, correo, clave string) (*http.Cookie, string) {
	t.Helper()
	form := url.Values{"nombre": {nombre}, "correo": {correo}, "clave": {clave}}
	req := httptest.NewRequest(http.MethodPost, "/crear-cuenta", strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusSeeOther {
		t.Fatalf("crear cuenta %s devolvió %d: %s", correo, rec.Code, rec.Body.String())
	}
	var sesion *http.Cookie
	for _, c := range rec.Result().Cookies() {
		if c.Name == "sesion" {
			sesion = c
		}
	}
	if sesion == nil {
		t.Fatalf("no se emitió cookie de sesión para %s", correo)
	}
	return sesion, rec.Header().Get("Location")
}

// gestorRoles es lo que comparten el servicio y el almacén en memoria.
type gestorRoles interface {
	ListarUsuarios(ctx context.Context) ([]cuentas.Usuario, error)
	CambiarRol(ctx context.Context, usuarioID, rol string) error
}

// entrarComoAdmin crea la cuenta admin@nexus.local y le da el rol (registrarse no lo da).
func entrarComoAdmin(t *testing.T, srv *Server, g gestorRoles, nombre string) (*http.Cookie, string) {
	t.Helper()
	cookie, destino := entrarEnNavegador(t, srv, nombre, "admin@nexus.local", "una frase larga")
	usuarios, err := g.ListarUsuarios(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	for _, u := range usuarios {
		if u.Correo == "admin@nexus.local" {
			if err := g.CambiarRol(context.Background(), u.ID, cuentas.RolAdministrador); err != nil {
				t.Fatal(err)
			}
		}
	}
	return cookie, destino
}

// Regresión: registrarse con un correo de ADMIN_EMAILS abría /admin a cualquiera.
func TestRegistrarseConCorreoAdminNoAbreElPanel(t *testing.T) {
	srv, _ := nuevoServidorConAdmin(t)
	cookie, _ := entrarEnNavegador(t, srv, "Intruso", "admin@nexus.local", "una frase larga")
	req := httptest.NewRequest(http.MethodGet, "/admin", nil)
	req.AddCookie(cookie)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("esperaba 403, dio %d", rec.Code)
	}
}

func TestAdminAccesoYRoles(t *testing.T) {
	srv, svc := nuevoServidorConAdmin(t)
	h := srv.Handler()

	// Sin sesión: redirige a /entrar.
	req := httptest.NewRequest(http.MethodGet, "/admin", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusSeeOther || rec.Header().Get("Location") != "/entrar" {
		t.Fatalf("sin sesión /admin debe redirigir a /entrar, dio %d %q", rec.Code, rec.Header().Get("Location"))
	}

	// Crear estudiante y administrador.
	cookieEst, _ := entrarEnNavegador(t, srv, "Estu", "estu@nexus.local", "una frase larga")
	cookieAdm, _ := entrarComoAdmin(t, srv, svc, "Admin")

	// Estudiante en /inicio no ve "Panel admin" y en /admin recibe 403.
	reqInicioEst := httptest.NewRequest(http.MethodGet, "/inicio", nil)
	reqInicioEst.AddCookie(cookieEst)
	recInicioEst := httptest.NewRecorder()
	h.ServeHTTP(recInicioEst, reqInicioEst)
	if strings.Contains(recInicioEst.Body.String(), "Panel admin") {
		t.Error("un estudiante no debe ver el enlace Panel admin")
	}

	reqAdmEst := httptest.NewRequest(http.MethodGet, "/admin", nil)
	reqAdmEst.AddCookie(cookieEst)
	recAdmEst := httptest.NewRecorder()
	h.ServeHTTP(recAdmEst, reqAdmEst)
	if recAdmEst.Code != http.StatusForbidden {
		t.Fatalf("un estudiante en /admin debe recibir 403, dio %d", recAdmEst.Code)
	}

	// Estudiante no puede cambiar roles.
	usuarios, err := svc.ListarUsuarios(context.Background())
	if err != nil || len(usuarios) != 2 {
		t.Fatalf("esperaba 2 usuarios, tengo %d (%v)", len(usuarios), err)
	}
	var idEst, idAdm string
	for _, u := range usuarios {
		if u.Correo == "estu@nexus.local" {
			idEst = u.ID
		} else {
			idAdm = u.ID
		}
	}
	reqPostEst := httptest.NewRequest(http.MethodPost, "/admin/usuarios/"+idEst+"/rol", strings.NewReader("rol=administrador"))
	reqPostEst.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	reqPostEst.AddCookie(cookieEst)
	recPostEst := httptest.NewRecorder()
	h.ServeHTTP(recPostEst, reqPostEst)
	if recPostEst.Code != http.StatusForbidden {
		t.Fatalf("un estudiante no debe poder cambiar roles, dio %d", recPostEst.Code)
	}

	// Administrador ve Panel admin en /inicio y abre /admin con 200.
	reqInicioAdm := httptest.NewRequest(http.MethodGet, "/inicio", nil)
	reqInicioAdm.AddCookie(cookieAdm)
	recInicioAdm := httptest.NewRecorder()
	h.ServeHTTP(recInicioAdm, reqInicioAdm)
	if !strings.Contains(recInicioAdm.Body.String(), "Panel admin") {
		t.Error("un administrador debe ver el enlace Panel admin")
	}

	reqAdm := httptest.NewRequest(http.MethodGet, "/admin", nil)
	reqAdm.AddCookie(cookieAdm)
	recAdm := httptest.NewRecorder()
	h.ServeHTTP(recAdm, reqAdm)
	body := recAdm.Body.String()
	if recAdm.Code != http.StatusOK {
		t.Fatalf("admin en /admin debe recibir 200, dio %d", recAdm.Code)
	}
	for _, want := range []string{"Estado general de la academia", "Rutas publicadas", "+1 en los últimos 7 días", "entorno-git", "Encendido", "Ver cuentas y roles", "Memoria local"} {
		if !strings.Contains(body, want) {
			t.Errorf("en /admin falta %q", want)
		}
	}

	// Intentar degradar al último administrador se rechaza con aviso claro.
	reqUltimo := httptest.NewRequest(http.MethodPost, "/admin/usuarios/"+idAdm+"/rol", strings.NewReader("rol=estudiante"))
	reqUltimo.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	reqUltimo.AddCookie(cookieAdm)
	recUltimo := httptest.NewRecorder()
	h.ServeHTTP(recUltimo, reqUltimo)
	if recUltimo.Code != http.StatusSeeOther || !strings.Contains(recUltimo.Header().Get("Location"), "error=ultimo-admin") {
		t.Fatalf("degradar al último admin debe avisar ultimo-admin, dio %d %q", recUltimo.Code, recUltimo.Header().Get("Location"))
	}

	// Promover estudiante y luego devolverlo a estudiante funciona.
	reqProm := httptest.NewRequest(http.MethodPost, "/admin/usuarios/"+idEst+"/rol", strings.NewReader("rol=administrador"))
	reqProm.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	reqProm.AddCookie(cookieAdm)
	recProm := httptest.NewRecorder()
	h.ServeHTTP(recProm, reqProm)
	if recProm.Code != http.StatusSeeOther || !strings.Contains(recProm.Header().Get("Location"), "aviso=rol-actualizado") {
		t.Fatalf("promover estudiante falló: %d %q", recProm.Code, recProm.Header().Get("Location"))
	}

	reqDeg := httptest.NewRequest(http.MethodPost, "/admin/usuarios/"+idEst+"/rol", strings.NewReader("rol=estudiante"))
	reqDeg.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	reqDeg.AddCookie(cookieAdm)
	recDeg := httptest.NewRecorder()
	h.ServeHTTP(recDeg, reqDeg)
	if recDeg.Code != http.StatusSeeOther || !strings.Contains(recDeg.Header().Get("Location"), "aviso=rol-actualizado") {
		t.Fatalf("degradar segundo admin falló: %d %q", recDeg.Code, recDeg.Header().Get("Location"))
	}

	// Protección CSRF rechaza POST desde otro origen.
	reqCSRF := httptest.NewRequest(http.MethodPost, "/admin/usuarios/"+idEst+"/rol", strings.NewReader("rol=administrador"))
	reqCSRF.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	reqCSRF.Header.Set("Origin", "https://otro-sitio.ejemplo")
	reqCSRF.AddCookie(cookieAdm)
	recCSRF := httptest.NewRecorder()
	h.ServeHTTP(recCSRF, reqCSRF)
	if recCSRF.Code != http.StatusForbidden {
		t.Fatalf("CSRF desde otro origen debe dar 403, dio %d", recCSRF.Code)
	}
}

func TestAdminEstadosDBYErrores(t *testing.T) {
	// Estado PostgreSQL conectada y sin respuesta.
	for _, tc := range []struct {
		err  error
		want string
	}{
		{nil, "PostgreSQL conectada"},
		{errors.New("caida"), "PostgreSQL sin respuesta"},
	} {
		svc := cuentas.NuevoServicio(cuentas.NuevaMemoria()).ConAdmins([]string{"admin@nexus.local"})
		srv, err := New(Options{
			DB:      pingerFalso{err: tc.err},
			Cuentas: svc,
			Flags:   flags.Parse("aula,entorno-programacion"),
		})
		if err != nil {
			t.Fatal(err)
		}
		cookieAdm, _ := entrarComoAdmin(t, srv, svc, "Admin")
		req := httptest.NewRequest(http.MethodGet, "/admin", nil)
		req.AddCookie(cookieAdm)
		rec := httptest.NewRecorder()
		srv.Handler().ServeHTTP(rec, req)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), tc.want) {
			t.Errorf("GET /admin con err=%v: esperaba %q (HTTP %d)", tc.err, tc.want, rec.Code)
		}
	}

	// Avisos, errores de consulta y ramas de error en POST /admin/usuarios/{id}/rol.
	srv, svc := nuevoServidorConAdmin(t)
	h := srv.Handler()
	cookieAdm, _ := entrarComoAdmin(t, srv, svc, "Admin")
	usuarios, err := svc.ListarUsuarios(context.Background())
	if err != nil || len(usuarios) != 1 {
		t.Fatalf("esperaba 1 usuario, tengo %d (%v)", len(usuarios), err)
	}
	idAdm := usuarios[0].ID

	for _, tc := range []struct {
		query string
		want  string
	}{
		{"?aviso=rol-actualizado", "Rol actualizado correctamente."},
		{"?error=ultimo-admin", "No puedes quitar el rol al último administrador de la academia."},
		{"?error=rol-invalido", "El rol solicitado no es válido."},
		{"?error=usuario-no-encontrado", "No se encontró la cuenta indicada."},
	} {
		req := httptest.NewRequest(http.MethodGet, "/admin/cuentas"+tc.query, nil)
		req.AddCookie(cookieAdm)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), tc.want) {
			t.Errorf("GET /admin/cuentas%s: esperaba %q (HTTP %d)", tc.query, tc.want, rec.Code)
		}
	}

	// Rol inválido y usuario inexistente.
	for _, tc := range []struct {
		path string
		rol  string
		want string
	}{
		{"/admin/usuarios/" + idAdm + "/rol", "superusuario", "error=rol-invalido"},
		{"/admin/usuarios/no-existe/rol", "administrador", "error=usuario-no-encontrado"},
	} {
		req := httptest.NewRequest(http.MethodPost, tc.path, strings.NewReader("rol="+tc.rol))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		req.AddCookie(cookieAdm)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusSeeOther || !strings.Contains(rec.Header().Get("Location"), tc.want) {
			t.Errorf("POST %s (%s): esperaba %q, dio %d %q", tc.path, tc.rol, tc.want, rec.Code, rec.Header().Get("Location"))
		}
	}

	// Formulario demasiado grande → 413.
	grande := "rol=" + strings.Repeat("a", limiteFormulario+16)
	reqGrande := httptest.NewRequest(http.MethodPost, "/admin/usuarios/"+idAdm+"/rol", strings.NewReader(grande))
	reqGrande.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	reqGrande.AddCookie(cookieAdm)
	recGrande := httptest.NewRecorder()
	h.ServeHTTP(recGrande, reqGrande)
	if recGrande.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("cuerpo > limiteFormulario: esperaba 413, dio %d", recGrande.Code)
	}

	// Errores internos de ListarUsuarios y CambiarRol → 500.
	mem := cuentas.NuevaMemoria()
	svcRoto := cuentas.NuevoServicio(almacenAdminRoto{Memoria: mem, fallaListar: true, fallaCambiar: true}).ConAdmins([]string{"admin@nexus.local"})
	srvRoto, err := New(Options{Cuentas: svcRoto, Flags: flags.Parse("aula")})
	if err != nil {
		t.Fatal(err)
	}
	cookieRoto, _ := entrarComoAdmin(t, srvRoto, mem, "Admin")
	reqListErr := httptest.NewRequest(http.MethodGet, "/admin", nil)
	reqListErr.AddCookie(cookieRoto)
	recListErr := httptest.NewRecorder()
	srvRoto.Handler().ServeHTTP(recListErr, reqListErr)
	if recListErr.Code != http.StatusInternalServerError {
		t.Errorf("ListarUsuarios roto: esperaba 500, dio %d", recListErr.Code)
	}
	reqChgErr := httptest.NewRequest(http.MethodPost, "/admin/usuarios/"+idAdm+"/rol", strings.NewReader("rol=estudiante"))
	reqChgErr.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	reqChgErr.AddCookie(cookieRoto)
	recChgErr := httptest.NewRecorder()
	srvRoto.Handler().ServeHTTP(recChgErr, reqChgErr)
	if recChgErr.Code != http.StatusInternalServerError {
		t.Errorf("CambiarRol roto: esperaba 500, dio %d", recChgErr.Code)
	}
}

func TestRutasDelInicio(t *testing.T) {
	curso := &contenido.Curso{
		Niveles: []*contenido.Nivel{
			{ID: "N1", Retos: []*contenido.Reto{{ID: "R1"}, {ID: "R2"}}},
			{ID: "N2", Retos: []*contenido.Reto{{ID: "R3"}}},
		},
	}
	otro := &contenido.Curso{Niveles: []*contenido.Nivel{{ID: "W1", Retos: []*contenido.Reto{{ID: "W1.1"}, {ID: "W1.2"}}}}}
	rutas := []Route{
		{Slug: "prog", Name: "Programación", Status: "abierta", Niveles: 2},
		{Slug: "web", Name: "Web", Status: "abierta", Niveles: 1},
		{Slug: "datos", Name: "Datos", Status: "proxima", Niveles: 2},
	}
	cursos := map[string]*contenido.Curso{"prog": curso, "web": otro}
	resumen := func(hechos ...string) string {
		h := map[string]bool{}
		for _, id := range hechos {
			h[id] = true
		}
		var v vistaInicio
		v.ponerRutas(rutas, cursos, h)
		var b strings.Builder
		for _, r := range v.Rutas {
			fmt.Fprintf(&b, "%d %s %d/%d %d/%d,", r.Numero, r.EstadoTexto, r.NivelesHechos, r.TotalNiveles, r.RetosHechos, r.TotalRetos)
		}
		return b.String()
	}
	for _, c := range []struct {
		hechos []string
		want   string
	}{
		{nil, "1 Sin empezar 0/2 0/3,2 Sin empezar 0/1 0/2,3 Próximamente 0/2 0/0,"},
		{[]string{"R1", "R2"}, "1 En curso 1/2 2/3,2 Sin empezar 0/1 0/2,3 Próximamente 0/2 0/0,"},
		// Una ruta empezada pasa a mostrarse con su avance.
		{[]string{"R1", "R2", "R3", "W1.1"}, "1 Completada 2/2 3/3,2 En curso 0/1 1/2,3 Próximamente 0/2 0/0,"},
	} {
		if got := resumen(c.hechos...); got != c.want {
			t.Errorf("con %v:\n  %s\nesperaba\n  %s", c.hechos, got, c.want)
		}
	}
}

func TestHelpersYCabeceraSalirEtapa10(t *testing.T) {
	if got := numeroModulo(0); got != "01" {
		t.Errorf("numeroModulo(0) = %q, esperaba 01", got)
	}
	if got := numeroModulo(6); got != "07" {
		t.Errorf("numeroModulo(6) = %q, esperaba 07", got)
	}
	for _, tc := range []struct{ in, want string }{
		{"", "U"},
		{"   ", "U"},
		{"Ana", "A"},
		{"ana morales", "AM"},
		{"Carlos Ruiz Pérez", "CR"},
		{"ángel ñíguez", "ÁÑ"},
	} {
		if got := iniciales(tc.in); got != tc.want {
			t.Errorf("iniciales(%q) = %q, esperaba %q", tc.in, got, tc.want)
		}
	}

	srv, svc := nuevoServidorConAdmin(t)
	h := srv.Handler()
	cookieAdm, _ := entrarComoAdmin(t, srv, svc, "Admin Academia")

	// Con un reto completado, Programación sale en curso.
	reqComp := httptest.NewRequest(http.MethodPost, "/aula/programacion/LOG-1.1.1/completado", nil)
	reqComp.AddCookie(cookieAdm)
	recComp := httptest.NewRecorder()
	h.ServeHTTP(recComp, reqComp)
	if recComp.Code != http.StatusOK {
		t.Fatalf("completar reto dio %d", recComp.Code)
	}

	for _, tc := range []struct {
		ruta  string
		wants []string
	}{
		{"/inicio", []string{`href="/admin">Panel admin</a>`, "Tus rutas", `data-estado="En curso"`, "Entrar a la ruta"}},
		{"/admin", []string{`class="cabecera-nombre" href="/cuenta"`, "Panel de gobierno", "Salud técnica y operación", "Ver fuentes oficiales"}},
	} {
		req := httptest.NewRequest(http.MethodGet, tc.ruta, nil)
		req.AddCookie(cookieAdm)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		body := rec.Body.String()
		if rec.Code != http.StatusOK {
			t.Fatalf("GET %s dio %d", tc.ruta, rec.Code)
		}
		for _, want := range tc.wants {
			if !strings.Contains(body, want) {
				t.Errorf("GET %s: falta %q", tc.ruta, want)
			}
		}
	}
}

// El administrador entra directo a su panel y la cabecera dice que es Administrador; el alumno sigue en /inicio.
func TestAdminEntraAlPanel(t *testing.T) {
	srv, svc := nuevoServidorConAdmin(t)
	h := srv.Handler()
	entrarEnNavegador(t, srv, "Estu", "estu@nexus.local", "una frase larga")
	entrarComoAdmin(t, srv, svc, "Admin")

	entrar := func(correo string) (string, *http.Cookie) {
		form := url.Values{"correo": {correo}, "clave": {"una frase larga"}}
		req := httptest.NewRequest(http.MethodPost, "/entrar", strings.NewReader(form.Encode()))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusSeeOther {
			t.Fatalf("entrar %s devolvió %d", correo, rec.Code)
		}
		var c *http.Cookie
		for _, k := range rec.Result().Cookies() {
			if k.Name == "sesion" {
				c = k
			}
		}
		return rec.Header().Get("Location"), c
	}
	if d, _ := entrar("estu@nexus.local"); d != "/inicio" {
		t.Errorf("el estudiante debe ir a /inicio, fue a %q", d)
	}
	d, cookieAdm := entrar("admin@nexus.local")
	if d != "/admin" {
		t.Errorf("el administrador debe ir a /admin, fue a %q", d)
	}
	req := httptest.NewRequest(http.MethodGet, "/inicio", nil)
	req.AddCookie(cookieAdm)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	cuerpo := rec.Body.String()
	if !strings.Contains(cuerpo, `cabecera-rol-admin">Administrador<`) || strings.Contains(cuerpo, `cabecera-rol">Estudiante<`) {
		t.Error("en «Ver como estudiante» la cabecera debe decir Administrador, no Estudiante")
	}
}
