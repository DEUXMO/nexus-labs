package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"runtime"
	"sort"
	"strings"
	"time"
)

// T es el *testing.T que reciben las pruebas del alumno. El de Go averigua la línea mirando la pila del programa, y dentro
// de un intérprete esa pila no dice nada: aquí la línea llega escrita (conLineas).
type T struct {
	nombre       string
	nivel        int
	detalle      bool
	falla, salta bool
	linea        string
	texto        strings.Builder
	alFinal      []func()
}

func (t *T) correr(f func(*T)) bool {
	sangria := strings.Repeat("    ", t.nivel)
	if t.detalle {
		fmt.Printf("=== RUN   %s\n", t.nombre)
	}
	t0 := time.Now()
	fin := make(chan bool)
	go func() {
		defer func() {
			if r := recover(); r != nil {
				t.falla = true
				fmt.Fprintf(&t.texto, "panic: %v\n", r)
			}
			for i := len(t.alFinal) - 1; i >= 0; i-- {
				t.alFinal[i]()
			}
			fin <- true
		}()
		f(t)
	}()
	<-fin
	estado := "PASS"
	if t.falla {
		estado = "FAIL"
	} else if t.salta {
		estado = "SKIP"
	}
	if t.falla || t.detalle {
		fmt.Printf("%s--- %s: %s (%.2fs)\n", sangria, estado, t.nombre, time.Since(t0).Seconds())
		for _, l := range strings.Split(strings.TrimRight(t.texto.String(), "\n"), "\n") {
			if l != "" {
				fmt.Println(sangria + "    " + l)
			}
		}
	}
	return !t.falla
}

func (t *T) anotar(s string) {
	fmt.Fprintf(&t.texto, "%s: %s\n", t.linea, strings.TrimRight(s, "\n"))
}

// En apunta la línea de la llamada que viene. La añade conLineas; nadie la escribe a mano.
func (t *T) En(linea string) *T { t.linea = linea; return t }

func (t *T) Name() string               { return t.nombre }
func (t *T) Helper()                    {}
func (t *T) Parallel()                  {}
func (t *T) Fail()                      { t.falla = true }
func (t *T) Failed() bool               { return t.falla }
func (t *T) FailNow()                   { t.falla = true; runtime.Goexit() }
func (t *T) Log(a ...any)               { t.anotar(fmt.Sprintln(a...)) }
func (t *T) Logf(f string, a ...any)    { t.anotar(fmt.Sprintf(f, a...)) }
func (t *T) Error(a ...any)             { t.anotar(fmt.Sprintln(a...)); t.Fail() }
func (t *T) Errorf(f string, a ...any)  { t.anotar(fmt.Sprintf(f, a...)); t.Fail() }
func (t *T) Fatal(a ...any)             { t.anotar(fmt.Sprintln(a...)); t.FailNow() }
func (t *T) Fatalf(f string, a ...any)  { t.anotar(fmt.Sprintf(f, a...)); t.FailNow() }
func (t *T) SkipNow()                   { t.salta = true; runtime.Goexit() }
func (t *T) Skip(a ...any)              { t.anotar(fmt.Sprintln(a...)); t.SkipNow() }
func (t *T) Skipf(f string, a ...any)   { t.anotar(fmt.Sprintf(f, a...)); t.SkipNow() }
func (t *T) Cleanup(f func())           { t.alFinal = append(t.alFinal, f) }
func (t *T) Setenv(clave, valor string) { os.Setenv(clave, valor) }
func (t *T) Run(n string, f func(*T)) bool {
	h := &T{nombre: t.nombre + "/" + strings.ReplaceAll(n, " ", "_"), nivel: t.nivel + 1, detalle: t.detalle}
	bien := h.correr(f)
	t.falla = t.falla || !bien
	return bien
}

// Pone .En("archivo_test.go:12") delante de cada aviso de una prueba, sin mover ninguna línea de sitio.
func conLineas(codigo []byte, archivo string) []byte {
	juego := token.NewFileSet()
	arbol, err := parser.ParseFile(juego, archivo, codigo, 0)
	if err != nil {
		return codigo // el intérprete dará el mismo error, con su línea
	}
	tipoT := map[string]bool{"Log": true, "Logf": true, "Error": true, "Errorf": true, "Fatal": true, "Fatalf": true, "Skip": true, "Skipf": true}
	type corte struct {
		donde int
		texto string
	}
	var cortes []corte
	// Solo dentro de una función que recibe t *testing.T.
	var nombres []string
	ast.Inspect(arbol, func(n ast.Node) bool {
		if f, ok := n.(*ast.FuncType); ok && f.Params != nil {
			for _, p := range f.Params.List {
				if e, ok := p.Type.(*ast.StarExpr); ok {
					if s, ok := e.X.(*ast.SelectorExpr); ok && s.Sel.Name == "T" {
						for _, i := range p.Names {
							nombres = append(nombres, i.Name)
						}
					}
				}
			}
		}
		c, ok := n.(*ast.CallExpr)
		if !ok {
			return true
		}
		s, ok := c.Fun.(*ast.SelectorExpr)
		if !ok || !tipoT[s.Sel.Name] {
			return true
		}
		if x, ok := s.X.(*ast.Ident); ok {
			for _, n := range nombres {
				if n == x.Name {
					p := juego.Position(x.End())
					cortes = append(cortes, corte{p.Offset, fmt.Sprintf(".En(%q)", fmt.Sprintf("%s:%d", archivo, p.Line))})
					break
				}
			}
		}
		return true
	})
	sort.Slice(cortes, func(i, j int) bool { return cortes[i].donde > cortes[j].donde })
	t := string(codigo)
	for _, c := range cortes {
		t = t[:c.donde] + c.texto + t[c.donde:]
	}
	return []byte(t)
}
