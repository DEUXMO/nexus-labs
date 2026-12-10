package flags

import "testing"

func TestParse(t *testing.T) {
	s := Parse(" Aula , desconocido,,radar")
	if !s.On("aula") || !s.On("radar") {
		t.Fatalf("faltan interruptores: %v", s)
	}
	if s.On("desconocido") {
		t.Fatal("un nombre desconocido no debe encenderse")
	}
	if Parse("").On("aula") {
		t.Fatal("sin FLAGS todo debe estar apagado")
	}
}
