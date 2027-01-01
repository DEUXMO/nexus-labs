package main

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"syscall"
	"time"
)

// Una copia de la tienda que corre como un proceso normal de Linux.
type instancia struct {
	Nombre  string `json:"nombre"`
	Color   string `json:"color"` // azul o verde
	Puerto  int    `json:"puerto"`
	Version string `json:"version"`
	Memoria int    `json:"limite_memoria_mb"`
	Pid     int    `json:"pid"`
}

const puertoInventario = 7000

func puertoAzul(n int) int { // la primera copia, en :8081; las demás, desde :8091
	if n == 1 {
		return 8081
	}
	return 8089 + n
}

func (i instancia) viva() bool {
	b, err := os.ReadFile(fmt.Sprintf("/proc/%d/cmdline", i.Pid))
	return err == nil && strings.Contains(string(b), i.archivo())
}
func (i instancia) archivo() string { return filepath.Join(paquetes, "tienda-"+i.Version) }

func todas() []instancia {
	var l []instancia
	leerJSON(corre+"/instancias.json", &l)
	return l
}
func vivas(color string) []instancia {
	var r []instancia
	for _, i := range todas() {
		if (color == "" || i.Color == color) && i.viva() {
			r = append(r, i)
		}
	}
	return r
}
func apuntar(l []instancia) {
	if err := escribirJSON(corre+"/instancias.json", l); err != nil {
		mal(1, "%v", err)
	}
}

