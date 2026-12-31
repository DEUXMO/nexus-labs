package web

import (
	"context"
	"net/http"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

type pageData struct {
	Title       string
	Description string
	Rutas       []Route
	Primera     Route
	Portada     *vistaPortada // solo en la portada

	Usuario *cuentas.Usuario // nil si no hay sesión
	Nav     string           // enlace de la cabecera sin sesión: "entrar" o "crear-cuenta"
	Pagina  string           // dirección de la pantalla de cuenta abierta, para marcarla en la cabecera

	// Formularios de cuenta
	Form      formCuenta
	Errores   cuentas.ErroresCampo
	Aviso     string
	Bloqueado bool

	// Inicio personal
	Bienvenida  bool
	Resumen     progreso.Resumen
	Inicio      vistaInicio
	AulaAbierta bool

	// Aula (pantalla del reto)
	Aula *vistaAula

	// Prueba sin cuenta: nil si está apagada o ya hay sesión
	Prueba       *vistaPrueba
	PruebaPasada string // el inicio dice si lo hecho sin cuenta quedó en ella

	// Página de una ruta
	Ruta    *vistaRuta
	Candado *vistaBloqueado // el nivel aún no está abierto

	// Mi cuenta
	Cuenta *vistaCuenta

	// Guía rápida (/guia)
	Guia        *vistaGuia
	GuiaAbierta bool // la pone render: el enlace de la cabecera y del pie

	// Constancias (/constancias/…, /verificar/…): una de las dos, o ninguna si el folio no se puede confirmar
	Constancia *vistaConstancia
	Pendiente  *pistaRuta

	// Traer el avance de la versión anterior (/cuenta/traer-progreso); el inicio lo ofrece con AvisoTraslado
	Traslado      *vistaTraslado
	AvisoTraslado bool

	// Portafolio público (/u/…): nil si no se puede ver
	Portafolio       *vistaPortafolio
	PaginaPortafolio bool

	// Entrar con Google: el botón, el aviso si no se pudo y la pantalla que pide la contraseña para vincular
	GoogleDisponible bool
	GoogleFallo      string
	VincularCorreo   string

	// Página de error 500
	Fallo *vistaFallo

	// Panel de administración
	Admin *vistaAdmin

	// Recuperar la contraseña
	CorreoUsado         bool // Crear cuenta: ese correo ya tiene cuenta
	RecuperarDisponible bool // muestra «¿Olvidaste tu contraseña?» en Entrar
	Recuperar           vistaRecuperar
	ClaveNueva          bool // el inicio confirma que se guardó la contraseña nueva
}

type formCuenta struct {
	Nombre string
	Correo string
}

// vistaPortada es lo que la portada enseña de la primera ruta.
type vistaPortada struct {
	Partes   []parteRuta
	Abiertas int              // cuántas rutas se pueden practicar hoy
	Base     []opcionLenguaje // lenguajes que comparten los niveles de la ruta
	Propias  []opcionLenguaje // y los que tienen los suyos
	PyJs     bool             // se ofrecen Python y JavaScript, que comparten niveles
	Muestra  string           // en cuál está el ejemplo de arriba: py o js
}

func (s *Server) handleHome(w http.ResponseWriter, r *http.Request) {
	u, _ := s.usuario(r)
	if u != nil {
		w.Header().Set("Cache-Control", "private, no-store")
	}
	rutas := s.rutas()
	portada := &vistaPortada{Muestra: "py"}
	for _, r := range rutas {
		if r.Status == "abierta" {
			portada.Abiertas++
		}
	}
	if c := s.curso(rutas[0].Slug); c != nil {
		niveles, _ := calcularRuta(c, nil)
		portada.Partes = calcularPartes(c, niveles, 0, "nuevo")
		if rutaActivaEn(s.ajustes.Estado(), c.Slug) {
			portada.Base, portada.Propias = repartir(opcionesParaCurso(c))
			py, js := c.BuscarLenguaje("py") != nil, c.BuscarLenguaje("js") != nil
			portada.PyJs = py && js
			if js && !py {
				portada.Muestra = "js"
			}
		}
	}
	s.render(w, http.StatusOK, "home", pageData{
		Usuario:     u,
		Prueba:      s.vistaDePrueba(r),
		Nav:         "entrar",
		Title:       "Aprende a programar desde cero | NEXUS LABS",
		Description: "Academia para aprender a programar desde cero, escribiendo tus propios programas en el navegador.",
		Rutas:       rutas,
		Primera:     rutas[0],
		Portada:     portada,
	})
}

func (s *Server) handleNotFound(w http.ResponseWriter, r *http.Request) {
	u, _ := s.usuario(r)
	if u != nil {
		w.Header().Set("Cache-Control", "private, no-store")
	}
	s.render(w, http.StatusNotFound, "notfound", pageData{
		Usuario:     u,
		Primera:     s.rutas()[0],
		Nav:         "entrar",
		Title:       "Página no encontrada | NEXUS LABS",
		Description: "Esta dirección no existe.",
	})
}

// /healthz: el proceso está vivo. No toca la base de datos (se consulta a menudo).
// X-Version dice qué commit está publicado: el despliegue espera a ver el suyo.
func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	if s.version != "" {
		w.Header().Set("X-Version", s.version)
	}
	_, _ = w.Write([]byte("ok\n"))
}

// /readyz: el servidor puede atender alumnos (la base de datos responde).
func (s *Server) handleReady(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	if s.db == nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = w.Write([]byte("sin base de datos configurada\n"))
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if err := s.db.Ping(ctx); err != nil {
		s.log.Warn("readyz", "err", err)
		w.WriteHeader(http.StatusServiceUnavailable)
		_, _ = w.Write([]byte("la base de datos no responde\n"))
		return
	}
	_, _ = w.Write([]byte("listo\n"))
}
