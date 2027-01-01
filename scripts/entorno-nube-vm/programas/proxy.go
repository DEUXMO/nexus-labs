package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

const ayudaProxy = `nexus-proxy: la puerta de entrada. Recibe todo en un puerto y lo reparte entre azul y verde.

  nexus-proxy status
  sudo nexus-proxy weight --azul=90 --verde=10    de cada 100 peticiones, 90 a azul y 10 a verde
  sudo nexus-proxy volver                         todo a azul, ya
  sudo nexus-proxy reload                         vuelve a leer ` + ajusteP + `
  nexus-proxy historia                            los repartos que ha habido
`

type pesos struct {
	Azul  int `json:"azul"`
	Verde int `json:"verde"`
}

// Lo que el proxy deja escrito para quien quiera mirarlo.
type estadoProxy struct {
	Pid    int `json:"pid"`
	Puerto int `json:"puerto"`
}

// Un cambio de reparto: cuándo fue y cuántas peticiones llevaba el registro.
type cambioPesos struct {
	Hora       string `json:"hora"`
	Azul       int    `json:"azul"`
	Verde      int    `json:"verde"`
	Peticiones int    `json:"peticiones"`
}

func leerPesos() pesos {
	p := pesos{100, 0}
	leerJSON(ajusteP, &p)
	return p
}
func proxyVivo() (estadoProxy, bool) {
	var e estadoProxy
	if leerJSON(corre+"/proxy.json", &e) != nil {
		return e, false
	}
	b, err := os.ReadFile(fmt.Sprintf("/proc/%d/cmdline", e.Pid))
	return e, err == nil && strings.Contains(string(b), "nexus-proxy")
}

func ordenProxy(args []string) int {
	if len(args) == 0 {
		fmt.Print(ayudaProxy)
		return 2
	}
	op, _ := opciones(args[1:], "azul", "verde", "puerto")
	switch args[0] {
	case "status":
		return verProxy()
	case "historia":
		for _, c := range historiaPesos() {
			fmt.Printf("%s  azul %3d %%  verde %3d %%  (tras %s)\n", c.Hora[11:19], c.Azul, c.Verde, plural(c.Peticiones, "petición", "peticiones"))
		}
		return 0
	case "weight":
		a, err1 := strconv.Atoi(op["azul"])
		v, err2 := strconv.Atoi(op["verde"])
		if err1 != nil || err2 != nil || a < 0 || v < 0 || a+v != 100 {
			return mal(2, "Los dos pesos tienen que sumar 100: sudo nexus-proxy weight --azul=90 --verde=10")
		}
		return repartir(pesos{a, v}, "nexus-proxy "+strings.Join(args, " "))
	case "volver":
		return repartir(pesos{100, 0}, "nexus-proxy volver")
	case "reload":
		return recargar("nexus-proxy reload", "✓ proxy recargado")
	case "servir":
		p, _ := strconv.Atoi(op["puerto"])
		return servirProxy(p)
	}
	fmt.Print(ayudaProxy)
	return 2
}

