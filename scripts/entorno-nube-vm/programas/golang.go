package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"reflect"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"testing/fstest"
	"time"

	"nexus.test/nube/simbolos"

	"github.com/traefik/yaegi/interp"
)

const ayudaGo = `Go para prácticas: lee y corre tu código con un intérprete (yaegi). El compilador oficial no cabe en esta máquina.

  go test [-v] [-run NOMBRE] ./...        corre las pruebas
  go run ./cmd/tienda                     corre un programa
  go build [-ldflags "-X main.version=v2.0"] -o SALIDA ./cmd/tienda
  go mod download                         trae las dependencias de go.mod
  go version
`

const modulos = "/srv/modulos" // el almacén de dependencias: aquí no hay internet

var reLinea = regexp.MustCompile(`(?m)^(?:\d+:\d+: )?gp/src/`)

func ordenGo(args []string) int {
	if len(args) == 0 {
		fmt.Print(ayudaGo)
		return 2
	}
	if args[0] == "ejecutar" && len(args) > 1 { // lo que hay en la primera línea de cada programa construido
		return ejecutar(args[1])
	}
	if args[0] == "version" {
		fmt.Println("go version go1.22 (yaegi 0.16.3, intérprete) linux/386")
		return 0
	}
	if args[0] == "help" {
		fmt.Print(ayudaGo)
		return 0
	}
	m, err := leerModulo()
	if err != nil {
		return mal(1, "%v", err)
	}
	switch args[0] {
	case "mod":
		if len(args) == 2 && args[1] == "download" {
			return m.descargar()
		}
	case "test":
		return m.probar(args[1:])
	case "build":
		return m.construir(args[1:])
	case "run":
		if len(args) > 1 {
			p, codigo := m.paquete(args[1], "")
			if codigo != 0 {
				return codigo
			}
			return p.correr(args[1:])
		}
	}
	fmt.Fprintf(os.Stderr, "go %s: eso no está en esta máquina.\n\n%s", strings.Join(args, " "), ayudaGo)
	return 2
}

// ---------- Módulo ----------

type modulo struct {
	raiz, nombre string
	requiere     [][2]string
}

func leerModulo() (*modulo, error) {
	dir, _ := os.Getwd()
	for !existe(filepath.Join(dir, "go.mod")) {
		if dir == "/" {
			return nil, errors.New("go: no encuentro go.mod en esta carpeta ni en las de arriba")
		}
		dir = filepath.Dir(dir)
	}
	b, err := os.ReadFile(filepath.Join(dir, "go.mod"))
	if err != nil {
		return nil, err
	}
	m := &modulo{raiz: dir}
	for _, l := range strings.Split(string(b), "\n") {
		c := strings.Fields(strings.TrimPrefix(strings.TrimSpace(l), "require "))
		if strings.HasPrefix(l, "module ") && len(c) > 1 {
			m.nombre = c[1]
		} else if len(c) >= 2 && strings.HasPrefix(c[1], "v") {
			m.requiere = append(m.requiere, [2]string{c[0], c[1]})
		}
	}
	return m, nil
}

func (m *modulo) cache() string {
	if d := os.Getenv("GOMODCACHE"); d != "" {
		return d
	}
	return filepath.Join(m.raiz, ".cache/mod")
}

func (m *modulo) descargar() int {
	for _, r := range m.requiere {
		de, a := filepath.Join(modulos, r[0]+"@"+r[1]), filepath.Join(m.cache(), r[0]+"@"+r[1])
		if existe(a) {
			continue
		}
		if !existe(de) {
			return mal(1, "go: %s@%s: no está en el almacén de módulos (%s)", r[0], r[1], modulos)
		}
		fmt.Fprintf(os.Stderr, "go: downloading %s %s\n", r[0], r[1])
		if err := copiar(de, a, nil); err != nil {
			return mal(1, "go: %v", err)
		}
	}
	return 0
}

