package web

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/contenido"
	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/portafolio"
)

func completo(alias, accion string) url.Values {
	return url.Values{"alias": {alias}, "titular": {"Backend y Linux"}, "radar": {"si"}, "constancias": {"si"}, "proyectos": {"si"}, "racha": {"si"}, "accion": {accion}}
}

func TestPortafolio(t *testing.T) {
	n := navegadorConFlags(t, "aula,entorno-git,constancias,portafolio-publico")
	n.entrarComoAna()
	fuera := &navegador{t: t, h: n.h}
	cursos, err := contenido.Cargar()
	if err != nil {
		t.Fatal(err)
	}
	_, body := n.get("/cuenta")
	contiene(t, "cuenta nueva", body, true, "Mi portafolio público", "Publicar mi portafolio", "activa su enlace en Mis constancias")
	contiene(t, "cuenta nueva", body, false, "Volver a privado", "Copiar enlace")

	_, nada := fuera.get("/u/no-hay-nadie")
	noSeVe := func(caso, alias string) {
		t.Helper()
		if res, body := fuera.get("/u/" + alias); res.StatusCode != http.StatusNotFound || body != nada {
			t.Errorf("%s: responde %d o algo distinto de un alias que no existe", caso, res.StatusCode)
		}
	}
	guardar := func(v url.Values, destino string) {
		t.Helper()
		if res, _ := n.post("/cuenta/portafolio", v); res.Header.Get("Location") != destino {
			t.Fatalf("guardar: %d %q", res.StatusCode, res.Header.Get("Location"))
		}
	}
	guardar(completo("ana-dev", "guardar"), "/cuenta?portafolio=guardado#portafolio")
	noSeVe("sin publicar", "ana-dev")
	guardar(completo("ana-dev", "publicar"), "/cuenta?portafolio=publicado#portafolio")
	_, body = n.get("/cuenta?portafolio=publicado")
	contiene(t, "cuenta publicada", body, true, "/u/ana-dev", "Volver a privado", "puede ver tu portafolio")

	res, body := fuera.get("/u/Ana-Dev")
	contiene(t, "recién publicado", body, true, ">Ana</h1>", "@ana-dev", "Backend y Linux", "está empezando", "Avance por ruta", "0 días", "Proyectos terminados")
	contiene(t, "recién publicado", body, false, "ana@correo.com", "Cambiar qué enseñas", "Constancias verificables")
	if res.StatusCode != http.StatusOK || res.Header.Get("X-Robots-Tag") != "noindex" || res.Header.Get("Cache-Control") != "private, no-store" {
		t.Errorf("cabeceras: %d %v", res.StatusCode, res.Header)
	}

	// Con una ruta terminada salen el proyecto y, si el alumno activó su enlace, la constancia.
	n.completarCurso("git", cursos["git"], 0)
	n.get("/cuenta") // emite la constancia
	_, body = fuera.get("/u/ana-dev")
	contiene(t, "constancias privadas", body, true, "Proyecto final", "05 · Git", "1 día<")
	contiene(t, "constancias privadas", body, false, "/verificar/")
	n.post("/cuenta/constancias", url.Values{"publicas": {"si"}})
	_, body = fuera.get("/u/ana-dev")
	contiene(t, "constancias públicas", body, true, "/verificar/NL-")
	_, body = n.get("/u/ana-dev")
	contiene(t, "la mira su dueña", body, true, "Cambiar qué enseñas")

	// Lo que no marca no sale. El alias anterior deja de servir.
	guardar(url.Values{"alias": {"ana-2"}}, "/cuenta?portafolio=guardado#portafolio")
	noSeVe("alias anterior", "ana-dev")
	_, body = fuera.get("/u/ana-2")
	contiene(t, "sin bloques", body, true, ">Ana</h1>")
	contiene(t, "sin bloques", body, false, "Racha", " XP", "radar-dibujo", "/verificar/", "Proyectos terminados", "Backend y Linux")

	n.post("/cuenta/portafolio/privado", url.Values{})
	noSeVe("privado", "ana-2")
	_, body = n.get("/cuenta?portafolio=privado")
	contiene(t, "cuenta privada", body, true, "Listo: tu portafolio es privado", `value="ana-2"`)
}

