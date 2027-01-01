package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"time"

	"gopkg.in/yaml.v3"
)

const ayudaCI = `nexus-ci: lee .nexus-ci.yml y corre sus etapas, una tras otra, en una copia limpia de tu proyecto.

  nexus-ci run [ARCHIVO]                   corre el pipeline
  nexus-ci validar [ARCHIVO]               revisa que el archivo esté bien escrito, sin correrlo
  nexus-ci log [--etapa ID] [--ejecucion N]  lo que escribió la última ejecución, o una anterior
  nexus-ci lista                           las últimas ejecuciones
  nexus-ci cache [limpiar]                 lo guardado entre ejecuciones
  nexus-ci secreto poner|rotar|quitar NOMBRE · nexus-ci secreto lista
  nexus-ci revisar                         busca tus secretos en lo que guarda Git
`

type flujo struct {
	Nombre    string            `yaml:"nombre" json:"nombre"`
	Variables map[string]string `yaml:"variables" json:"variables,omitempty"`
	Secretos  []string          `yaml:"secretos" json:"secretos,omitempty"`
	Cache     *struct {
		Clave string   `yaml:"clave" json:"clave"`
		Rutas []string `yaml:"rutas" json:"rutas"`
	} `yaml:"cache" json:"cache,omitempty"`
	Etapas []etapa `yaml:"etapas" json:"etapas"`
}

type etapa struct {
	ID        string              `yaml:"id" json:"id"`
	Orden     string              `yaml:"orden" json:"orden"`
	Detener   *bool               `yaml:"detener_si_falla" json:"detener_si_falla,omitempty"`
	Secretos  []string            `yaml:"secretos" json:"secretos,omitempty"`
	Matriz    map[string][]string `yaml:"matriz" json:"matriz,omitempty"`
	Artefacto string              `yaml:"artefacto" json:"artefacto,omitempty"`
	LimiteS   int                 `yaml:"limite_s" json:"limite_s,omitempty"`
}

// Lo que queda de una ejecución; la página lo dibuja.
type ejecucion struct {
	N        int         `json:"n"`
	Nombre   string      `json:"nombre"`
	Cuando   string      `json:"cuando"`
	Estado   string      `json:"estado"` // corriendo, ok, fallo
	Codigo   int         `json:"codigo"`
	Cache    string      `json:"cache,omitempty"` // nueva, restaurada
	Clave    string      `json:"clave,omitempty"`
	Etapas   []resultado `json:"etapas"`
	Artefact []artefacto `json:"artefactos,omitempty"`
}
type resultado struct {
	ID       string `json:"id"`
	Variante string `json:"variante,omitempty"`
	Orden    string `json:"orden"`
	Estado   string `json:"estado"` // pendiente, corriendo, ok, fallo, aviso, omitida
	Codigo   int    `json:"codigo"`
	Ms       int64  `json:"ms"`
	Filtro   string `json:"filtro,omitempty"` // el secreto que apareció en el registro
}
type artefacto struct {
	Archivo string `json:"archivo"`
	Tamano  int64  `json:"tamano"`
	Suma    string `json:"suma"`
}

func ordenCI(args []string) int {
	if len(args) == 0 {
		fmt.Print(ayudaCI)
		return 2
	}
	op, resto := opciones(args[1:], "etapa", "ejecucion")
	archivo := ".nexus-ci.yml"
	if len(resto) > 0 {
		archivo = resto[0]
	}
	switch args[0] {
	case "run":
		return correrFlujo(archivo)
	case "validar":
		f, err := leerFlujo(archivo)
		if err != nil {
			return mal(1, "%v", err)
		}
		fmt.Printf("✓ %s está bien escrito: %s\n", archivo, plural(len(f.Etapas), "etapa", "etapas"))
		return 0
	case "log":
		return verRegistro(op["etapa"], op["ejecucion"])
	case "lista":
		return listarEjecuciones()
	case "cache":
		return verCache(resto)
	case "secreto":
		return ordenSecreto(args[1:])
	case "revisar":
		return revisarGit()
	}
	fmt.Print(ayudaCI)
	return 2
}

