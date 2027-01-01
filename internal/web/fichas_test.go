package web

import (
	"strings"
	"testing"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
)

// Rutas y guiasRapidas son las de verdad, leídas de sus fichas: las usan las pruebas que recorren todas.
var Rutas, guiasRapidas = func() ([]Route, map[string]contenido.Guia) {
	cursos, err := contenido.Cargar()
	if err != nil {
		panic(err)
	}
	return rutasDe(cursos), contenido.GuiasPorID(cursos)
}()

// Una ruta nueva sale en su sitio solo con su ficha: no hay que apuntarla en la parte web.
func TestRutaNuevaSaleDeSuFicha(t *testing.T) {
	srv, _ := nuevoServidorConAdmin(t)
	antes := len(srv.lista)
	srv.cursos["hojas"] = &contenido.Curso{Slug: "hojas", Nombre: "Hojas", Ficha: contenido.Ficha{Resumen: "Suma columnas.", Orden: 65, Interruptor: "entorno-hojas"}}
	srv.lista = rutasDe(srv.cursos)
	if len(srv.lista) != antes+1 || srv.lista[5].Slug != "linux" || srv.lista[7].Slug != "docker" {
		t.Fatalf("la ruta nueva no quedó entre Linux y Docker: %+v", srv.lista)
	}
	if r := srv.rutas()[6]; r != (Route{Slug: "hojas", Name: "Hojas", Corto: "Hojas", Summary: "Suma columnas.", Flag: "entorno-hojas", Status: "pronto", StatusLabel: "Próximamente"}) {
		t.Errorf("la ruta nueva no dice lo de su ficha: %+v", r)
	}
	_, body := get(t, srv.Handler(), "/")
	if !strings.Contains(body, `data-ruta="hojas"`) || !strings.Contains(body, "Suma columnas.") {
		t.Error("la portada no enseña la ruta nueva")
	}
}
