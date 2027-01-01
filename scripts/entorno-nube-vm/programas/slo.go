package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"
)

const ayudaSLO = `nexus-slo: cuánto falla y cuánto tarda el servicio, según el registro del proxy.

  nexus-slo status [--objetivo 99.9] [--version v1.5] [--registro ARCHIVO]
`

type medida struct {
	Peticiones     int     `json:"peticiones"`
	Errores        int     `json:"errores"`
	Disponibilidad float64 `json:"disponibilidad"`
	P95            int64   `json:"p95_ms"`
	Permitidos     int     `json:"permitidos"` // errores que aguanta el objetivo con esas peticiones
	Objetivo       float64 `json:"objetivo"`
}

func medir(l []peticion, objetivo float64) medida {
	m := medida{Peticiones: len(l), Objetivo: objetivo, Disponibilidad: 100}
	if len(l) == 0 {
		return m
	}
	var ms []int64
	for _, p := range l {
		if p.Estado >= 500 {
			m.Errores++
		}
		ms = append(ms, p.Ms)
	}
	sort.Slice(ms, func(i, j int) bool { return ms[i] < ms[j] })
	m.P95 = ms[(len(ms)*95+99)/100-1]
	m.Disponibilidad = 100 * float64(len(l)-m.Errores) / float64(len(l))
	m.Permitidos = int(float64(len(l))*(100-objetivo)/100 + 1e-6)
	return m
}

func leerPeticiones(archivo, version string) ([]peticion, error) {
	f, err := os.Open(archivo)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	var l []peticion
	s := bufio.NewScanner(f)
	for s.Scan() {
		var p peticion
		if json.Unmarshal(s.Bytes(), &p) == nil && p.Estado > 0 && (version == "" || p.Version == version) {
			l = append(l, p)
		}
	}
	return l, nil
}

func ordenSLO(args []string) int {
	if len(args) == 0 || args[0] != "status" {
		fmt.Print(ayudaSLO)
		return 2
	}
	op, _ := opciones(args[1:], "objetivo", "version", "registro")
	objetivo, archivo := 99.9, registros+"/proxy.log"
	if o := op["objetivo"]; o != "" {
		n, err := strconv.ParseFloat(strings.Replace(o, ",", ".", 1), 64)
		if err != nil || n <= 0 || n >= 100 {
			return mal(2, "El objetivo es un porcentaje, como 99.9")
		}
		objetivo = n
	}
	if op["registro"] != "" {
		archivo = op["registro"]
	}
	l, err := leerPeticiones(archivo, op["version"])
	if err != nil || len(l) == 0 {
		return mal(1, "No hay peticiones que medir en %s. Manda algunas con: nexus-trafico 100", archivo)
	}
	m := medir(l, objetivo)
	fmt.Printf("peticiones      %d\nerrores 5xx     %d (%s %%)\ndisponibilidad  %s %%\np95             %d ms\npresupuesto     %s %% permite %s aquí\n",
		m.Peticiones, m.Errores, dec(100-m.Disponibilidad, 2), dec(m.Disponibilidad, 2), m.P95, dec(objetivo, 1), plural(m.Permitidos, "error", "errores"))
	if m.Errores > m.Permitidos {
		return mal(1, "Presupuesto agotado: %d de %d", m.Errores, m.Permitidos)
	}
	fmt.Printf("✓ Dentro del objetivo: quedan %s por gastar\n", plural(m.Permitidos-m.Errores, "error", "errores"))
	return 0
}

// ---------- Tráfico de práctica ----------

// Diez visitas distintas, siempre las mismas y en el mismo orden.
var visitas = []string{"/catalogo", "/envio?total=50000", "/envio?total=150000", "/envio?total=30000&socio=si", "/catalogo", "/envio?total=99000", "/catalogo", "/envio?total=120000&socio=si", "/envio?total=100000", "/envio?total=8000"}

func ordenTrafico(args []string) int {
	op, resto := opciones(args, "url")
	n := 100
	if len(resto) > 0 {
		n, _ = strconv.Atoi(resto[0])
	}
	if n < 1 || n > 1000 {
		return mal(2, "Uso: nexus-trafico N (de 1 a 1000 peticiones)")
	}
	url := op["url"]
	if url == "" {
		e, vivo := proxyVivo()
		if !vivo {
			return mal(1, "El proxy no está corriendo.")
		}
		url = fmt.Sprintf("http://127.0.0.1:%d", e.Puerto)
	}
	cl := &http.Client{Transport: &http.Transport{MaxIdleConnsPerHost: 4}, Timeout: 8 * time.Second}
	type fila struct{ total, mal int }
	por := map[string]*fila{}
	errores := 0
	// De una en una: así el reparto sale siempre igual y cada lado recibe visitas de todas las clases.
	for i := 0; i < n; i++ {
		estado := 599
		quien := "sin respuesta"
		// Cada 10 peticiones cambia el orden: si no, verde vería siempre la misma visita.
		if r, err := cl.Get(url + visitas[(i+i/10)%len(visitas)]); err == nil {
			io.Copy(io.Discard, r.Body)
			r.Body.Close()
			estado = r.StatusCode
			if quien = r.Header.Get("X-Destino"); quien == "" {
				quien = "directo"
			}
		}
		if por[quien] == nil {
			por[quien] = &fila{}
		}
		por[quien].total++
		if estado >= 500 {
			errores++
			por[quien].mal++
		}
	}
	fmt.Printf("%s · %s\n", plural(n, "petición", "peticiones"), plural(errores, "error 5xx", "errores 5xx"))
	var nombres []string
	for q := range por {
		nombres = append(nombres, q)
	}
	sort.Strings(nombres)
	for _, q := range nombres {
		fmt.Printf("  %-14s %4d  con error: %d\n", q, por[q].total, por[q].mal)
	}
	return 0
}