func TestPortafolioErrores(t *testing.T) {
	n := navegadorConFlags(t, "aula,portafolio-publico")
	for _, ruta := range []string{"/cuenta/portafolio", "/cuenta/portafolio/privado"} {
		if res, _ := n.post(ruta, completo("ana-dev", "publicar")); res.Header.Get("Location") != "/entrar" {
			t.Errorf("%s sin sesión: %d", ruta, res.StatusCode)
		}
	}
	n.entrarComoAna()
	n.post("/cuenta/portafolio", completo("ana-dev", "publicar"))

	otro := &navegador{t: t, h: n.h}
	otro.post("/crear-cuenta", url.Values{"nombre": {"Beto"}, "correo": {"beto@correo.com"}, "clave": {"una frase larga"}})
	res, body := otro.post("/cuenta/portafolio", completo("ana-dev", "publicar"))
	if res.StatusCode != http.StatusUnprocessableEntity {
		t.Errorf("alias ocupado: %d", res.StatusCode)
	}
	contiene(t, "alias ocupado", body, true, "Ese alias ya está en uso", `data-alias="ana-dev-dev"`, `value="Backend y Linux"`, "Publicar mi portafolio")
	mal := completo("admin", "publicar")
	mal.Set("titular", "yo@correo.com")
	_, body = otro.post("/cuenta/portafolio", mal)
	contiene(t, "campos que no valen", body, true, "está reservado", "No pongas correos")
	if res, _ := otro.post("/cuenta/portafolio", url.Values{"alias": {strings.Repeat("x", 1<<20)}}); res.StatusCode != http.StatusRequestEntityTooLarge {
		t.Errorf("formulario enorme: %d", res.StatusCode)
	}
}

func TestPortafolioApagado(t *testing.T) {
	n := navegadorConFlags(t, "aula")
	n.entrarComoAna()
	if res, _ := n.post("/cuenta/portafolio", completo("ana-dev", "publicar")); res.StatusCode != http.StatusNotFound {
		t.Errorf("guardar: %d", res.StatusCode)
	}
	res, body := n.get("/u/ana-dev")
	if res.StatusCode != http.StatusNotFound {
		t.Errorf("/u: %d", res.StatusCode)
	}
	contiene(t, "apagado", body, true, "Este portafolio no está disponible")
	_, body = n.get("/cuenta")
	contiene(t, "cuenta", body, false, "Mi portafolio", "portafolio.css")
}

// portafoliosRotos falla en la operación que se le diga.
type portafoliosRotos struct {
	portafolio.Almacen
	falla string
}

func (a *portafoliosRotos) error(operacion string) error {
	if a.falla == operacion {
		return errors.New("clave-interna: la base no responde")
	}
	return nil
}

func (a *portafoliosRotos) DeUsuario(ctx context.Context, id string) (portafolio.Portafolio, error) {
	if err := a.error("leer"); err != nil {
		return portafolio.Portafolio{}, err
	}
	return a.Almacen.DeUsuario(ctx, id)
}

func (a *portafoliosRotos) PorAlias(ctx context.Context, alias string) (portafolio.Portafolio, error) {
	if err := a.error("buscar"); err != nil {
		return portafolio.Portafolio{}, err
	}
	return a.Almacen.PorAlias(ctx, alias)
}

func (a *portafoliosRotos) Guardar(ctx context.Context, p portafolio.Portafolio) error {
	if err := a.error("guardar"); err != nil {
		return err
	}
	return a.Almacen.Guardar(ctx, p)
}

func (a *portafoliosRotos) Privado(ctx context.Context, id string, cuando time.Time) error {
	if err := a.error("privado"); err != nil {
		return err
	}
	return a.Almacen.Privado(ctx, id, cuando)
}

func (a *portafoliosRotos) Ocultar(ctx context.Context, alias string, oculto bool) (portafolio.Portafolio, error) {
	if err := a.error("ocultar"); err != nil {
		return portafolio.Portafolio{}, err
	}
	return a.Almacen.Ocultar(ctx, alias, oculto)
}

func (a *portafoliosRotos) Listar(ctx context.Context) ([]portafolio.Portafolio, error) {
	if err := a.error("listar"); err != nil {
		return nil, err
	}
	return a.Almacen.Listar(ctx)
}

