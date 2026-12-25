package web

import (
	"context"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/ajustes"
)

func TestAdminCuentas(t *testing.T) {
	s, admin := servidorConPanel(t)
	entrarEnNavegador(t, s, "Leo <b>Paz</b>", "leo@nexus.local", "una frase larga")
	usuarios, err := s.cuentas.ListarUsuarios(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	var leo string
	for _, u := range usuarios {
		if u.Correo == "leo@nexus.local" {
			leo = u.ID
		}
	}
	rol := func(n *navegador, id, r string) (int, string) {
		res, _ := n.post("/admin/usuarios/"+id+"/rol", url.Values{"rol": {r}})
		return res.StatusCode, res.Header.Get("Location")
	}

	admin.debe("/admin/cuentas", []string{"Todas (2)", "Administradores (1)", "leo@nexus.local", "Último administrador", "Leo &lt;b&gt;Paz&lt;/b&gt;", "Todavía no hay cambios"}, []string{"<b>Paz", "Confirmar cambio"})
	admin.debe("/admin/cuentas?buscar=LEO@", []string{"leo@nexus.local"}, []string{"admin@nexus.local"})
	admin.debe("/admin/cuentas?rol=administrador&buscar=leo", []string{"Ninguna cuenta coincide con «leo»"}, nil)
	admin.debe("/admin/cuentas?buscar="+url.QueryEscape(`"><script>x`), []string{"Ninguna cuenta coincide"}, []string{"<script>x"})
	admin.debe("/admin/cuentas?confirmar="+leo, []string{"¿Hacer Administrador a", "Confirmar cambio"}, nil)

	// Sin permiso no se ve ni se cambia nada.
	if res, _ := (&navegador{t: t, h: s.Handler()}).get("/admin/cuentas"); res.Header.Get("Location") != "/entrar" {
		t.Errorf("sin sesión: %d", res.StatusCode)
	}
	est := alumno(t, s)
	if res, body := est.get("/admin/cuentas"); res.StatusCode != http.StatusForbidden || strings.Contains(body, "leo@nexus.local") {
		t.Errorf("un estudiante no ve las cuentas: %d", res.StatusCode)
	}
	if c, _ := rol(est, leo, "administrador"); c != http.StatusForbidden {
		t.Errorf("un estudiante no cambia roles: %d", c)
	}

	// Un cambio de rol queda anotado una sola vez; repetirlo o fallar no anota nada.
	for range 2 {
		if _, a := rol(admin, leo, "administrador"); a != "/admin/cuentas?aviso=rol-actualizado" {
			t.Errorf("dar el rol: %q", a)
		}
	}
	rol(admin, leo, "jefe")
	_, body := admin.get("/admin/cuentas?registro=cuentas")
	if strings.Count(body, "Jefa hizo administrador a <strong>Leo &lt;b&gt;Paz&lt;/b&gt;</strong>") != 1 || strings.Count(body, "<time") != 1 {
		t.Error("el cambio de rol debe quedar anotado una vez")
	}
	rol(admin, leo, "estudiante")
	admin.debe("/admin", []string{"Jefa quitó el rol de administrador a <strong>Leo"}, nil)

	admin.cambiar("ruta:git", "no", "aviso=visibilidad")
	admin.debe("/admin/cuentas?registro=rutas", []string{"ocultó"}, []string{"quitó el rol"})
	admin.debe("/admin/cuentas?registro=lenguajes", []string{"Todavía no hay cambios"}, []string{"quitó el rol", "ocultó"})

	// Si el registro no responde, el rol cambia igual.
	s.ajustes = ajustes.NuevoServicio(ajustesRotos{})
	if _, a := rol(admin, leo, "administrador"); a != "/admin/cuentas?aviso=rol-actualizado" {
		t.Errorf("con el registro caído: %q", a)
	}
	if res, _ := admin.get("/admin/cuentas"); res.StatusCode != http.StatusInternalServerError {
		t.Errorf("registro caído: %d", res.StatusCode)
	}
}
