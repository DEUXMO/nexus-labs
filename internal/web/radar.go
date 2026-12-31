package web

import (
	"fmt"
	"math"
	"strings"
)

// El radar de progreso (interruptor «radar»): un eje por ruta y la distancia al centro es el por ciento de
// niveles completados. El servidor calcula los puntos y la gráfica viaja dentro de la página, sin librerías.
const (
	radarCentroX, radarCentroY = 210.0, 194.0
	radarRadio                 = 114.0
	radarMinimo                = 5.0 // con 0 %, el punto se separa un poco del centro para que se vea
)

type vistaRadar struct {
	Ejes           []ejeRadar
	Forma          string // puntos del polígono del alumno
	Anillos        []anilloRadar
	NivelesHechos  int
	TotalNiveles   int
	Porcentaje     int
	RutasCompletas int
}

type ejeRadar struct {
	rutaInicio
	Corto          string // nombre que cabe en la gráfica
	Porcentaje     int
	X, Y           string // punto del alumno
	BordeX, BordeY string // final del eje
	TextoX, TextoY string
	PorcientoY     string
	Ancla          string // alineación del texto
	Elegido        bool   // la ruta donde sigue: es la que viene abierta
	SiguienteNivel int    // 0 si ya terminó
	SiguienteURL   string
}

type anilloRadar struct {
	Puntos         string
	Porcentaje     int
	TextoX, TextoY string
}

// nombresCortos de las rutas que no caben enteras alrededor de la gráfica.
var nombresCortos = map[string]string{"web": "Web", "seo": "SEO/GEO", "datos": "Datos", "seguridad": "Seguridad"}

func coma(v float64) string { return fmt.Sprintf("%.1f", v) }

// puntoRadar es el punto del eje i de n a distancia r del centro. El primero queda arriba.
func puntoRadar(i, n int, r float64) (x, y float64) {
	a := -math.Pi/2 + 2*math.Pi*float64(i)/float64(n)
	return radarCentroX + r*math.Cos(a), radarCentroY + r*math.Sin(a)
}

func poligono(n int, radio func(i int) float64) string {
	p := make([]string, n)
	for i := range p {
		x, y := puntoRadar(i, n, radio(i))
		p[i] = coma(x) + "," + coma(y)
	}
	return strings.Join(p, " ")
}

// calcularRadar arma la gráfica a partir de las tarjetas de ruta del inicio. sigue es la ruta donde va el alumno.
func calcularRadar(rutas []rutaInicio, sigue string) *vistaRadar {
	n := len(rutas)
	v := &vistaRadar{}
	radio := func(i int) float64 {
		if rutas[i].TotalNiveles == 0 || rutas[i].NivelesHechos == 0 {
			return radarMinimo
		}
		return radarRadio * float64(rutas[i].NivelesHechos) / float64(rutas[i].TotalNiveles)
	}
	for i, r := range rutas {
		e := ejeRadar{rutaInicio: r, Corto: nombresCortos[r.Slug], Elegido: r.Slug == sigue, Ancla: "middle", SiguienteNivel: r.siguienteNivel, SiguienteURL: r.siguienteURL}
		if e.Corto == "" {
			e.Corto = r.Name
		}
		if r.TotalNiveles > 0 {
			e.Porcentaje = r.NivelesHechos * 100 / r.TotalNiveles
		}
		x, y := puntoRadar(i, n, radio(i))
		e.X, e.Y = coma(x), coma(y)
		x, y = puntoRadar(i, n, radarRadio)
		e.BordeX, e.BordeY = coma(x), coma(y)
		x, y = puntoRadar(i, n, radarRadio+28)
		switch {
		case x > radarCentroX+30:
			e.Ancla = "start"
		case x < radarCentroX-30:
			e.Ancla = "end"
		}
		if y < radarCentroY-radarRadio {
			y -= 10
		} else if y > radarCentroY+radarRadio*0.8 {
			y += 10
		}
		e.TextoX, e.TextoY, e.PorcientoY = coma(x), coma(y), coma(y+15)
		v.Ejes = append(v.Ejes, e)
		v.NivelesHechos += r.NivelesHechos
		v.TotalNiveles += r.TotalNiveles
		if r.EstadoTexto == "Completada" {
			v.RutasCompletas++
		}
	}
	if v.TotalNiveles > 0 {
		v.Porcentaje = v.NivelesHechos * 100 / v.TotalNiveles
	}
	v.Forma = poligono(n, radio)
	for _, p := range []int{25, 50, 75, 100} {
		r := radarRadio * float64(p) / 100
		v.Anillos = append(v.Anillos, anilloRadar{Puntos: poligono(n, func(int) float64 { return r }), Porcentaje: p, TextoX: coma(radarCentroX + 15), TextoY: coma(radarCentroY - r + 3)})
	}
	return v
}
