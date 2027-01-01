package web

import (
	"net/http"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/flags"
)

// Prototipo de la terminal Linux real: con su interruptor encendido, solo LIN-1 y LIN-2 se abren en
// linux-vm; el resto sigue en la terminal simulada. Apagado, solo las cuentas de administrador lo ven.
func TestEntornoSustitutoLinuxVM(t *testing.T) {
	casos := []struct {
		flags, reto string
		admin, vm   bool
	}{
		{"aula,entorno-linux,entorno-linux-vm", "LIN-1.1.1", false, true},
		{"aula,entorno-linux,entorno-linux-vm", "LIN-2.4.1", false, true},
		{"aula,entorno-linux,entorno-linux-vm", "LIN-3.1.1", false, false},
		{"aula,entorno-linux,entorno-linux-vm", "LIN-11.1.1", false, false},
		{"aula,entorno-linux", "LIN-1.1.1", false, false},
		// Interruptor apagado: el administrador la ve, solo en LIN-1 y LIN-2.
		{"aula,entorno-linux", "LIN-1.1.1", true, true},
		{"aula,entorno-linux", "LIN-2.4.1", true, true},
		{"aula,entorno-linux", "LIN-3.1.1", true, false},
	}
	for _, c := range casos {
		s, err := New(Options{Flags: flags.Parse(c.flags)})
		if err != nil {
			t.Fatal(err)
		}
		otro, u, ok := s.entornoSustituto("linux", c.reto, c.admin)
		if ok != c.vm {
			t.Errorf("%s con %q (admin=%v): sustituto=%v, quería %v", c.reto, c.flags, c.admin, ok, c.vm)
		}
		if ok && (otro != "linux-vm" || !strings.Contains(u, "/static/entornos/linux-vm/entorno.html")) {
			t.Errorf("%s: sustituto %q %q", c.reto, otro, u)
		}
	}
}

// Git real: todos los retos de Git con su interruptor; apagado, solo las cuentas de administrador.
func TestEntornoSustitutoGitVM(t *testing.T) {
	for _, c := range []struct {
		flags     string
		admin, vm bool
	}{
		{"aula,entorno-git", false, false},
		{"aula,entorno-git", true, true},
		{"aula,entorno-git,entorno-git-vm", false, true},
	} {
		s, err := New(Options{Flags: flags.Parse(c.flags)})
		if err != nil {
			t.Fatal(err)
		}
		for _, reto := range []string{"GIT-1.1.1", "GIT-10.4.3"} {
			if otro, _, ok := s.entornoSustituto("git", reto, c.admin); ok != c.vm || (ok && otro != "git-vm") {
				t.Errorf("%s con %q (admin=%v): %q %v, quería %v", reto, c.flags, c.admin, otro, ok, c.vm)
			}
		}
	}
}

// La consola SQL con PostgreSQL real no se abre a los administradores con su interruptor apagado.
func TestEntornoSustitutoSQLNoEsSoloAdmin(t *testing.T) {
	s, err := New(Options{Flags: flags.Parse("aula,entorno-sql")})
	if err != nil {
		t.Fatal(err)
	}
	if _, _, ok := s.entornoSustituto("sql", "SQL-1.1.1", true); ok {
		t.Error("sql-pg no debería abrirse con su interruptor apagado")
	}
}

// Quien prefiere el simulador ligero lo elige una vez y vale para los demás retos de ese motor; puede volver.
func TestCambiarDeMotor(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-linux,entorno-linux-vm,entorno-sql,entorno-sql-pg")
	n.entrarComoAna()
	abre := func(ruta string, real bool) string {
		t.Helper()
		_, body := n.get(ruta)
		if got := strings.Contains(body, "/entornos/linux-vm/") || strings.Contains(body, "/entornos/sql-pg/"); got != real {
			t.Errorf("%s: motor real=%v, quería %v", ruta, got, real)
		}
		return body
	}
	body := abre("/aula/linux/LIN-1.1.1", true)
	for _, debe := range []string{`id="error-motor"`, `id="carga-progreso"`, `href="/aula/linux/LIN-1.1.1?motor=ligero"`, "En tu navegador"} {
		if !strings.Contains(body, debe) {
			t.Errorf("con el motor real falta %q", debe)
		}
	}
	if strings.Contains(body, "aviso-motor") {
		t.Error("con el interruptor encendido no es una vista previa")
	}
	res, _ := n.get("/aula/linux/LIN-1.1.1?motor=ligero")
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/aula/linux/LIN-1.1.1" {
		t.Fatalf("cambiar de motor debe volver al reto: %d %q", res.StatusCode, res.Header.Get("Location"))
	}
	if body = abre("/aula/linux/LIN-2.1.1", false); !strings.Contains(body, "Usar Terminal Linux real") || strings.Contains(body, `id="error-motor"`) {
		t.Error("en el ligero debe poder volver al real, y no llevar su tarjeta de error")
	}
	abre("/aula/datos/SQL-1.1.1", true) // la elección es por motor
	n.get("/aula/linux/LIN-1.1.1?motor=real")
	abre("/aula/linux/LIN-1.1.1", true)
	if _, body = n.get("/aula/linux/LIN-3.1.1"); strings.Contains(body, "motor-cambiar") {
		t.Error("un reto con un solo motor no ofrece cambiar")
	}
}

// Con el interruptor apagado, el administrador ve la vista previa avisada y el panel dice quién ve cada motor.
func TestMotoresRealesEnElPanel(t *testing.T) {
	estados := func(f string) []string {
		s, err := New(Options{Flags: flags.Parse(f)})
		if err != nil {
			t.Fatal(err)
		}
		out := []string{}
		for _, m := range s.motoresReales() {
			out = append(out, m.Bandera+"="+m.Estado)
		}
		return out
	}
	if got := strings.Join(estados("aula"), ","); got != "entorno-ia=Solo administradores,entorno-nube-vm=Solo administradores,entorno-redes-vm=Solo administradores,entorno-qa=Solo administradores,entorno-linux-vm=Solo administradores,entorno-git-vm=Solo administradores,entorno-sql-pg=Apagado" {
		t.Errorf("apagados: %s", got)
	}
	if got := strings.Join(estados("aula,entorno-ia,entorno-nube-vm,entorno-redes-vm,entorno-qa,entorno-linux-vm,entorno-git-vm,entorno-sql-pg"), ","); got != "entorno-ia=Lo ven todos,entorno-nube-vm=Lo ven todos,entorno-redes-vm=Lo ven todos,entorno-qa=Lo ven todos,entorno-linux-vm=Lo ven todos,entorno-git-vm=Lo ven todos,entorno-sql-pg=Lo ven todos" {
		t.Errorf("encendidos: %s", got)
	}
}
