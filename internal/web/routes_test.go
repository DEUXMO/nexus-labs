package web

import (
	"fmt"
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// El número de niveles de cada ruta sale de su curso: añadir uno no obliga a tocar routes.go.
func TestNivelesSeCuentanSolos(t *testing.T) {
	srv, _ := nuevoServidorConAdmin(t)
	antes := map[string]int{}
	for _, r := range srv.rutas() {
		c := srv.cursos[r.Slug]
		if c == nil || len(c.Niveles) == 0 || r.Niveles != len(c.Niveles) {
			t.Fatalf("%s: la ruta dice %d niveles y su curso no coincide", r.Slug, r.Niveles)
		}
		antes[r.Slug] = r.Niveles
		// Un nivel más en el curso, sin tocar nada más.
		ultimo := c.Niveles[len(c.Niveles)-1]
		c.Niveles = append(c.Niveles, &contenido.Nivel{ID: "NUEVO", Nombre: "Nuevo", Retos: ultimo.Retos, Numero: len(c.Niveles) + 1})
	}
	if len(antes) != 12 {
		t.Fatalf("se esperaban 12 rutas, hay %d", len(antes))
	}
	for _, r := range srv.rutas() {
		if r.Niveles != antes[r.Slug]+1 {
			t.Errorf("%s: tras añadir un nivel dice %d, esperaba %d", r.Slug, r.Niveles, antes[r.Slug]+1)
		}
		if _, body := get(t, srv.Handler(), "/rutas/"+r.Slug); !strings.Contains(body, fmt.Sprintf("%d niveles", r.Niveles)) {
			t.Errorf("la página de %s no dice «%d niveles»", r.Slug, r.Niveles)
		}
	}
	if _, body := get(t, srv.Handler(), "/"); !strings.Contains(body, fmt.Sprintf(">%d niveles</p>", antes["programacion"]+1)) {
		t.Error("la portada no cuenta el nivel nuevo")
	}
}