// Arranca un programa suelto de esta terminal, siempre como alumno, con su salida en su registro.
func lanzar(registro string, entorno []string, orden ...string) (int, error) {
	return lanzarComo(alumno, registro, entorno, orden...)
}
func lanzarComo(quien uint32, registro string, entorno []string, orden ...string) (int, error) {
	f, err := os.OpenFile(filepath.Join(registros, registro+".log"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o666)
	if err != nil {
		return 0, err
	}
	defer f.Close()
	os.Chmod(f.Name(), 0o666)
	c := exec.Command(orden[0], orden[1:]...)
	c.Dir, c.Stdout, c.Stderr = "/", f, f
	c.Env = append([]string{"PATH=/usr/local/bin:/usr/bin:/bin", "LANG=C.UTF-8"}, entorno...)
	c.SysProcAttr = &syscall.SysProcAttr{Setsid: true}
	if os.Getuid() == 0 {
		c.SysProcAttr.Credential = &syscall.Credential{Uid: quien, Gid: quien}
	}
	if err := c.Start(); err != nil {
		return 0, err
	}
	pid := c.Process.Pid
	c.Process.Release()
	return pid, nil
}

func (i *instancia) arrancar() error {
	if !existe(i.archivo()) {
		return fmt.Errorf("no existe la versión %s. Hay: %s", i.Version, strings.Join(versiones(), ", "))
	}
	if ocupado(i.Puerto) {
		return fmt.Errorf("el puerto :%d ya está ocupado", i.Puerto)
	}
	entorno := []string{"PUERTO=" + strconv.Itoa(i.Puerto), "INVENTARIO=localhost:" + strconv.Itoa(puertoInventario), "GOMEMLIMIT=" + strconv.Itoa(max(i.Memoria, 8)) + "MiB"}
	pid, err := lanzar(i.Nombre, entorno, i.archivo())
	i.Pid = pid
	return err
}
func (i instancia) parar() {
	syscall.Kill(i.Pid, syscall.SIGKILL)
	for n := 0; n < 100 && ocupado(i.Puerto); n++ {
		time.Sleep(20 * time.Millisecond)
	}
}

func ocupado(puerto int) bool {
	c, err := net.DialTimeout("tcp", fmt.Sprintf("127.0.0.1:%d", puerto), 300*time.Millisecond)
	if err != nil {
		return false
	}
	c.Close()
	return true
}

var cliente = &http.Client{Transport: &http.Transport{DisableKeepAlives: true}}

// El código de una pregunta; 0 si nadie contesta a tiempo.
func sondear(puerto int, ruta string, espera time.Duration) int {
	ctx, fin := context.WithTimeout(context.Background(), espera)
	defer fin()
	p, _ := http.NewRequestWithContext(ctx, "GET", fmt.Sprintf("http://127.0.0.1:%d%s", puerto, ruta), nil)
	r, err := cliente.Do(p)
	if err != nil {
		return 0
	}
	r.Body.Close()
	return r.StatusCode
}
func esperarVivo(puerto int) bool {
	for t := time.Now(); time.Since(t) < 15*time.Second; time.Sleep(100 * time.Millisecond) {
		if sondear(puerto, "/healthz", 2*time.Second) == 200 {
			return true
		}
	}
	return false
}
func codigoONada(c int) string {
	if c == 0 {
		return "no contesta"
	}
	return strconv.Itoa(c)
}

func versiones() []string {
	var v []string
	l, _ := filepath.Glob(paquetes + "/tienda-v*")
	for _, a := range l {
		v = append(v, strings.TrimPrefix(filepath.Base(a), "tienda-"))
	}
	return v
}

const ayudaServicio = `nexus-servicio: las copias de la tienda que están corriendo.

  nexus-servicio lista
  sudo nexus-servicio desplegar azul|verde VERSIÓN|ARCHIVO   verde va en :8082, azul en :8081
  sudo nexus-servicio reiniciar azul|verde
  sudo nexus-servicio parar azul|verde|inventario
  sudo nexus-servicio arrancar inventario
  sudo nexus-servicio escalar N                              copias de azul, a mano
`

func faltaSudo(orden string) int { return mal(1, "Permiso denegado. Usa: sudo %s", orden) }

func ordenServicio(args []string) int {
	if len(args) == 0 {
		fmt.Print(ayudaServicio)
		return 2
	}
	if args[0] == "lista" {
		return listarServicios()
	}
	if args[0] == "inventario" { // el programa del inventario en sí; lo lanza «arrancar»
		return servirInventario()
	}
	if os.Getuid() != 0 {
		return faltaSudo("nexus-servicio " + strings.Join(args, " "))
	}
	que := ""
	if len(args) > 1 {
		que = args[1]
	}
	color := que == "azul" || que == "verde"
	switch {
	case args[0] == "arrancar" && que == "inventario":
		if ocupado(puertoInventario) {
			fmt.Println("El inventario ya estaba en marcha.")
			return 0
		}
		if _, err := lanzar("inventario", nil, "/usr/local/bin/nexus-servicio", "inventario"); err != nil {
			return mal(1, "%v", err)
		}
		for n := 0; n < 100 && !ocupado(puertoInventario); n++ {
			time.Sleep(50 * time.Millisecond)
		}
		fmt.Printf("✓ inventario en marcha en :%d\n", puertoInventario)
		return 0
	case args[0] == "parar" && que == "inventario":
		exec.Command("pkill", "-9", "-f", "nexus-servicio inventario").Run()
		fmt.Println("✓ inventario parado")
		return 0
	case args[0] == "parar" && color:
		var quedan []instancia
		for _, i := range todas() {
			if i.Color == que {
				i.parar()
			} else {
				quedan = append(quedan, i)
			}
		}
		apuntar(quedan)
		fmt.Printf("✓ %s parado\n", que)
		return 0
	case args[0] == "reiniciar" && color:
		l := todas()
		n := 0
		for k := range l {
			if l[k].Color == que {
				l[k].parar()
				if err := l[k].arrancar(); err != nil {
					return mal(1, "%v", err)
				}
				n++
			}
		}
		if n == 0 {
			return mal(1, "No hay nada de %s que reiniciar.", que)
		}
		apuntar(l)
		for _, i := range l {
			if i.Color == que && !esperarVivo(i.Puerto) {
				return mal(1, "%s no arrancó. Mira %s/%s.log", i.Nombre, registros, i.Nombre)
			}
		}
		fmt.Printf("✓ %s reiniciado\n", que)
		return 0
	case args[0] == "desplegar" && color && len(args) == 3:
		return desplegar(que, args[2])
	case args[0] == "escalar" && que != "":
		n, err := strconv.Atoi(que)
		if err != nil || n < 1 || n > 4 {
			return mal(2, "Di cuántas copias quieres, de 1 a 4.")
		}
		return escalar(n)
	}
	fmt.Print(ayudaServicio)
	return 2
}

var reVersionTienda = regexp.MustCompile(`^v\d+(\.\d+)*$`)

func desplegar(color, que string) int {
	version := que
	if !reVersionTienda.MatchString(que) {
		p, err := leerPrograma(que)
		if err != nil {
			return mal(1, "%v", err)
		}
		if p.GOARCH != "386" {
			return mal(1, "%s es para %s y esta máquina es 386.", que, p.GOARCH)
		}
		if !reVersionTienda.MatchString(p.Version) {
			return mal(1, "%s no dice su versión (vale «%s»). Constrúyelo con -ldflags \"-X main.version=v2.0\"", que, p.Version)
		}
		version = p.Version
		if err := copiarArchivo(que, filepath.Join(paquetes, "tienda-"+version)); err != nil {
			return mal(1, "%v", err)
		}
		os.Chmod(filepath.Join(paquetes, "tienda-"+version), 0o755)
	}
	if !existe(filepath.Join(paquetes, "tienda-"+version)) {
		return mal(1, "No existe la versión %s. Hay: %s", version, strings.Join(versiones(), ", "))
	}
	l := todas()
	n := 0
	for k := range l {
		if l[k].Color == color {
			l[k].parar()
			l[k].Version = version
			n++
		}
	}
	if n == 0 {
		i := instancia{Nombre: "tienda-api-1", Color: color, Puerto: 8081, Version: version, Memoria: 24}
		if color == "verde" {
			i.Nombre, i.Puerto = "tienda-verde", 8082
		}
		l = append(l, i)
	}
	for k := range l {
		if l[k].Color == color {
			if err := l[k].arrancar(); err != nil {
				return mal(1, "%v", err)
			}
		}
	}
	apuntar(l)
	for _, i := range l {
		if i.Color == color && !esperarVivo(i.Puerto) {
			return mal(1, "%s no arrancó. Mira %s/%s.log", i.Nombre, registros, i.Nombre)
		}
	}
	fmt.Printf("✓ %s corre la versión %s\n", color, version)
	return 0
}

func escalar(n int) int {
	l := vivas("")
	azules := vivas("azul")
	version, memoria := "v1.4", 24
	if len(azules) > 0 {
		version, memoria = azules[0].Version, azules[0].Memoria
	}
	var quedan []instancia
	hay := map[string]bool{}
	for _, i := range l {
		if k := numero(i); i.Color == "azul" && k > n {
			i.parar()
			continue
		}
		quedan = append(quedan, i)
		hay[i.Nombre] = true
	}
	for k := 1; k <= n; k++ {
		i := instancia{fmt.Sprintf("tienda-api-%d", k), "azul", puertoAzul(k), version, memoria, 0}
		if hay[i.Nombre] {
			continue
		}
		if err := i.arrancar(); err != nil {
			return mal(1, "%v", err)
		}
		quedan = append(quedan, i)
		esperarVivo(i.Puerto)
	}
	apuntar(quedan)
	fmt.Printf("✓ azul tiene %s (a mano: infra.yml no lo sabe)\n", plural(n, "copia", "copias"))
	return 0
}
func numero(i instancia) int {
	n, _ := strconv.Atoi(strings.TrimPrefix(i.Nombre, "tienda-api-"))
	return n
}

func listarServicios() int {
	fmt.Println("COLOR  NOMBRE        PUERTO  VERSIÓN  PID    /healthz     /readyz")
	for _, i := range todas() {
		if !i.viva() {
			fmt.Printf("%-6s %-13s :%d   %-8s %-6s no está corriendo\n", i.Color, i.Nombre, i.Puerto, i.Version, "-")
			continue
		}
		fmt.Printf("%-6s %-13s :%d   %-8s %-6d %-12s %s\n", i.Color, i.Nombre, i.Puerto, i.Version, i.Pid, codigoONada(sondear(i.Puerto, "/healthz", 2*time.Second)), codigoONada(sondear(i.Puerto, "/readyz", 2*time.Second)))
	}
	e := "parado"
	if ocupado(puertoInventario) {
		e = "en marcha"
	}
	fmt.Printf("inventario :%d  %s\n", puertoInventario, e)
	return 0
}

func servirInventario() int {
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprintln(w, `{"cafe":120,"te":80,"pan":45}`)
	})
	return mal(1, "%v", http.ListenAndServe(fmt.Sprintf(":%d", puertoInventario), nil))
}