// El código que ve el intérprete: el módulo y sus dependencias, con la forma de GOPATH que él entiende.
func (m *modulo) fuentes(pruebas bool) (fstest.MapFS, error) {
	ve := fstest.MapFS{}
	meter := func(dir, importa string, pruebas bool) error {
		return filepath.WalkDir(dir, func(ruta string, e fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			rel, _ := filepath.Rel(dir, ruta)
			if e.IsDir() && rel != "." && (strings.HasPrefix(e.Name(), ".") || e.Name() == "dist") {
				return fs.SkipDir
			}
			if e.IsDir() || !strings.HasSuffix(rel, ".go") || (!pruebas && strings.HasSuffix(rel, "_test.go")) {
				return nil
			}
			b, err := os.ReadFile(ruta)
			if err != nil {
				return err
			}
			if strings.HasSuffix(rel, "_test.go") {
				b = conLineas(b, filepath.Base(rel))
			}
			ve[path.Join("gp/src", importa, rel)] = &fstest.MapFile{Data: b}
			return nil
		})
	}
	if err := meter(m.raiz, m.nombre, pruebas); err != nil {
		return nil, err
	}
	for _, r := range m.requiere {
		dir := filepath.Join(m.cache(), r[0]+"@"+r[1])
		if !existe(dir) {
			return nil, fmt.Errorf("go: falta %s %s en la caché de módulos. Tráelo con: go mod download", r[0], r[1])
		}
		if err := meter(dir, r[0], false); err != nil {
			return nil, err
		}
	}
	return ve, nil
}

func interprete(codigo fstest.MapFS) *interp.Interpreter {
	i := interp.New(interp.Options{GoPath: "gp", SourcecodeFilesystem: codigo, Unrestricted: true, Env: os.Environ()})
	i.Use(simbolos.Symbols)
	i.Use(interp.Exports{
		"testing/testing": {"T": reflect.ValueOf((*T)(nil))},
		"os/os":           {"Exit": reflect.ValueOf(os.Exit)},
	})
	return i
}

func (m *modulo) limpiar(err error) string {
	t := reLinea.ReplaceAllString(err.Error(), "")
	return strings.ReplaceAll(t, m.nombre+"/", "./")
}

// ---------- go build y go run ----------

// Un programa construido: el código que necesita, con una primera línea que dice quién lo corre.
type programa struct {
	Programa string            `json:"programa"`
	Version  string            `json:"version"`
	GOOS     string            `json:"goos"`
	GOARCH   string            `json:"goarch"`
	Archivos map[string]string `json:"archivos"`
}

const cabecera = "#!/usr/local/bin/go ejecutar\n"

var (
	reVersion  = regexp.MustCompile(`-X[ =]'?main\.version=([^\s']+)`)
	reVarVer   = regexp.MustCompile(`(?m)^(\s*var version\s*=\s*)"[^"]*"`)
	arqConoce  = []string{"386", "amd64", "arm", "arm64"}
	reNombreGo = regexp.MustCompile(`(?m)^func (Test[A-Z0-9_]\w*)\(`)
)

