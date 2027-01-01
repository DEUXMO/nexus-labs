package main

import (
	"fmt"
	"os"
	"sort"
	"strings"
)

const ayudaIaC = `nexus-iac: deja la máquina como dice infra.yml.

  nexus-iac plan            qué haría, sin tocar nada
  sudo nexus-iac apply      lo hace y lo apunta en estado.json
  nexus-iac importar        apunta en estado.json lo que ya está corriendo, sin tocarlo
  sudo nexus-iac destruir   para todo lo que creó
`

type infra struct {
	Servicio string `yaml:"servicio" json:"servicio"`
	Version  string `yaml:"version" json:"version"`
	Replicas int    `yaml:"replicas_min" json:"replicas_min"`
	Puerto   int    `yaml:"puerto_proxy" json:"puerto_proxy"`
	Memoria  int    `yaml:"limite_memoria_mb" json:"limite_memoria_mb"`
}

// estado.json: lo que nexus-iac cree que hay, porque lo hizo.
type estadoIaC struct {
	Serie    int         `json:"serie"`
	Servicio string      `json:"servicio"`
	Puerto   int         `json:"puerto_proxy"`
	Replicas []instancia `json:"replicas"`
}

type accion struct {
	Que     string `json:"que"` // crear, cambiar, quitar, reemplazar, choque
	Recurso string `json:"recurso"`
	Detalle string `json:"detalle"`
	i       instancia
}
type plan struct {
	Acciones []accion `json:"acciones"`
	Deriva   []string `json:"deriva"`
}

func ordenIaC(args []string) int {
	if len(args) != 1 {
		fmt.Print(ayudaIaC)
		return 2
	}
	switch args[0] {
	case "plan":
		d, p, c := planear()
		if c != 0 {
			return c
		}
		p.imprimir(d)
		return 0
	case "apply":
		return aplicar()
	case "importar":
		return importar()
	case "destruir":
		if os.Getuid() != 0 {
			return faltaSudo("nexus-iac destruir")
		}
		pararProxy()
		var quedan []instancia
		for _, i := range todas() {
			if i.Color == "azul" {
				i.parar()
			} else {
				quedan = append(quedan, i)
			}
		}
		apuntar(quedan)
		e := leerEstado()
		escribirJSON("estado.json", estadoIaC{Serie: e.Serie + 1, Servicio: e.Servicio})
		fmt.Println("✓ Todo lo que creó nexus-iac está parado")
		return 0
	}
	fmt.Print(ayudaIaC)
	return 2
}

func leerInfra() (*infra, error) {
	d := &infra{Memoria: 24}
	if err := leerYAML("infra.yml", d); err != nil {
		return nil, err
	}
	switch {
	case d.Servicio != "tienda-api":
		return nil, fmt.Errorf("infra.yml: «servicio» tiene que ser tienda-api, el único que hay aquí")
	case !reVersionTienda.MatchString(d.Version):
		return nil, fmt.Errorf("infra.yml: «version» va así: v1.4")
	case d.Replicas < 1 || d.Replicas > 4:
		return nil, fmt.Errorf("infra.yml: «replicas_min» va de 1 a 4. Más no caben en esta máquina")
	case d.Puerto < 1024 || d.Puerto > 65535:
		return nil, fmt.Errorf("infra.yml: «puerto_proxy» va de 1024 a 65535, por ejemplo 8080")
	case d.Memoria < 16 || d.Memoria > 64:
		return nil, fmt.Errorf("infra.yml: «limite_memoria_mb» va de 16 a 64")
	}
	return d, nil
}
func leerEstado() estadoIaC {
	var e estadoIaC
	leerJSON("estado.json", &e)
	return e
}

// Compara tres cosas: lo declarado (infra.yml), lo apuntado (estado.json) y lo que corre de verdad.
func hacerPlan(d *infra) *plan {
	p := &plan{Acciones: []accion{}, Deriva: []string{}}
	e := leerEstado()
	apuntadas, reales := map[string]instancia{}, map[string]instancia{}
	for _, i := range e.Replicas {
		apuntadas[i.Nombre] = i
	}
	for _, i := range vivas("azul") {
		reales[i.Nombre] = i
	}
	var nombres []string
	for n := range apuntadas {
		nombres = append(nombres, n)
	}
	sort.Strings(nombres)
	for _, n := range nombres {
		if r, hay := reales[n]; !hay {
			p.Deriva = append(p.Deriva, n+" está en estado.json y ya no corre")
		} else if r.Version != apuntadas[n].Version {
			p.Deriva = append(p.Deriva, fmt.Sprintf("%s corre %s y estado.json dice %s", n, r.Version, apuntadas[n].Version))
		}
	}
	nombres = nil
	for n := range reales {
		nombres = append(nombres, n)
		if _, hay := apuntadas[n]; !hay {
			p.Deriva = append(p.Deriva, n+" corre y no está en estado.json: alguien la creó a mano")
		}
	}
	sort.Strings(nombres)

	for k := 1; k <= d.Replicas; k++ {
		i := instancia{fmt.Sprintf("tienda-api-%d", k), "azul", puertoAzul(k), d.Version, d.Memoria, 0}
		r, corre := reales[i.Nombre]
		_, apuntada := apuntadas[i.Nombre]
		switch {
		case !corre:
			p.Acciones = append(p.Acciones, accion{"crear", i.Nombre, fmt.Sprintf("%s en :%d", i.Version, i.Puerto), i})
		case !apuntada:
			p.Acciones = append(p.Acciones, accion{"choque", i.Nombre, "ya existe, pero no está en estado.json. Apúntala con: nexus-iac importar", r})
		case r.Version != i.Version:
			p.Acciones = append(p.Acciones, accion{"cambiar", i.Nombre, r.Version + " → " + i.Version, i})
		case r.Memoria != i.Memoria:
			p.Acciones = append(p.Acciones, accion{"cambiar", i.Nombre, fmt.Sprintf("memoria %d → %d MB", r.Memoria, i.Memoria), i})
		}
	}
	for _, n := range nombres {
		if r := reales[n]; numero(r) > d.Replicas {
			p.Acciones = append(p.Acciones, accion{"quitar", n, fmt.Sprintf("infra.yml pide %s", plural(d.Replicas, "copia", "copias")), r})
		}
	}
	x, vivo := proxyVivo()
	recurso := fmt.Sprintf("proxy-%d", d.Puerto)
	if !vivo {
		p.Acciones = append(p.Acciones, accion{"crear", recurso, fmt.Sprintf("entrada en :%d", d.Puerto), instancia{}})
	} else if x.Puerto != d.Puerto {
		p.Acciones = append(p.Acciones, accion{"reemplazar", recurso, fmt.Sprintf(":%d → :%d. Quien use el puerto viejo se queda fuera", x.Puerto, d.Puerto), instancia{}})
	}
	return p
}

