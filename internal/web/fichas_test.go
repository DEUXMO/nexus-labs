package web

import (
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// Mientras la parte web tenga sus propias listas, las fichas de las rutas dicen exactamente lo mismo.
func TestFichasIgualQueLasListas(t *testing.T) {
	cursos, err := contenido.Cargar()
	if err != nil {
		t.Fatal(err)
	}
	enOrden := contenido.EnOrden(cursos)
	if len(enOrden) != len(Rutas) {
		t.Fatalf("hay %d fichas y %d rutas", len(enOrden), len(Rutas))
	}
	reales := 0
	for i, r := range Rutas {
		c := enOrden[i]
		if c.Slug != r.Slug || c.Nombre != r.Name || c.Ficha.Resumen != r.Summary || c.Ficha.Interruptor != r.Flag || (r.IDPrefix != "" && c.Ficha.Prefijos[0] != r.IDPrefix) {
			t.Errorf("la ficha de %s no coincide con la lista: %+v / %+v", r.Slug, c.Ficha, r)
		}
		m := c.Ficha.MotorReal
		if m == nil {
			continue
		}
		reales++
		if p := entornoPrototipo[m.Sustituye]; p.Otro != m.Entorno || p.SoloAdmin != m.SoloAdmin || len(p.Prefijos) != len(m.Retos) || p.Prefijos[0] != m.Retos[0] {
			t.Errorf("el motor real de %s no coincide: %+v / %+v", r.Slug, m, p)
		}
	}
	if reales != len(entornoPrototipo) {
		t.Errorf("hay %d motores reales en las fichas y %d en la lista", reales, len(entornoPrototipo))
	}
}
