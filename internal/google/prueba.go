package google

import (
	"context"
	"crypto/rand"
	"errors"
	"net/url"
	"sync"
)

// Prueba hace de Google fuera de producción: la prueba de pantalla dice quién entra sin salir a internet.
type Prueba struct {
	mu      sync.Mutex
	codigos map[string]emitido
}

type emitido struct {
	quien       Identidad
	nonce, reto string
}

// RutaPrueba es la página que sustituye a la de Google.
const RutaPrueba = "/pruebas/google"

func (*Prueba) URL(p Peticion, _ string) string {
	return RutaPrueba + "?" + url.Values{"state": {p.Estado}, "nonce": {p.Nonce}, "reto": {Reto(p.Verificador)}}.Encode()
}

// Emitir da un código de un solo uso para esa identidad.
func (g *Prueba) Emitir(quien Identidad, nonce, reto string) string {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.codigos == nil {
		g.codigos = map[string]emitido{}
	}
	codigo := rand.Text()
	g.codigos[codigo] = emitido{quien, nonce, reto}
	return codigo
}

func (g *Prueba) Canjear(_ context.Context, codigo string, p Peticion, _ string) (Identidad, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	e, ok := g.codigos[codigo]
	delete(g.codigos, codigo)
	if !ok || e.nonce != p.Nonce || e.reto != Reto(p.Verificador) {
		return Identidad{}, errors.New("google de prueba: código inválido")
	}
	return e.quien, nil
}
