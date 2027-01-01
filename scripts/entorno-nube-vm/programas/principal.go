// Los programas de la máquina de Nube (Etapa 39), en un solo archivo: el nombre con el que se llama decide cuál corre.
//
//	go              Go interpretado con yaegi: el compilador oficial no cabe en esta máquina
//	nexus-ci        el ejecutor del pipeline
//	nexus-iac       infraestructura declarada en infra.yml
//	nexus-servicio  las copias de la tienda que están corriendo
//	nexus-proxy     la puerta de entrada: reparte el tráfico entre azul y verde
//	nexus-slo       cuenta errores y tiempos del registro
package main

import (
	"fmt"
	"os"
	"path/filepath"
)

func main() {
	programas := map[string]func([]string) int{
		"go": ordenGo, "nexus-ci": ordenCI, "nexus-iac": ordenIaC, "nexus-servicio": ordenServicio, "nexus-proxy": ordenProxy,
		"nexus-slo": ordenSLO, "nexus-trafico": ordenTrafico, "nexus-publicar": ordenPublicar, "nexus-estado": ordenEstado, "nexus-guardar": ordenGuardar,
	}
	nombre := filepath.Base(os.Args[0])
	args := os.Args[1:]
	if programas[nombre] == nil && len(args) > 0 {
		nombre, args = args[0], args[1:]
	}
	orden := programas[nombre]
	if orden == nil {
		fmt.Fprintln(os.Stderr, "No conozco el programa «"+nombre+"».")
		os.Exit(127)
	}
	os.Exit(orden(args))
}