func planear() (*infra, *plan, int) {
	d, err := leerInfra()
	if err != nil {
		return nil, nil, mal(1, "%v", err)
	}
	return d, hacerPlan(d), 0
}

func (p *plan) cuantas(que string) int {
	n := 0
	for _, a := range p.Acciones {
		if a.Que == que {
			n++
		}
	}
	return n
}
func (p *plan) imprimir(d *infra) {
	if len(p.Deriva) > 0 {
		fmt.Printf("! Deriva: %s entre estado.json y lo que corre\n", plural(len(p.Deriva), "diferencia", "diferencias"))
		for _, x := range p.Deriva {
			fmt.Println("    " + x)
		}
	}
	if len(p.Acciones) == 0 {
		fmt.Println("✓ Sin cambios: lo que corre coincide con infra.yml")
		return
	}
	signo := map[string]string{"crear": "+ crear", "cambiar": "~ cambiar", "quitar": "- quitar", "reemplazar": "± reemplazar", "choque": "✕ choque"}
	for _, a := range p.Acciones {
		fmt.Printf("  %-13s %-13s %s\n", signo[a.Que], a.Recurso, a.Detalle)
	}
	fmt.Printf("Plan: %d por crear, %d por cambiar, %d por quitar, %d por reemplazar\n", p.cuantas("crear"), p.cuantas("cambiar"), p.cuantas("quitar"), p.cuantas("reemplazar"))
}

func aplicar() int {
	d, p, c := planear()
	if c != 0 {
		return c
	}
	p.imprimir(d)
	if p.cuantas("choque") > 0 {
		return mal(1, "No se aplicó nada: hay cosas corriendo que estado.json no conoce.")
	}
	if len(p.Acciones) == 0 {
		return 0
	}
	// Sin permisos, mejor no hacer nada que hacerlo a medias.
	if os.Getuid() != 0 {
		return faltaSudo("nexus-iac apply")
	}
	l := vivas("")
	for _, a := range p.Acciones {
		var err error
		switch a.Que {
		case "crear":
			if strings.HasPrefix(a.Recurso, "proxy-") {
				err = arrancarProxy(d.Puerto)
				break
			}
			if err = a.i.arrancar(); err == nil {
				l = append(l, a.i)
			}
		case "cambiar":
			for k := range l {
				if l[k].Nombre == a.Recurso {
					l[k].parar()
					if err = a.i.arrancar(); err == nil {
						l[k] = a.i
					}
				}
			}
		case "quitar":
			for k := range l {
				if l[k].Nombre == a.Recurso {
					l[k].parar()
					l = append(l[:k], l[k+1:]...)
					break
				}
			}
		case "reemplazar":
			pararProxy()
			err = arrancarProxy(d.Puerto)
		}
		if err == nil && a.i.Puerto != 0 && a.Que != "quitar" {
			apuntar(l)
			if !esperarVivo(a.i.Puerto) {
				err = fmt.Errorf("arrancó, pero no contesta en :%d", a.i.Puerto)
			}
		}
		if err != nil {
			apuntar(l)
			anotarEstado(d, l)
			return mal(1, "%s %s: %v", a.Que, a.Recurso, err)
		}
		fmt.Printf("✓ %s %s\n", a.Que, a.Recurso)
	}
	apuntar(l)
	anotarEstado(d, l)
	fmt.Println("✓ Aplicado. Queda apuntado en estado.json")
	return 0
}

func anotarEstado(d *infra, l []instancia) {
	e := estadoIaC{Serie: leerEstado().Serie + 1, Servicio: d.Servicio, Puerto: d.Puerto, Replicas: []instancia{}}
	for _, i := range l {
		if i.Color == "azul" {
			e.Replicas = append(e.Replicas, i)
		}
	}
	escribirJSON("estado.json", e)
}

func importar() int {
	d, err := leerInfra()
	if err != nil {
		return mal(1, "%v", err)
	}
	l := vivas("azul")
	if len(l) == 0 {
		return mal(1, "No hay nada corriendo que apuntar.")
	}
	if x, vivo := proxyVivo(); vivo {
		d.Puerto = x.Puerto
	}
	anotarEstado(d, l)
	fmt.Printf("✓ estado.json apunta ahora %s que ya corrían. No se tocó ninguna.\n", plural(len(l), "copia", "copias"))
	return 0
}
