package main

import (
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const (
	casa      = "/home/alumno"
	alumno    = 1000
	corre     = "/run/nube"     // lo que está vivo ahora
	paquetes  = "/srv/paquetes" // versiones publicadas de la tienda
	registros = "/var/log/nube" // un archivo por servicio y el del proxy
	ajusteP   = "/etc/nexus/proxy.json"
)

func mal(codigo int, formato string, a ...any) int {
	fmt.Fprintf(os.Stderr, "✕ "+formato+"\n", a...)
	return codigo
}

// Decimales con coma, como en el resto de la academia.
func dec(n float64, cifras int) string {
	return strings.Replace(strconv.FormatFloat(n, 'f', cifras, 64), ".", ",", 1)
}
func segundos(d time.Duration) string { return dec(d.Seconds(), 1) + " s" }

func plural(n int, uno, varios string) string {
	if n == 1 {
		return "1 " + uno
	}
	return strconv.Itoa(n) + " " + varios
}

func leerJSON(archivo string, destino any) error {
	b, err := os.ReadFile(archivo)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, destino)
}

// Escribe de un golpe (nadie lee medio archivo) y, si corre con sudo, deja lo de la carpeta personal a nombre del alumno.
func escribirJSON(archivo string, v any) error {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return escribir(archivo, append(b, '\n'), 0o644)
}
func escribir(archivo string, b []byte, modo os.FileMode) error {
	tmp := archivo + ".tmp" + strconv.Itoa(os.Getpid())
	if err := os.WriteFile(tmp, b, modo); err != nil {
		return err
	}
	if abs, _ := filepath.Abs(archivo); os.Getuid() == 0 && strings.HasPrefix(abs, casa) {
		os.Chown(tmp, alumno, alumno)
	}
	return os.Rename(tmp, archivo)
}
func carpeta(dir string) error {
	err := os.MkdirAll(dir, 0o755)
	if abs, _ := filepath.Abs(dir); os.Getuid() == 0 && strings.HasPrefix(abs, casa) {
		os.Chown(dir, alumno, alumno)
	}
	return err
}

func existe(ruta string) bool { _, err := os.Stat(ruta); return err == nil }

// Separa «--clave valor», «--clave=valor» y lo demás.
func opciones(args []string, conValor ...string) (map[string]string, []string) {
	op := map[string]string{}
	var resto []string
	for i := 0; i < len(args); i++ {
		a := args[i]
		if !strings.HasPrefix(a, "--") {
			resto = append(resto, a)
			continue
		}
		clave, valor, hay := strings.Cut(a[2:], "=")
		if !hay {
			for _, c := range conValor {
				if c == clave && i+1 < len(args) {
					i++
					valor = args[i]
				}
			}
		}
		op[clave] = valor
	}
	return op, resto
}

// La página guarda en ediciones/N lo que se escribe en la pestaña Archivos y teclea esta orden: así el cambio queda en el
// historial, en su sitio, y se repite al volver al reto.
func ordenGuardar(args []string) int {
	if len(args) != 2 {
		return mal(2, "Uso: nexus-guardar ARCHIVO NÚMERO (lo escribe la pestaña Archivos)")
	}
	b, err := os.ReadFile("/var/lib/nexus/ediciones/" + filepath.Base(args[1]))
	if err != nil {
		return mal(1, "No encuentro lo que escribiste en la pestaña Archivos. Guárdalo otra vez.")
	}
	destino := filepath.Join(casa, args[0])
	modo := os.FileMode(0o644)
	if i, err := os.Stat(destino); err == nil {
		modo = i.Mode().Perm()
	} else if strings.HasSuffix(destino, ".sh") {
		modo = 0o755
	}
	os.MkdirAll(filepath.Dir(destino), 0o755)
	if err := os.WriteFile(destino, b, modo); err != nil {
		return mal(1, "No se pudo guardar %s: %v", args[0], err)
	}
	os.Chmod(destino, modo)
	fmt.Printf("✓ %s guardado (%s)\n", args[0], plural(strings.Count(string(b), "\n"), "línea", "líneas"))
	return 0
}

func git(args ...string) string {
	b, _ := exec.Command("/usr/bin/git", args...).Output()
	return strings.TrimSpace(string(b))
}