func (m *modulo) paquete(destino, ldflags string) (*programa, int) {
	codigo, err := m.fuentes(false)
	if err != nil {
		return nil, mal(1, "%v", err)
	}
	dir, _ := filepath.Abs(destino)
	rel, err := filepath.Rel(m.raiz, dir)
	if err != nil || strings.HasPrefix(rel, "..") || !existe(dir) {
		return nil, mal(1, "go: no encuentro la carpeta %s", destino)
	}
	prefijo := path.Join("gp/src", m.nombre, rel)
	var principales []string
	for n := range codigo {
		if path.Dir(n) == prefijo {
			principales = append(principales, n)
		}
	}
	if len(principales) != 1 || !strings.Contains(string(codigo[principales[0]].Data), "package main") {
		return nil, mal(1, "go: %s debe tener un solo archivo .go con «package main»", destino)
	}
	p := &programa{Programa: principales[0], GOOS: "linux", GOARCH: "386", Archivos: map[string]string{}}
	if a := os.Getenv("GOARCH"); a != "" {
		p.GOARCH = a
	}
	conocida := false
	for _, a := range arqConoce {
		conocida = conocida || a == p.GOARCH
	}
	if !conocida {
		return nil, mal(2, "go: no conozco la arquitectura GOARCH=%s. Prueba con %s", p.GOARCH, strings.Join(arqConoce, ", "))
	}
	if v := reVersion.FindStringSubmatch(ldflags); v != nil {
		codigo[p.Programa].Data = reVarVer.ReplaceAll(codigo[p.Programa].Data, []byte(`${1}`+strconv.Quote(v[1])))
	}
	if v := regexp.MustCompile(`(?m)^\s*var version\s*=\s*"([^"]*)"`).FindSubmatch(codigo[p.Programa].Data); v != nil {
		p.Version = string(v[1])
	}
	for n, f := range codigo {
		p.Archivos[n] = string(f.Data)
	}
	if _, err := interprete(codigo).CompilePath(p.Programa); err != nil {
		return nil, mal(1, "%s", m.limpiar(err))
	}
	return p, 0
}

func (m *modulo) construir(args []string) int {
	salida, ldflags, destino := "", "", ""
	for i := 0; i < len(args); i++ {
		switch a := args[i]; {
		case a == "-o" && i+1 < len(args):
			i++
			salida = args[i]
		case a == "-ldflags" && i+1 < len(args):
			i++
			ldflags = args[i]
		case strings.HasPrefix(a, "-ldflags="):
			ldflags = a[9:]
		case strings.HasPrefix(a, "-"): // -trimpath, -v…: aquí no cambian nada
		default:
			destino = a
		}
	}
	if destino == "" {
		return mal(2, "go: di qué carpeta hay que construir, por ejemplo: go build -o dist/tienda ./cmd/tienda")
	}
	p, codigo := m.paquete(destino, ldflags)
	if codigo != 0 {
		return codigo
	}
	if salida == "" {
		salida = filepath.Base(destino)
	}
	b, _ := json.Marshal(p)
	if err := os.MkdirAll(filepath.Dir(salida), 0o755); err != nil {
		return mal(1, "go: %v", err)
	}
	if err := os.WriteFile(salida, append([]byte(cabecera), append(b, '\n')...), 0o755); err != nil {
		return mal(1, "go: %v", err)
	}
	return 0
}

func leerPrograma(archivo string) (*programa, error) {
	b, err := os.ReadFile(archivo)
	if err != nil {
		return nil, err
	}
	p := &programa{}
	if !strings.HasPrefix(string(b), cabecera) || json.Unmarshal(b[len(cabecera):], p) != nil {
		return nil, fmt.Errorf("%s no es un programa hecho con go build", archivo)
	}
	return p, nil
}

func ejecutar(archivo string) int {
	p, err := leerPrograma(archivo)
	if err != nil {
		return mal(126, "%v", err)
	}
	if p.GOARCH != "386" {
		fmt.Fprintf(os.Stderr, "%s: cannot execute binary file: Exec format error (es para %s y esta máquina es 386)\n", archivo, p.GOARCH)
		return 126
	}
	return p.correr(os.Args[2:])
}

func (p *programa) correr(args []string) int {
	codigo := fstest.MapFS{}
	for n, t := range p.Archivos {
		codigo[n] = &fstest.MapFile{Data: []byte(t)}
	}
	os.Args = args
	if _, err := interprete(codigo).EvalPath(p.Programa); err != nil {
		var pa interp.Panic
		if errors.As(err, &pa) {
			fmt.Fprintln(os.Stderr, "panic:", pa.Value)
			return 2
		}
		fmt.Fprintln(os.Stderr, reLinea.ReplaceAllString(err.Error(), ""))
		return 1
	}
	return 0
}

