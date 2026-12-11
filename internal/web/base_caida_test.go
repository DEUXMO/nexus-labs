package web

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/flags"
	"github.com/DEUXMO/nexus-labs/internal/progreso"
)

// progresoRoto: la base del progreso deja de responder en la operación que diga falla.
type progresoRoto struct {
	*progreso.Memoria
	falla *string
}

func (p progresoRoto) Lenguaje(ctx context.Context, u, c string) (string, error) {
	if *p.falla == "lenguaje" {
		return "", errBase
	}
	return p.Memoria.Lenguaje(ctx, u, c)
}

func (p progresoRoto) GuardarLenguaje(ctx context.Context, u, c, l string, cuando time.Time) error {
	if *p.falla == "guardar" {
		return errBase
	}
	return p.Memoria.GuardarLenguaje(ctx, u, c, l, cuando)
}

func (p progresoRoto) Completados(ctx context.Context, u, prefijo string) ([]string, error) {
	if *p.falla == "completados" {
		return nil, errBase
	}
	return p.Memoria.Completados(ctx, u, prefijo)
}

// cuentasRotas: la base falla al guardar la contraseña nueva.
type cuentasRotas struct{ *cuentas.Memoria }

func (cuentasRotas) CambiarClave(context.Context, string, string, []byte, time.Time) error {
	return errors.New("la base no responde")
}

// Si la base falla, el alumno ve un error 500 y nada queda a medias.
func TestLenguajeYCuentaConBaseCaida(t *testing.T) {
	falla := ""
	s, err := New(Options{
		Logger:   slog.New(slog.NewTextHandler(io.Discard, nil)),
		Flags:    flags.Parse("aula,entorno-programacion"),
		Progreso: progreso.NuevoServicio(progresoRoto{progreso.NuevaMemoria(), &falla}),
		Cuentas:  cuentas.NuevoServicio(cuentasRotas{cuentas.NuevaMemoria()}),
	})
	if err != nil {
		t.Fatal(err)
	}
	n := &navegador{t: t, h: s.Handler()}
	n.entrarComoAna()
	n.escoger("py")
	n.post("/aula/programacion/LOG-1.1.1/completado", url.Values{"codigo": {"print(1)"}})

	casos := []struct {
		falla, metodo, ruta string
		campos              url.Values
	}{
		{"lenguaje", "GET", "/aula/programacion", nil},
		{"lenguaje", "GET", "/cuenta", nil},
		{"lenguaje", "POST", "/cuenta/clave", url.Values{}},
		{"completados", "GET", "/cuenta", nil},
		{"lenguaje", "POST", "/rutas/programacion/lenguaje", url.Values{"lenguaje": {"js"}}},
		{"completados", "POST", "/rutas/programacion/lenguaje", url.Values{"lenguaje": {"js"}}},
		{"guardar", "POST", "/rutas/programacion/lenguaje", url.Values{"lenguaje": {"py"}}},
		{"", "POST", "/cuenta/clave", url.Values{"clave-actual": {"una frase larga"}, "clave": {"otra frase muy larga"}}},
	}
	for _, c := range casos {
		falla = c.falla
		var res *http.Response
		if c.metodo == "GET" {
			res, _ = n.get(c.ruta)
		} else {
			res, _ = n.post(c.ruta, c.campos)
		}
		if res.StatusCode != http.StatusInternalServerError {
			t.Errorf("%s %s con fallo %q: %d, se esperaba 500", c.metodo, c.ruta, c.falla, res.StatusCode)
		}
	}
	falla = ""

	// Con un reto hecho ya no se cambia de lenguaje: vuelve a la página del curso.
	res, _ := n.post("/rutas/programacion/lenguaje", url.Values{"lenguaje": {"js"}})
	if res.StatusCode != http.StatusSeeOther || res.Header.Get("Location") != "/rutas/programacion#lenguaje" {
		t.Errorf("cambio bloqueado: %d %s", res.StatusCode, res.Header.Get("Location"))
	}
}