func repartir(p pesos, orden string) int {
	if _, vivo := proxyVivo(); !vivo {
		return mal(1, "El proxy no está corriendo. Lo crea: sudo nexus-iac apply")
	}
	if err := escribirJSON(ajusteP, p); err != nil {
		if errors.Is(err, fs.ErrPermission) {
			return faltaSudo(orden)
		}
		return mal(1, "%v", err)
	}
	h := append(historiaPesos(), cambioPesos{time.Now().Format(time.RFC3339), p.Azul, p.Verde, contarLineas(registros + "/proxy.log")})
	escribirJSON(registros+"/pesos.json", h)
	e, _ := proxyVivo()
	if c := recargar(orden, fmt.Sprintf("✓ proxy :%d actualizado: azul %d %%, verde %d %%. Las conexiones abiertas no se cortan", e.Puerto, p.Azul, p.Verde)); c != 0 {
		return c
	}
	for color, peso := range map[string]int{"azul": p.Azul, "verde": p.Verde} {
		if peso > 0 && !algunaLista(color) {
			fmt.Printf("! %s no está lista (/readyz): mientras tanto, su parte va a la otra\n", color)
		}
	}
	return 0
}
func historiaPesos() []cambioPesos {
	h := []cambioPesos{}
	leerJSON(registros+"/pesos.json", &h)
	return h
}
func contarLineas(archivo string) int {
	b, _ := os.ReadFile(archivo)
	return strings.Count(string(b), "\n")
}
func recargar(orden, bien string) int {
	e, vivo := proxyVivo()
	if !vivo {
		return mal(1, "El proxy no está corriendo.")
	}
	if err := syscall.Kill(e.Pid, syscall.SIGHUP); err != nil {
		return faltaSudo(orden)
	}
	time.Sleep(150 * time.Millisecond)
	fmt.Println(bien)
	return 0
}
func algunaLista(color string) bool {
	for _, i := range vivas(color) {
		if sondear(i.Puerto, "/readyz", 2*time.Second) == 200 {
			return true
		}
	}
	return false
}

func verProxy() int {
	e, vivo := proxyVivo()
	if !vivo {
		return mal(1, "El proxy no está corriendo.")
	}
	p := leerPesos()
	fmt.Printf("proxy :%d · azul %d %% · verde %d %%\n", e.Puerto, p.Azul, p.Verde)
	for _, i := range todas() {
		if !i.viva() {
			fmt.Printf("  %-5s %-13s :%d  %-6s no está corriendo\n", i.Color, i.Nombre, i.Puerto, i.Version)
			continue
		}
		fmt.Printf("  %-5s %-13s :%d  %-6s /healthz %s · /readyz %s\n", i.Color, i.Nombre, i.Puerto, i.Version, codigoONada(sondear(i.Puerto, "/healthz", 2*time.Second)), codigoONada(sondear(i.Puerto, "/readyz", 2*time.Second)))
	}
	return 0
}

// ---------- El proxy en sí ----------

type peticion struct {
	Hora    string `json:"hora"`
	Metodo  string `json:"metodo"`
	Ruta    string `json:"ruta"`
	Estado  int    `json:"estado"`
	Ms      int64  `json:"ms"`
	Destino string `json:"destino"`
	Version string `json:"version"`
}

type reparto struct {
	sync.Mutex
	pesos  pesos
	listas map[string][]instancia // por color, solo las que dicen que están listas
	cuenta map[string]int         // lo que se le debe a cada color
	turno  map[string]int
}

// Reparto por turnos con peso: con 90/10, de cada 10 peticiones seguidas, una va a verde. Sin azar.
func (r *reparto) elegir() (instancia, bool) {
	r.Lock()
	defer r.Unlock()
	w := map[string]int{"azul": r.pesos.Azul, "verde": r.pesos.Verde}
	for c, otro := range map[string]string{"azul": "verde", "verde": "azul"} {
		if len(r.listas[c]) == 0 { // si un lado no está listo, su parte va al otro
			w[otro] += w[c]
			w[c] = 0
		}
	}
	mejor, total := "", 0
	for _, c := range []string{"azul", "verde"} {
		if w[c] <= 0 || len(r.listas[c]) == 0 {
			r.cuenta[c] = 0
			continue
		}
		total += w[c]
		r.cuenta[c] += w[c]
		if mejor == "" || r.cuenta[c] > r.cuenta[mejor] {
			mejor = c
		}
	}
	if mejor == "" {
		return instancia{}, false
	}
	r.cuenta[mejor] -= total
	r.turno[mejor]++
	l := r.listas[mejor]
	return l[r.turno[mejor]%len(l)], true
}

func (r *reparto) mirar() {
	nuevas := map[string][]instancia{}
	for _, i := range vivas("") {
		if sondear(i.Puerto, "/readyz", time.Second) == 200 {
			nuevas[i.Color] = append(nuevas[i.Color], i)
		}
	}
	r.Lock()
	r.listas = nuevas
	r.Unlock()
}
func (r *reparto) leer() {
	p := leerPesos()
	r.Lock()
	if p != r.pesos {
		r.pesos, r.cuenta = p, map[string]int{}
	}
	r.Unlock()
}

