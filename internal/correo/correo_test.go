package correo

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// La petición a Brevo lleva la clave en su cabecera, el remitente verificado y el correo en ambos formatos.
func TestBrevoEnvia(t *testing.T) {
	var recibida brevoPeticion
	var clave string
	falso := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		clave = r.Header.Get("api-key")
		_ = json.NewDecoder(r.Body).Decode(&recibida)
		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"messageId":"<1@brevo>"}`))
	}))
	defer falso.Close()
	b := Brevo{Clave: "clave-de-prueba", Remitente: "hola@ejemplo.com", NombreRemitente: "NEXUS LABS", URL: falso.URL}
	m, err := Recuperacion("ana@correo.com", "Ana", "https://sitio/nueva-clave?codigo=abc", 30)
	if err != nil {
		t.Fatal(err)
	}
	if err := b.Enviar(context.Background(), m); err != nil {
		t.Fatal(err)
	}
	if clave != "clave-de-prueba" || recibida.Sender.Email != "hola@ejemplo.com" || recibida.To[0].Email != "ana@correo.com" ||
		recibida.Subject != "Crea tu contraseña nueva de NEXUS LABS" || !strings.Contains(recibida.TextContent, "https://sitio/nueva-clave?codigo=abc") ||
		!strings.Contains(recibida.HTMLContent, `href="https://sitio/nueva-clave?codigo=abc"`) {
		t.Errorf("petición a Brevo: clave=%q %+v", clave, recibida)
	}
}

// Si Brevo rechaza (por ejemplo, remitente sin verificar), el error explica por qué y no incluye la clave.
func TestBrevoError(t *testing.T) {
	falso := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(`{"code":"invalid_parameter","message":"sender is not valid"}`))
	}))
	defer falso.Close()
	err := Brevo{Clave: "secreta-123", Remitente: "x@y.com", URL: falso.URL}.Enviar(context.Background(), Mensaje{Para: "a@b.com"})
	if err == nil || !strings.Contains(err.Error(), "400") || !strings.Contains(err.Error(), "sender is not valid") || strings.Contains(err.Error(), "secreta-123") {
		t.Errorf("error de Brevo: %v", err)
	}
}

// El nombre del alumno se escapa en el HTML: no se puede colar código en el correo.
func TestRecuperacionEscapa(t *testing.T) {
	m, err := Recuperacion("a@b.com", `<b>Ana</b>`, "https://sitio/nueva-clave?codigo=x", 30)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(m.HTML, "<b>Ana</b>") || !strings.Contains(m.HTML, "&lt;b&gt;Ana&lt;/b&gt;") || !strings.Contains(m.Texto, "caduca en 30 minutos") {
		t.Error("el nombre debe ir escapado en el HTML")
	}
}

func TestBuzon(t *testing.T) {
	var b Buzon
	if _, err := b.Ultimo("a@b.com"); err != ErrSinCorreos {
		t.Fatal("buzón vacío")
	}
	_ = b.Enviar(context.Background(), Mensaje{Para: "a@b.com", Asunto: "1"})
	_ = b.Enviar(context.Background(), Mensaje{Para: "c@d.com", Asunto: "2"})
	_ = b.Enviar(context.Background(), Mensaje{Para: "a@b.com", Asunto: "3"})
	if m, _ := b.Ultimo("a@b.com"); m.Asunto != "3" || b.Cuantos("a@b.com") != 2 {
		t.Error("el buzón devuelve el último correo de esa dirección")
	}
}