// El administrador oculta y restaura; queda anotado y no se ve ningún correo. Si la base falla, se dice sin detalles.
func TestPortafoliosEnElPanel(t *testing.T) {
	roto := &portafoliosRotos{Almacen: portafolio.NuevaMemoria()}
	svc := cuentas.NuevoServicio(cuentas.NuevaMemoria()).ConAdmins([]string{"admin@nexus.local"})
	s, err := New(Options{Flags: flags.Parse("aula,portafolio-publico"), Cuentas: svc, Portafolios: portafolio.NuevoServicio(roto)})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	n.post("/cuenta/portafolio", completo("ana-dev", "publicar"))
	if res, _ := n.get("/admin/portafolios"); res.StatusCode != http.StatusForbidden {
		t.Errorf("un estudiante no entra: %d", res.StatusCode)
	}
	if res, _ := n.post("/admin/portafolios/ana-dev", url.Values{"oculto": {"si"}}); res.StatusCode != http.StatusForbidden {
		t.Errorf("un estudiante no oculta: %d", res.StatusCode)
	}
	jefe := &navegador{t: t, h: n.h}
	jefe.cookie, _ = entrarComoAdmin(t, s, svc, "Jefe")

	_, body := jefe.get("/admin/portafolios")
	contiene(t, "panel", body, true, "/u/ana-dev", "Backend y Linux", "Públicos (1)", "Ocultar enlace")
	contiene(t, "panel", body, false, "ana@correo.com")
	if res, _ := jefe.post("/admin/portafolios/ana-dev", url.Values{"oculto": {"si"}}); res.Header.Get("Location") != "/admin/portafolios?aviso=oculto" {
		t.Errorf("ocultar: %d", res.StatusCode)
	}
	if res, _ := n.get("/u/ana-dev"); res.StatusCode != http.StatusNotFound {
		t.Errorf("oculto se ve: %d", res.StatusCode)
	}
	_, body = n.get("/cuenta")
	contiene(t, "su dueña lo sabe", body, true, "Un administrador ocultó tu portafolio")
	_, body = jefe.get("/admin/portafolios?ver=ocultos&aviso=oculto")
	contiene(t, "ocultos", body, true, "/u/ana-dev", "Restaurar", "Portafolio ocultado")
	_, body = jefe.get("/admin/portafolios?ver=publicos")
	contiene(t, "públicos", body, false, "/u/ana-dev")
	jefe.post("/admin/portafolios/ana-dev", url.Values{"oculto": {"no"}})
	if res, _ := n.get("/u/ana-dev"); res.StatusCode != http.StatusOK {
		t.Errorf("restaurado no se ve: %d", res.StatusCode)
	}
	_, body = jefe.get("/admin/portafolios?aviso=restaurado")
	contiene(t, "restaurado", body, true, "Portafolio restaurado.")
	_, body = jefe.get("/admin/cuentas?registro=portafolios")
	contiene(t, "registro", body, true, "ocultó el portafolio <strong>/u/ana-dev", "restauró el portafolio <strong>/u/ana-dev")
	if res, _ := jefe.post("/admin/portafolios/nadie", url.Values{"oculto": {"si"}}); res.StatusCode != http.StatusNotFound {
		t.Errorf("ocultar uno que no existe: %d", res.StatusCode)
	}
	if res, _ := jefe.post("/admin/portafolios/ana-dev", url.Values{"oculto": {strings.Repeat("x", 1<<20)}}); res.StatusCode != http.StatusRequestEntityTooLarge {
		t.Errorf("formulario enorme: %d", res.StatusCode)
	}

	for _, c := range []struct {
		falla, ruta string
		manda       url.Values // nil: solo mirar
		quien       *navegador
	}{
		{"leer", "/cuenta", nil, n},
		{"leer", "/cuenta/portafolio", completo("ana-dev", "guardar"), n},
		{"buscar", "/u/ana-dev", nil, n},
		{"guardar", "/cuenta/portafolio", completo("ana-dev", "guardar"), n},
		{"privado", "/cuenta/portafolio/privado", url.Values{}, n},
		{"listar", "/admin/portafolios", nil, jefe},
		{"ocultar", "/admin/portafolios/ana-dev", url.Values{"oculto": {"si"}}, jefe},
	} {
		roto.falla = c.falla
		res, body := c.quien.get(c.ruta)
		if c.manda != nil {
			res, body = c.quien.post(c.ruta, c.manda)
		}
		if res.StatusCode != http.StatusInternalServerError || strings.Contains(body, "clave-interna") {
			t.Errorf("%s en %s: %d", c.falla, c.ruta, res.StatusCode)
		}
	}
}
