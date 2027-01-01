package web

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"path"
)

// Perfiles mínimos de seguridad (CSP) disponibles para los entornos aislados.
const (
	PerfilCSPEstricto   = "estricto"
	PerfilCSPWorkerWasm = "worker-wasm"
	PerfilCSPPreviewWeb = "preview-web"
)

// fichaEntorno describe un entorno descubierto dinámicamente bajo static/entornos/.
type fichaEntorno struct {
	Nombre      string   `json:"nombre"`
	Titulo      string   `json:"titulo"`
	Version     string   `json:"version"`
	Interruptor string   `json:"interruptor"`
	Pagina      string   `json:"pagina"`
	PerfilCSP   string   `json:"perfil_csp"`
	Protocolo   int      `json:"protocolo"`
	PanelPropio bool     `json:"panel_propio,omitempty"`
	Lenguajes   []string `json:"lenguajes"`

	MotorReal *motorReal `json:"motor_real,omitempty"` // solo los entornos que corren el programa de verdad
}

// motorReal es lo que se le cuenta al alumno mientras carga, y al administrador para decidir si lo enciende.
type motorReal struct {
	Nombre   string `json:"nombre"`
	Motor    string `json:"motor"`
	Descarga string `json:"descarga"`
	Memoria  string `json:"memoria"`
	Arranque string `json:"arranque"`
	Alcance  string `json:"alcance"`
	Limites  string `json:"limites"`
	// EnAula dice que el aula enseña cuánto descarga y qué hacer si falla; quien no lo pide lo enseña él mismo (QA).
	EnAula bool `json:"en_aula"`
}

const cspPerfilEstricto = "default-src 'self'; " +
	"script-src 'self'; " +
	"style-src 'self'; " +
	"img-src 'self' data:; " +
	"font-src 'self'; " +
	"connect-src 'none'; " +
	"frame-src 'none'; " +
	"worker-src 'none'; " +
	"object-src 'none'; " +
	"base-uri 'none'; " +
	"form-action 'none'; " +
	"frame-ancestors 'self'"

const cspPerfilPreviewWeb = "default-src 'self'; " +
	"script-src 'self' data:; " +
	"style-src 'self' data:; " +
	"img-src 'self' data: blob:; " +
	"font-src 'self'; " +
	"connect-src 'none'; " +
	"frame-src blob:; " +
	"child-src blob:; " +
	"worker-src 'none'; " +
	"object-src 'none'; " +
	"base-uri 'none'; " +
	"form-action 'none'; " +
	"frame-ancestors 'self'"

// perfilCSPValido indica si el perfil declarado en ficha.json es uno de los 3 permitidos.
func perfilCSPValido(perfil string) bool {
	switch perfil {
	case PerfilCSPEstricto, PerfilCSPWorkerWasm, PerfilCSPPreviewWeb:
		return true
	default:
		return false
	}
}

// cargarEntornos descubre cada entorno en el sistema de archivos estático y valida su ficha.
func cargarEntornos(static fs.FS) (map[string]fichaEntorno, error) {
	entries, err := fs.ReadDir(static, "entornos")
	if err != nil {
		return nil, err
	}
	entornos := make(map[string]fichaEntorno, len(entries))
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		nombre := e.Name()
		ruta := path.Join("entornos", nombre, "ficha.json")
		b, err := fs.ReadFile(static, ruta)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", ruta, err)
		}
		var f fichaEntorno
		if err := json.Unmarshal(b, &f); err != nil {
			return nil, fmt.Errorf("%s: %w", ruta, err)
		}
		if f.Nombre != nombre {
			return nil, fmt.Errorf("%s: el nombre %q no coincide con la carpeta %q", ruta, f.Nombre, nombre)
		}
		if f.Interruptor != "entorno-"+nombre {
			return nil, fmt.Errorf("%s: el interruptor debe ser %q, no %q", ruta, "entorno-"+nombre, f.Interruptor)
		}
		if f.Pagina != "entorno.html" {
			return nil, fmt.Errorf("%s: pagina debe ser \"entorno.html\", no %q", ruta, f.Pagina)
		}
		if _, err := fs.Stat(static, path.Join("entornos", nombre, f.Pagina)); err != nil {
			return nil, fmt.Errorf("%s: no existe la página %q (%w)", ruta, f.Pagina, err)
		}
		if !perfilCSPValido(f.PerfilCSP) {
			return nil, fmt.Errorf("%s: perfil_csp inválido %q", ruta, f.PerfilCSP)
		}
		if f.Protocolo < 0 {
			return nil, fmt.Errorf("%s: protocolo inválido %d", ruta, f.Protocolo)
		}
		entornos[nombre] = f
	}
	return entornos, nil
}

// cspParaPerfil construye la CSP de la caja aislada según el perfil e indica si depende del origen.
// Si el perfil no se reconoce, aplica fail-closed devolviendo el perfil estricto.
func cspParaPerfil(perfil, origen string) (string, bool) {
	switch perfil {
	case PerfilCSPWorkerWasm:
		propio := "'self'"
		if origen != "" {
			propio += " " + origen
		}
		csp := "default-src " + propio + "; " +
			"script-src " + propio + " 'unsafe-eval' 'wasm-unsafe-eval' blob:; " +
			"worker-src blob:; " +
			"style-src 'self'; " +
			"img-src 'self' data:; " +
			"font-src 'self'; " +
			"connect-src " + propio + "; " +
			"frame-src 'none'; " +
			"object-src 'none'; " +
			"base-uri 'none'; " +
			"form-action 'none'; " +
			"frame-ancestors 'self'"
		return csp, true
	case PerfilCSPPreviewWeb:
		return cspPerfilPreviewWeb, false
	default:
		return cspPerfilEstricto, false
	}
}

// entornoURL devuelve la URL con huella del entorno si existe y su interruptor está encendido.
func (s *Server) entornoURL(nombre string) (string, bool) {
	f, ok := s.entornos[nombre]
	if !ok || !s.flags.On(f.Interruptor) {
		return "", false
	}
	return s.entornoURLSinInterruptor(nombre)
}

// entornoURLSinInterruptor devuelve la URL con huella del entorno si existe, esté o no encendido.
// Solo para los prototipos que un administrador prueba con el interruptor apagado (ver aula.go).
func (s *Server) entornoURLSinInterruptor(nombre string) (string, bool) {
	f, ok := s.entornos[nombre]
	if !ok {
		return "", false
	}
	return "/static/entornos/" + f.Nombre + "/" + f.Pagina + "?v=" + s.assetVer, true
}
