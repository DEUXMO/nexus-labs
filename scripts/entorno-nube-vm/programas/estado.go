package main

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

// Todo lo que dibuja la página, de una vez. Corre por el canal oculto, dentro de la carpeta del alumno.
func ordenEstado([]string) int {
	os.Chdir(casa)
	type servicio struct {
		instancia
		Viva    bool `json:"viva"`
		Healthz int  `json:"healthz"`
		Readyz  int  `json:"readyz"`
	}
	s := struct {
		Flujo       *flujo         `json:"flujo"`
		FlujoError  string         `json:"flujo_error,omitempty"`
		Ejecuciones []*ejecucion   `json:"ejecuciones"`
		Cache       []guardado     `json:"cache"`
		Secretos    []string       `json:"secretos"`
		Infra       *infra         `json:"infra"`
		InfraError  string         `json:"infra_error,omitempty"`
		Estado      *estadoIaC     `json:"estado"`
		Plan        *plan          `json:"plan"`
		Servicios   []servicio     `json:"servicios"`
		Inventario  bool           `json:"inventario"`
		Proxy       *estadoProxy   `json:"proxy"`
		Pesos       pesos          `json:"pesos"`
		Repartos    []cambioPesos  `json:"repartos"`
		SLO         medida         `json:"slo"`
		PorVersion  map[string]int `json:"por_version"`
		Archivos    []string       `json:"archivos"`
	}{Ejecuciones: []*ejecucion{}, Cache: cachesGuardadas(), Secretos: nombresSecretos(), Pesos: leerPesos(), Repartos: historiaPesos(), PorVersion: map[string]int{}, Servicios: []servicio{}}

	if f, err := leerFlujo(".nexus-ci.yml"); err == nil {
		s.Flujo = f
	} else {
		s.FlujoError = err.Error()
	}
	for n := ultima(); n > 0 && len(s.Ejecuciones) < 5; n-- {
		if e, err := leerEjecucion(n); err == nil {
			s.Ejecuciones = append(s.Ejecuciones, e)
		}
	}
	if existe("infra.yml") {
		if d, err := leerInfra(); err == nil {
			s.Infra, s.Plan = d, hacerPlan(d)
		} else {
			s.InfraError = err.Error()
		}
	}
	if existe("estado.json") {
		e := leerEstado()
		s.Estado = &e
	}
	var w sync.WaitGroup
	for _, i := range todas() {
		s.Servicios = append(s.Servicios, servicio{instancia: i, Viva: i.viva()})
	}
	for k := range s.Servicios {
		x := &s.Servicios[k]
		if x.Viva {
			w.Add(2)
			go func() { defer w.Done(); x.Healthz = sondear(x.Puerto, "/healthz", 1500*time.Millisecond) }()
			go func() { defer w.Done(); x.Readyz = sondear(x.Puerto, "/readyz", 1500*time.Millisecond) }()
		}
	}
	w.Wait()
	s.Inventario = ocupado(puertoInventario)
	if e, vivo := proxyVivo(); vivo {
		s.Proxy = &e
	}
	l, _ := leerPeticiones(registros+"/proxy.log", "")
	s.SLO = medir(l, 99.9)
	for _, p := range l {
		s.PorVersion[p.Version]++
	}
	s.Archivos = editables()
	b, _ := json.Marshal(s)
	fmt.Println(string(b))
	return 0
}

// Los archivos de texto del proyecto, para la pestaña Archivos.
func editables() []string {
	r := []string{}
	filepath.WalkDir(casa, func(ruta string, e fs.DirEntry, err error) error {
		rel, _ := filepath.Rel(casa, ruta)
		if err != nil || rel == "." {
			return nil
		}
		if e.IsDir() {
			if strings.HasPrefix(e.Name(), ".") || e.Name() == "dist" {
				return fs.SkipDir
			}
			return nil
		}
		i, err := e.Info()
		if err != nil || !e.Type().IsRegular() || i.Size() > 20000 || len(r) >= 40 || e.Name() == ".ash_history" {
			return nil
		}
		r = append(r, rel)
		return nil
	})
	sort.Strings(r)
	return r
}
