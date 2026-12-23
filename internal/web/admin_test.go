package web

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
)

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
	cookieAdm, _ := entrarEnNavegador(t, srv, "Admin", "admin@nexus.local", "una frase larga")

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
	for _, want := range []string{"Panel de la academia", "entorno-git", "Encendido", "estu@nexus.local", "admin@nexus.local", "Memoria local"} {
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
