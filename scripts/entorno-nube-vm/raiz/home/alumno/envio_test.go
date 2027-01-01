package tienda

import "testing"

func TestEnvioNormal(t *testing.T) {
	costo, _ := CostoEnvio(50000, false)
	if costo != 12000 {
		t.Errorf("esperado 12000, obtenido %d", costo)
	}
}

func TestEnvioGratisPorTotal(t *testing.T) {
	costo, _ := CostoEnvio(100000, false)
	if costo != 0 {
		t.Errorf("esperado 0, obtenido %d", costo)
	}
}

func TestEnvioGratisSocio(t *testing.T) {
	costo, _ := CostoEnvio(30000, true)
	if costo != 0 {
		t.Errorf("esperado 0, obtenido %d", costo)
	}
}

func TestTotalNegativo(t *testing.T) {
	if _, err := CostoEnvio(-1, false); err == nil {
		t.Error("un total negativo debe dar error")
	}
}