func servirProxy(puerto int) int {
	r := &reparto{cuenta: map[string]int{}, turno: map[string]int{}}
	r.leer()
	r.mirar()
	os.OpenFile(registros+"/proxy.log", os.O_CREATE, 0o644)
	registro, err := os.OpenFile(registros+"/proxy.log", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return mal(1, "%v", err)
	}
	avisos := make(chan os.Signal, 1)
	signal.Notify(avisos, syscall.SIGHUP)
	go func() {
		for {
			select {
			case <-avisos:
				r.leer()
			case <-time.After(time.Second):
			}
			r.mirar()
		}
	}()
	var uno sync.Mutex
	dentro := &http.Transport{MaxIdleConnsPerHost: 2, IdleConnTimeout: 5 * time.Second, ResponseHeaderTimeout: 5 * time.Second}
	http.HandleFunc("/", func(w http.ResponseWriter, q *http.Request) {
		t0 := time.Now()
		p := peticion{Hora: t0.UTC().Format("2006-01-02T15:04:05Z"), Metodo: q.Method, Ruta: q.URL.Path}
		p.Estado = 503
		// Si una copia se cae justo ahora, se prueba con otra: quien pide no lo nota.
		for intento := 0; intento < 3; intento++ {
			i, hay := r.elegir()
			if !hay {
				break
			}
			n, _ := http.NewRequestWithContext(q.Context(), q.Method, fmt.Sprintf("http://127.0.0.1:%d%s", i.Puerto, q.URL.RequestURI()), nil)
			res, err := dentro.RoundTrip(n)
			if err != nil {
				r.mirar()
				continue
			}
			p.Estado, p.Destino, p.Version = res.StatusCode, i.Color, i.Version
			for k, v := range res.Header {
				w.Header()[k] = v
			}
			w.Header().Set("X-Destino", i.Color+" "+i.Version)
			w.WriteHeader(res.StatusCode)
			io.Copy(w, res.Body)
			res.Body.Close()
			break
		}
		if p.Destino == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(503)
			fmt.Fprintln(w, `{"error":"ninguna copia está lista"}`)
		}
		p.Ms = time.Since(t0).Milliseconds()
		b, _ := json.Marshal(p)
		uno.Lock()
		registro.Write(append(b, '\n'))
		uno.Unlock()
	})
	go func() {
		for n := 0; n < 100 && !ocupado(puerto); n++ {
			time.Sleep(20 * time.Millisecond)
		}
		escribirJSON(corre+"/proxy.json", estadoProxy{os.Getpid(), puerto})
	}()
	return mal(1, "%v", http.ListenAndServe(":"+strconv.Itoa(puerto), nil))
}

// El proxy corre como administrador: así nadie lo para sin sudo.
func arrancarProxy(puerto int) error {
	if ocupado(puerto) {
		return fmt.Errorf("el puerto :%d ya está ocupado", puerto)
	}
	os.Remove(corre + "/proxy.json")
	if !existe(ajusteP) {
		os.MkdirAll(filepath.Dir(ajusteP), 0o755)
		escribirJSON(ajusteP, pesos{100, 0})
	}
	if _, err := lanzarComo(0, "proxy-salida", nil, "/usr/local/bin/nexus-proxy", "servir", "--puerto="+strconv.Itoa(puerto)); err != nil {
		return err
	}
	for n := 0; n < 100; n++ {
		if _, vivo := proxyVivo(); vivo {
			return nil
		}
		time.Sleep(50 * time.Millisecond)
	}
	return errors.New("el proxy no arrancó")
}
func pararProxy() {
	if e, vivo := proxyVivo(); vivo {
		syscall.Kill(e.Pid, syscall.SIGTERM)
		for n := 0; n < 100 && ocupado(e.Puerto); n++ {
			time.Sleep(20 * time.Millisecond)
		}
	}
}
