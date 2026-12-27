package web

import (
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/flags"
)

// Prototipo de la terminal Linux real: con su interruptor encendido, solo LIN-1 y LIN-2 se abren en
// linux-vm; el resto sigue en la terminal simulada. Apagado, nada cambia.
func TestEntornoSustitutoLinuxVM(t *testing.T) {
	casos := []struct {
		flags, reto string
		vm          bool
	}{
		{"aula,entorno-linux,entorno-linux-vm", "LIN-1.1.1", true},
		{"aula,entorno-linux,entorno-linux-vm", "LIN-2.4.1", true},
		{"aula,entorno-linux,entorno-linux-vm", "LIN-3.1.1", false},
		{"aula,entorno-linux,entorno-linux-vm", "LIN-11.1.1", false},
		{"aula,entorno-linux", "LIN-1.1.1", false},
	}
	for _, c := range casos {
		s, err := New(Options{Flags: flags.Parse(c.flags)})
		if err != nil {
			t.Fatal(err)
		}
		otro, u, ok := s.entornoSustituto("linux", c.reto)
		if ok != c.vm {
			t.Errorf("%s con %q: sustituto=%v, quería %v", c.reto, c.flags, ok, c.vm)
		}
		if ok && (otro != "linux-vm" || !strings.Contains(u, "/static/entornos/linux-vm/entorno.html")) {
			t.Errorf("%s: sustituto %q %q", c.reto, otro, u)
		}
	}
}