// ---------- go test ----------

func (m *modulo) probar(args []string) int {
	detalle, filtro := false, regexp.MustCompile("")
	for i := 0; i < len(args); i++ {
		if args[i] == "-v" {
			detalle = true
		} else if args[i] == "-run" && i+1 < len(args) {
			i++
			r, err := regexp.Compile(args[i])
			if err != nil {
				return mal(2, "go: -run %s no es una expresión válida", args[i])
			}
			filtro = r
		}
	}
	codigo, err := m.fuentes(true)
	if err != nil {
		return mal(1, "%v", err)
	}
	dirs, conPruebas := map[string]bool{}, map[string]bool{}
	for n := range codigo {
		d := strings.TrimPrefix(path.Dir(n), "gp/src/")
		if d != m.nombre && !strings.HasPrefix(d, m.nombre+"/") {
			continue
		}
		dirs[d] = true
		conPruebas[d] = conPruebas[d] || strings.HasSuffix(n, "_test.go")
	}
	orden := make([]string, 0, len(dirs))
	for d := range dirs {
		orden = append(orden, d)
	}
	sort.Strings(orden)
	falla := false
	for _, d := range orden {
		if !conPruebas[d] {
			fmt.Printf("?   \t%s\t[no test files]\n", d)
			continue
		}
		t0 := time.Now()
		i := interprete(codigo)
		if err := i.EvalTest(d); err != nil {
			fmt.Printf("# %s\n%s\nFAIL\t%s [build failed]\n", d, m.limpiar(err), d)
			falla = true
			continue
		}
		simbolo := i.Symbols(d)[d]
		bien, corridas := true, 0
		for _, n := range nombresDePruebas(codigo, d) {
			f, ok := simbolo[n].Interface().(func(*T))
			if !ok || !filtro.MatchString(n) {
				continue
			}
			corridas++
			t := &T{nombre: n, detalle: detalle}
			bien = t.correr(f) && bien
		}
		if corridas == 0 {
			fmt.Println("testing: warning: no tests to run")
		}
		tarda := time.Since(t0).Seconds()
		if bien {
			fmt.Printf("ok  \t%s\t%.3fs\n", d, tarda)
		} else {
			fmt.Printf("FAIL\nFAIL\t%s\t%.3fs\n", d, tarda)
			falla = true
		}
	}
	if falla {
		fmt.Println("FAIL")
		return 1
	}
	return 0
}

// En el orden en que están escritas.
func nombresDePruebas(codigo fstest.MapFS, dir string) []string {
	var archivos, nombres []string
	for n := range codigo {
		if strings.HasSuffix(n, "_test.go") && path.Dir(n) == "gp/src/"+dir {
			archivos = append(archivos, n)
		}
	}
	sort.Strings(archivos)
	for _, a := range archivos {
		for _, r := range reNombreGo.FindAllSubmatch(codigo[a].Data, -1) {
			nombres = append(nombres, string(r[1]))
		}
	}
	return nombres
}

// ---------- Copiar carpetas ----------

func copiar(de, a string, saltar func(rel string) bool) error {
	return filepath.WalkDir(de, func(ruta string, e fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(de, ruta)
		if saltar != nil && rel != "." && saltar(rel) {
			if e.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		destino := filepath.Join(a, rel)
		if e.IsDir() {
			return os.MkdirAll(destino, 0o755)
		}
		if !e.Type().IsRegular() {
			return nil
		}
		return copiarArchivo(ruta, destino)
	})
}
func copiarArchivo(de, a string) error {
	b, err := os.ReadFile(de)
	if err != nil {
		return err
	}
	i, err := os.Stat(de)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(a), 0o755); err != nil {
		return err
	}
	if err := os.WriteFile(a, b, i.Mode().Perm()); err != nil {
		return err
	}
	return os.Chmod(a, i.Mode().Perm())
}
