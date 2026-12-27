package web

import (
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