// ---------- El archivo ----------

var (
	reDesconocida = regexp.MustCompile(`line (\d+): field (\S+) not found`)
	reLineaYAML   = regexp.MustCompile(`line (\d+): (.*)`)
	reID          = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]*$`)
)

// Los errores de YAML, en español y con su línea.
func errorYAML(archivo string, err error) error {
	t := err.Error()
	if m := reDesconocida.FindStringSubmatch(t); m != nil {
		return fmt.Errorf("%s, línea %s: no conozco la clave «%s». Revisa cómo está escrita", archivo, m[1], m[2])
	}
	m := reLineaYAML.FindStringSubmatch(t)
	if m == nil {
		return fmt.Errorf("%s: %s", archivo, strings.TrimPrefix(t, "yaml: "))
	}
	que := "aquí, o en la línea de arriba, hay algo mal escrito. Mira la sangría y los dos puntos"
	switch {
	case strings.Contains(m[2], "cannot start any token"):
		que = "hay un tabulador. En YAML la sangría va con espacios"
	case strings.Contains(m[2], "mapping values are not allowed"):
		que = "sobra un «:» o la sangría no cuadra con la línea de arriba"
	case strings.Contains(m[2], "did not find expected"):
		que = "la sangría no cuadra con las líneas de arriba"
	case strings.Contains(m[2], "already"):
		que = "esa clave ya está puesta más arriba"
	case strings.Contains(m[2], "cannot unmarshal"):
		que = "aquí va otro tipo de dato: una lista empieza con «- » y un texto no lleva guion"
	}
	return fmt.Errorf("%s, línea %s: %s", archivo, m[1], que)
}

func leerYAML(archivo string, destino any) error {
	b, err := os.Open(archivo)
	if err != nil {
		return fmt.Errorf("no encuentro %s en esta carpeta", archivo)
	}
	defer b.Close()
	d := yaml.NewDecoder(b)
	d.KnownFields(true)
	if err := d.Decode(destino); err != nil {
		if err.Error() == "EOF" {
			return fmt.Errorf("%s está vacío", archivo)
		}
		return errorYAML(archivo, err)
	}
	return nil
}

func leerFlujo(archivo string) (*flujo, error) {
	f := &flujo{}
	if err := leerYAML(archivo, f); err != nil {
		return nil, err
	}
	if len(f.Etapas) == 0 {
		return nil, fmt.Errorf("%s no tiene ninguna etapa. Van debajo de «etapas:»", archivo)
	}
	vistas := map[string]bool{}
	for i, e := range f.Etapas {
		if !reID.MatchString(e.ID) {
			return nil, fmt.Errorf("a la etapa %d le falta un «id» válido: minúsculas, números y guiones", i+1)
		}
		if vistas[e.ID] {
			return nil, fmt.Errorf("hay dos etapas con el id «%s»", e.ID)
		}
		vistas[e.ID] = true
		if strings.TrimSpace(e.Orden) == "" {
			return nil, fmt.Errorf("a la etapa «%s» le falta su «orden»", e.ID)
		}
		if len(e.Matriz) > 1 {
			return nil, fmt.Errorf("la matriz de «%s» solo puede tener una variable", e.ID)
		}
	}
	if f.Cache != nil && (!regexp.MustCompile(`^[\w.-]+$`).MatchString(f.Cache.Clave) || len(f.Cache.Rutas) == 0) {
		return nil, errors.New("la caché necesita una «clave» (letras, números y guiones) y sus «rutas»")
	}
	if f.Nombre == "" {
		f.Nombre = "sin nombre"
	}
	return f, nil
}

// ---------- Correr ----------

const (
	dirCI   = ".nexus"
	trabajo = "/tmp/nexus-ci/trabajo"
	limite  = 25 // segundos por etapa
)

func ultima() int {
	n := 0
	es, _ := os.ReadDir(filepath.Join(dirCI, "ejecuciones"))
	for _, e := range es {
		if k, err := strconv.Atoi(e.Name()); err == nil && k > n {
			n = k
		}
	}
	return n
}

// Una etapa con matriz son varias: una por valor.
func variantes(f *flujo) (etapas []etapa, r []resultado) {
	for _, e := range f.Etapas {
		if len(e.Matriz) == 0 {
			etapas, r = append(etapas, e), append(r, resultado{ID: e.ID, Orden: e.Orden, Estado: "pendiente"})
		}
		for k, vs := range e.Matriz {
			for _, v := range vs {
				c := e
				c.Matriz = map[string][]string{k: {v}}
				etapas, r = append(etapas, c), append(r, resultado{ID: e.ID, Variante: k + "=" + v, Orden: e.Orden, Estado: "pendiente"})
			}
		}
	}
	return
}

func correrFlujo(archivo string) int {
	f, err := leerFlujo(archivo)
	if err != nil {
		return mal(1, "%v", err)
	}
	aqui, _ := os.Getwd()
	etapas, res := variantes(f)
	ej := &ejecucion{N: ultima() + 1, Nombre: f.Nombre, Cuando: time.Now().Format(time.RFC3339), Estado: "corriendo", Etapas: res}
	dir := filepath.Join(aqui, dirCI, "ejecuciones", strconv.Itoa(ej.N))
	carpeta(filepath.Join(aqui, dirCI))
	carpeta(filepath.Join(aqui, dirCI, "ejecuciones"))
	if err := carpeta(dir); err != nil {
		return mal(1, "No puedo guardar la ejecución: %v", err)
	}
	guardar := func() { escribirJSON(filepath.Join(dir, "resumen.json"), ej) }
	fmt.Printf("▶ %s · %s · ejecución %d\n", f.Nombre, plural(len(etapas), "etapa", "etapas"), ej.N)

	// Una copia limpia: lo que no está en el proyecto, no está en la ejecución.
	os.RemoveAll(trabajo)
	fuera := map[string]bool{".git": true, dirCI: true, ".cache": true, "dist": true, ".ash_history": true, "estado.json": true}
	if err := copiar(aqui, trabajo, func(rel string) bool { return fuera[rel] }); err != nil {
		return mal(1, "No puedo copiar el proyecto: %v", err)
	}
	cache := ""
	if f.Cache != nil {
		cache = filepath.Join(aqui, dirCI, "cache", f.Cache.Clave)
		ej.Clave, ej.Cache = f.Cache.Clave, "nueva"
		if existe(cache) {
			ej.Cache = "restaurada"
			copiar(cache, trabajo, nil)
			fmt.Printf("  caché %s: restaurada\n", f.Cache.Clave)
		} else {
			fmt.Printf("  caché %s: todavía no existe, se guarda al terminar\n", f.Cache.Clave)
		}
	}
	guardar()

	var omitidas []string
	for i, e := range etapas {
		r := &ej.Etapas[i]
		if ej.Estado == "fallo" {
			r.Estado = "omitida"
			omitidas = append(omitidas, r.ID+variante(r))
			continue
		}
		r.Estado = "corriendo"
		guardar()
		fmt.Printf("[%d/%d %s%s] %s\n", i+1, len(etapas), r.ID, variante(r), primera(e.Orden))
		t0 := time.Now()
		r.Codigo, r.Filtro = correrEtapa(f, e, filepath.Join(dir, nombreRegistro(r)))
		r.Ms = time.Since(t0).Milliseconds()
		if r.Codigo == 0 && e.Artefacto != "" {
			// El nombre puede llevar la variable de la matriz: dist/tienda-$GOARCH
			nombre := os.Expand(e.Artefacto, func(k string) string {
				if v := e.Matriz[k]; len(v) > 0 {
					return v[0]
				}
				return f.Variables[k]
			})
			a, err := recoger(filepath.Join(trabajo, nombre), filepath.Join(aqui, nombre), nombre)
			if err != nil {
				r.Codigo = 1
				fmt.Printf("    ✕ El artefacto %s no apareció\n", nombre)
			} else {
				ej.Artefact = append(ej.Artefact, a)
				fmt.Printf("    artefacto %s · %d bytes\n    sha256 %s\n", a.Archivo, a.Tamano, a.Suma)
			}
		}
		tarda := segundos(time.Duration(r.Ms) * time.Millisecond)
		switch {
		case r.Codigo == 0:
			r.Estado = "ok"
			fmt.Printf("    ✓ %s\n", tarda)
		case e.Detener != nil && !*e.Detener:
			r.Estado = "aviso"
			fmt.Printf("    ! código %d · %s · sigue, porque dice detener_si_falla: false\n", r.Codigo, tarda)
		default:
			r.Estado = "fallo"
			ej.Estado, ej.Codigo = "fallo", r.Codigo
			fmt.Printf("    ✕ código %d · %s\n", r.Codigo, tarda)
		}
	}
	if ej.Estado == "corriendo" {
		ej.Estado = "ok"
		if cache != "" && ej.Cache == "nueva" {
			for _, ruta := range f.Cache.Rutas {
				if de := filepath.Join(trabajo, ruta); existe(de) {
					copiar(de, filepath.Join(cache, ruta), nil)
				}
			}
		}
		fmt.Printf("✓ Pipeline en verde · ejecución %d\n", ej.N)
	} else {
		for i, r := range ej.Etapas {
			if r.Estado == "fallo" {
				fmt.Printf("✕ La etapa %d «%s%s» terminó con código %d", i+1, r.ID, variante(&r), r.Codigo)
			}
		}
		if len(omitidas) > 0 {
			fmt.Printf(" · se omiten: %s", strings.Join(omitidas, ", "))
		}
		fmt.Println()
	}
	guardar()
	return ej.Codigo
}

func variante(r *resultado) string {
	if r.Variante == "" {
		return ""
	}
	return " " + r.Variante
}
func nombreRegistro(r *resultado) string {
	if r.Variante == "" {
		return r.ID + ".log"
	}
	return r.ID + "-" + strings.ReplaceAll(r.Variante, "=", "-") + ".log"
}
func primera(orden string) string {
	l, resto, _ := strings.Cut(strings.TrimSpace(orden), "\n")
	if resto != "" {
		l += " …"
	}
	return l
}

// Recibe lo que escribe una etapa: tapa los secretos línea a línea antes de enseñarlo o guardarlo.
type tapado struct {
	secretos map[string]string // valor → nombre
	registro *os.File
	media    string
	filtro   string
}

func (t *tapado) Write(b []byte) (int, error) {
	t.media += string(b)
	for {
		l, resto, hay := strings.Cut(t.media, "\n")
		if !hay {
			return len(b), nil
		}
		t.linea(l)
		t.media = resto
	}
}
func (t *tapado) linea(l string) {
	for v, n := range t.secretos {
		if strings.Contains(l, v) {
			l = strings.ReplaceAll(l, v, "***")
			t.filtro = n
		}
	}
	fmt.Println("    " + l)
	fmt.Fprintln(t.registro, l)
}

func correrEtapa(f *flujo, e etapa, registro string) (codigo int, filtro string) {
	log, err := os.Create(registro)
	if err != nil {
		return mal(1, "%v", err), ""
	}
	defer log.Close()
	if os.Getuid() == 0 {
		log.Chown(alumno, alumno)
	}
	salida := &tapado{secretos: map[string]string{}, registro: log}
	entorno := []string{"PATH=" + os.Getenv("PATH"), "HOME=" + casa, "CI=true", "LANG=C.UTF-8"}
	for k, v := range f.Variables {
		entorno = append(entorno, k+"="+v)
	}
	for k, v := range e.Matriz {
		entorno = append(entorno, k+"="+v[0])
	}
	for _, n := range append(append([]string{}, f.Secretos...), e.Secretos...) {
		v, err := leerSecreto(n)
		if err != nil {
			salida.linea("✕ El secreto " + n + " no está guardado. Ponlo con: nexus-ci secreto poner " + n)
			return 1, ""
		}
		entorno = append(entorno, n+"="+v)
		// Tapado también si alguien lo disfraza en base64.
		salida.secretos[v] = n
		salida.secretos[strings.TrimRight(base64.StdEncoding.EncodeToString([]byte(v)), "=")] = n
		salida.secretos[strings.TrimRight(base64.StdEncoding.EncodeToString([]byte(v+"\n")), "=")] = n
	}
	c := exec.Command("/bin/sh", "-e", "-c", e.Orden)
	c.Dir, c.Env, c.Stdout, c.Stderr = trabajo, entorno, salida, salida
	c.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	c.WaitDelay = time.Second
	if err := c.Start(); err != nil {
		return mal(1, "%v", err), ""
	}
	max := e.LimiteS
	if max <= 0 || max > limite {
		max = limite
	}
	cortada := false
	reloj := time.AfterFunc(time.Duration(max)*time.Second, func() {
		cortada = true
		syscall.Kill(-c.Process.Pid, syscall.SIGKILL)
	})
	err = c.Wait()
	reloj.Stop()
	if salida.media != "" {
		salida.linea(salida.media)
	}
	var fin *exec.ExitError
	if errors.As(err, &fin) {
		codigo = fin.ExitCode()
		if codigo < 0 {
			codigo = 137
		}
	}
	if cortada {
		salida.linea(fmt.Sprintf("✕ La etapa pasó de %d s y se cortó", max))
		return 124, salida.filtro
	}
	if salida.filtro != "" {
		salida.linea("✕ Token detectado: " + salida.filtro + "=*** (enmascarado en el registro)")
		if codigo == 0 {
			codigo = 1
		}
	}
	return codigo, salida.filtro
}

func suma(archivo string) (string, int64, error) {
	b, err := os.ReadFile(archivo)
	if err != nil {
		return "", 0, err
	}
	s := sha256.Sum256(b)
	return hex.EncodeToString(s[:]), int64(len(b)), nil
}
func recoger(de, a, nombre string) (artefacto, error) {
	s, n, err := suma(de)
	if err != nil {
		return artefacto{}, err
	}
	carpeta(filepath.Dir(a))
	if err := copiarArchivo(de, a); err != nil {
		return artefacto{}, err
	}
	if os.Getuid() == 0 {
		os.Chown(a, alumno, alumno)
	}
	return artefacto{nombre, n, s}, nil
}

// ---------- Mirar ----------

func leerEjecucion(n int) (*ejecucion, error) {
	e := &ejecucion{}
	return e, leerJSON(filepath.Join(dirCI, "ejecuciones", strconv.Itoa(n), "resumen.json"), e)
}

func verRegistro(id, cual string) int {
	n := ultima()
	if cual != "" {
		n, _ = strconv.Atoi(cual)
	}
	e, err := leerEjecucion(n)
	if err != nil {
		return mal(1, "No hay ninguna ejecución con ese número. Empieza con: nexus-ci run")
	}
	vistas := 0
	for i := range e.Etapas {
		r := &e.Etapas[i]
		if id != "" && id != r.ID {
			continue
		}
		vistas++
		fmt.Printf("== %s%s · %s · código %d\n", r.ID, variante(r), r.Estado, r.Codigo)
		b, _ := os.ReadFile(filepath.Join(dirCI, "ejecuciones", strconv.Itoa(n), nombreRegistro(r)))
		os.Stdout.Write(b)
	}
	if vistas == 0 {
		return mal(1, "La ejecución %d no tiene la etapa «%s»", n, id)
	}
	return 0
}

func listarEjecuciones() int {
	fmt.Println("N    ESTADO  CÓDIGO  ETAPAS")
	for n := ultima(); n > 0 && n > ultima()-10; n-- {
		if e, err := leerEjecucion(n); err == nil {
			var t []string
			for i := range e.Etapas {
				t = append(t, e.Etapas[i].ID+variante(&e.Etapas[i])+":"+e.Etapas[i].Estado)
			}
			fmt.Printf("%-4d %-7s %-7d %s\n", e.N, e.Estado, e.Codigo, strings.Join(t, " "))
		}
	}
	return 0
}

type guardado struct {
	Clave  string `json:"clave"`
	Tamano int64  `json:"tamano"`
}

func cachesGuardadas() []guardado {
	r := []guardado{}
	es, _ := os.ReadDir(filepath.Join(dirCI, "cache"))
	for _, e := range es {
		g := guardado{Clave: e.Name()}
		filepath.Walk(filepath.Join(dirCI, "cache", e.Name()), func(_ string, i os.FileInfo, err error) error {
			if err == nil && !i.IsDir() {
				g.Tamano += i.Size()
			}
			return nil
		})
		r = append(r, g)
	}
	return r
}
func verCache(resto []string) int {
	if len(resto) > 0 && resto[0] == "limpiar" {
		os.RemoveAll(filepath.Join(dirCI, "cache"))
		fmt.Println("✓ Caché vacía")
		return 0
	}
	g := cachesGuardadas()
	if len(g) == 0 {
		fmt.Println("La caché está vacía.")
	}
	for _, c := range g {
		fmt.Printf("%-24s %d bytes\n", c.Clave, c.Tamano)
	}
	return 0
}

// ---------- Secretos ----------

const dirSecretos = casa + "/" + dirCI + "/secretos"

var reSecreto = regexp.MustCompile(`^[A-Z][A-Z0-9_]*$`)

func leerSecreto(n string) (string, error) {
	b, err := os.ReadFile(filepath.Join(dirSecretos, n))
	return strings.TrimSpace(string(b)), err
}
func nombresSecretos() []string {
	r := []string{}
	es, _ := os.ReadDir(dirSecretos)
	for _, e := range es {
		if reSecreto.MatchString(e.Name()) {
			r = append(r, e.Name())
		}
	}
	sort.Strings(r)
	return r
}
func guardarSecreto(n, v string) error {
	carpeta(casa + "/" + dirCI)
	carpeta(dirSecretos)
	os.Chmod(dirSecretos, 0o700)
	if viejo, err := leerSecreto(n); err == nil && viejo != v {
		// Los valores retirados se recuerdan para poder buscarlos en Git.
		f, err := os.OpenFile(filepath.Join(dirSecretos, ".retirados"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
		if err == nil {
			fmt.Fprintln(f, viejo)
			f.Close()
		}
	}
	return escribir(filepath.Join(dirSecretos, n), []byte(v+"\n"), 0o600)
}

func ordenSecreto(args []string) int {
	if len(args) == 1 && args[0] == "lista" {
		for _, n := range nombresSecretos() {
			fmt.Println(n + "=***")
		}
		return 0
	}
	if len(args) != 2 {
		fmt.Print(ayudaCI)
		return 2
	}
	n := args[1]
	if strings.Contains(n, "=") {
		return mal(2, "Así el valor queda escrito en el historial de la terminal. Dáselo por la entrada: nexus-ci secreto poner %s < ARCHIVO", strings.SplitN(n, "=", 2)[0])
	}
	if !reSecreto.MatchString(n) {
		return mal(2, "El nombre va en mayúsculas, con números y guiones bajos: CLAVE_API")
	}
	switch args[0] {
	case "poner":
		v := leerCallado("Valor de " + n + " (no se ve al escribir): ")
		if len(v) < 8 {
			return mal(1, "El valor está vacío o es demasiado corto.")
		}
		if err := guardarSecreto(n, v); err != nil {
			return mal(1, "No se pudo guardar: %v", err)
		}
		fmt.Printf("✓ %s guardado fuera de Git\n", n)
	case "rotar":
		if _, err := leerSecreto(n); err != nil {
			return mal(1, "%s no está guardado todavía.", n)
		}
		b := make([]byte, 9)
		rand.Read(b)
		v := "clave-de-practica-" + hex.EncodeToString(b)
		if err := guardarSecreto(n, v); err != nil {
			return mal(1, "No se pudo guardar: %v", err)
		}
		autorizar(v)
		fmt.Printf("✓ %s tiene un valor nuevo. El almacén de paquetes ya no acepta el anterior.\n", n)
	case "quitar":
		os.Remove(filepath.Join(dirSecretos, n))
		fmt.Printf("✓ %s quitado\n", n)
	default:
		fmt.Print(ayudaCI)
		return 2
	}
	return 0
}

// Lee una línea; si es la terminal, sin enseñarla.
func leerCallado(pregunta string) string {
	i, err := os.Stdin.Stat()
	terminal := err == nil && i.Mode()&os.ModeCharDevice != 0
	if terminal {
		fmt.Print(pregunta)
		stty("-echo")
		defer func() { stty("echo"); fmt.Println() }()
	}
	b := make([]byte, 4096)
	n, _ := os.Stdin.Read(b)
	l, _, _ := strings.Cut(string(b[:n]), "\n")
	return strings.TrimSpace(l)
}
func stty(que string) {
	c := exec.Command("stty", que)
	c.Stdin = os.Stdin
	c.Run()
}

func revisarGit() int {
	valores := map[string]string{}
	for _, n := range nombresSecretos() {
		v, _ := leerSecreto(n)
		valores[v] = n
	}
	b, _ := os.ReadFile(filepath.Join(dirSecretos, ".retirados"))
	for _, v := range strings.Fields(string(b)) {
		valores[v] = "un valor retirado"
	}
	encontrados := 0
	for v, n := range valores {
		for _, a := range strings.Fields(git("grep", "--cached", "-lF", "-e", v)) {
			fmt.Printf("✕ %s está en %s, que Git guarda ahora mismo\n", n, a)
			encontrados++
		}
		if h := strings.Fields(git("log", "--all", "--format=%h", "-S"+v)); len(h) > 0 {
			fmt.Printf("! %s aparece en el historial: %s\n", n, strings.Join(h, " "))
		}
	}
	if encontrados > 0 {
		return 1
	}
	fmt.Println("✓ Ningún secreto en los archivos que Git guarda ahora")
	return 0
}

// ---------- El almacén de paquetes ----------

const almacen = "/srv/almacen"

// Solo guarda la suma de la clave buena, como haría un servidor.
func autorizar(clave string) {
	s := sha256.Sum256([]byte(clave))
	escribir(almacen+"/clave.sha256", []byte(hex.EncodeToString(s[:])+"\n"), 0o644)
}

func ordenPublicar(args []string) int {
	if len(args) != 1 {
		return mal(2, "Uso: nexus-publicar ARCHIVO (necesita la variable CLAVE_API)")
	}
	clave := os.Getenv("CLAVE_API")
	if clave == "" {
		return mal(1, "401: falta CLAVE_API. Sin clave, el almacén no recibe paquetes.")
	}
	s := sha256.Sum256([]byte(clave))
	b, _ := os.ReadFile(almacen + "/clave.sha256")
	if strings.TrimSpace(string(b)) != hex.EncodeToString(s[:]) {
		return mal(1, "403: el almacén no acepta esa CLAVE_API.")
	}
	h, n, err := suma(args[0])
	if err != nil {
		return mal(1, "No encuentro %s", args[0])
	}
	if err := copiarArchivo(args[0], filepath.Join(almacen, "paquetes", filepath.Base(args[0]))); err != nil {
		return mal(1, "%v", err)
	}
	fmt.Printf("✓ %s publicado en el almacén · %d bytes · sha256 %s…\n", filepath.Base(args[0]), n, h[:12])
	return 0
}
