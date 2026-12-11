// Package correo envía los correos de la app (por ahora, solo el de recuperar la contraseña).
//
// Render, en su plan gratis, bloquea la salida por los puertos de correo clásicos (SMTP). Por eso
// en producción se envía por la conexión web (HTTPS) de Brevo. En local y en CI se usa un Buzon
// de prueba que guarda los correos en memoria y no envía nada a nadie.
package correo

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sync"
	"time"
)

// Mensaje es un correo listo para enviar.
type Mensaje struct {
	Para   string
	Nombre string
	Asunto string
	Texto  string // versión sin formato (la leen todos los programas de correo)
	HTML   string
}

// Enviador entrega un Mensaje.
type Enviador interface {
	Enviar(ctx context.Context, m Mensaje) error
}

// URLBrevo es la dirección de la API de Brevo para correos sueltos (transaccionales).
const URLBrevo = "https://api.brevo.com/v3/smtp/email"

// Brevo envía por la API web de Brevo. Clave es secreta: llega por la variable BREVO_API_KEY.
type Brevo struct {
	Clave           string
	Remitente       string // correo verificado en Brevo como remitente
	NombreRemitente string
	URL             string // vacío: URLBrevo (las pruebas ponen un servidor falso)
	Cliente         *http.Client
}

type brevoPersona struct {
	Email string `json:"email"`
	Name  string `json:"name,omitempty"`
}

type brevoPeticion struct {
	Sender      brevoPersona   `json:"sender"`
	To          []brevoPersona `json:"to"`
	Subject     string         `json:"subject"`
	HTMLContent string         `json:"htmlContent"`
	TextContent string         `json:"textContent"`
}

// Enviar hace la petición a Brevo. Nunca escribe la clave en los registros ni en los errores.
func (b Brevo) Enviar(ctx context.Context, m Mensaje) error {
	cuerpo, err := json.Marshal(brevoPeticion{
		Sender:      brevoPersona{Email: b.Remitente, Name: b.NombreRemitente},
		To:          []brevoPersona{{Email: m.Para, Name: m.Nombre}},
		Subject:     m.Asunto,
		HTMLContent: m.HTML,
		TextContent: m.Texto,
	})
	if err != nil {
		return err
	}
	url := b.URL
	if url == "" {
		url = URLBrevo
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(cuerpo))
	if err != nil {
		return err
	}
	req.Header.Set("api-key", b.Clave)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	cliente := b.Cliente
	if cliente == nil {
		cliente = &http.Client{Timeout: 15 * time.Second}
	}
	res, err := cliente.Do(req)
	if err != nil {
		return fmt.Errorf("brevo: %w", err)
	}
	defer res.Body.Close()
	if res.StatusCode/100 != 2 {
		// El cuerpo de error de Brevo explica el motivo (remitente sin verificar, clave mala...).
		detalle, _ := io.ReadAll(io.LimitReader(res.Body, 512))
		return fmt.Errorf("brevo respondió %d: %s", res.StatusCode, bytes.TrimSpace(detalle))
	}
	_, _ = io.Copy(io.Discard, res.Body)
	return nil
}

// Buzon guarda los correos en memoria. Solo para local y CI: no envía nada.
type Buzon struct {
	mu       sync.Mutex
	mensajes []Mensaje
}

// Enviar guarda el mensaje.
func (b *Buzon) Enviar(_ context.Context, m Mensaje) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.mensajes = append(b.mensajes, m)
	return nil
}

// ErrSinCorreos indica que el buzón no tiene ningún correo para esa dirección.
var ErrSinCorreos = errors.New("no hay correos para esa dirección")

// Ultimo devuelve el último correo enviado a una dirección.
func (b *Buzon) Ultimo(para string) (Mensaje, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for i := len(b.mensajes) - 1; i >= 0; i-- {
		if b.mensajes[i].Para == para {
			return b.mensajes[i], nil
		}
	}
	return Mensaje{}, ErrSinCorreos
}

// Cuantos dice cuántos correos recibió una dirección.
func (b *Buzon) Cuantos(para string) int {
	b.mu.Lock()
	defer b.mu.Unlock()
	n := 0
	for _, m := range b.mensajes {
		if m.Para == para {
			n++
		}
	}
	return n
}
