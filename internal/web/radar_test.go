package web

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"testing"
)

func rutasDePrueba(hechos ...int) []rutaInicio {
	var out []rutaInicio
	for i, r := range Rutas {
		x := rutaInicio{Route: r, TotalNiveles: 10, NivelesHechos: hechos[i], EstadoTexto: "Sin empezar"}
		if hechos[i] == 10 {
			x.EstadoTexto = "Completada"
		}
		out = append(out, x)
	}
	return out
}

func TestCalcularRadar(t *testing.T) {
	v := calcularRadar(rutasDePrueba(10, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0), "web")
	if v.NivelesHechos != 15 || v.TotalNiveles != 120 || v.Porcentaje != 12 || v.RutasCompletas != 1 {
		t.Errorf("totales: %+v", v)
	}
	// Completa: en la punta de su eje, que es el de arriba. A medias: a mitad de camino.
	if e := v.Ejes[0]; e.X != "210.0" || e.Y != "80.0" || e.X != e.BordeX || e.Y != e.BordeY || e.Porcentaje != 100 {
		t.Errorf("programación: %+v", e)
	}
	if e := v.Ejes[1]; e.X != "238.5" || e.Y != "144.6" || !e.Elegido || e.Corto != "Web" || e.Ancla != "start" {
		t.Errorf("web: %+v", e)
	}
	if e := v.Ejes[2]; e.Porcentaje != 0 || e.X == "210.0" {
		t.Errorf("con 0 %% el punto se separa del centro: %+v", e)
	}
	if len(strings.Fields(v.Forma)) != len(Rutas) || len(v.Anillos) != 4 {
		t.Errorf("forma %q, anillos %d", v.Forma, len(v.Anillos))
	}
	if v := calcularRadar(rutasDePrueba(10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10), "git"); v.RutasCompletas != 12 || v.Porcentaje != 100 {
		t.Errorf("todo completo: %+v", v)
	}
}

func TestRadarEnElInicio(t *testing.T) {
	apagado := navegadorConFlags(t, "aula,entorno-programacion,entorno-git")
	apagado.entrarComoAna()
	apagado.debe("/inicio", []string{"Avance de la ruta"}, []string{"radar"})

	n := navegadorConFlags(t, "aula,entorno-programacion,entorno-git,radar")
	n.entrarComoAna()
	n.escoger("py")
	n.debe("/inicio", []string{"Tu radar crece con cada nivel", "Empezar Programación · Nivel 1", `id="eje-1" autocomplete="off" checked`, "0 / 12"}, []string{"Completaste las"})
	for i := 1; i <= 12; i++ {
		reto := fmt.Sprintf("LOG-1.%d.%d", (i-1)/3+1, (i-1)%3+1)
		if res, _ := n.post("/aula/programacion/"+reto+"/completado", url.Values{"codigo": {"print(1)"}}); res.StatusCode != http.StatusOK {
			t.Fatalf("completar %s: %d", reto, res.StatusCode)
		}
	}
	n.debe("/inicio", []string{"1 de 19 niveles · 5 %", "Continuar Programación · Nivel 2", "Empezar Git · Nivel 1", "Ver Docker"}, []string{"Tu radar crece con cada nivel"})
	// Con otro lenguaje, el eje de Programación mide los niveles de ese lenguaje.
	n.escoger("cob")
	n.debe("/inicio", []string{"0 de 8 niveles · 0 %"}, []string{"de 19 niveles · 5 %"})
}
