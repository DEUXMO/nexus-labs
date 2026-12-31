package google

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"maps"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

var (
	peticion = Peticion{Estado: "e", Nonce: "n-1", Verificador: "un-verificador-largo"}
	ahora    = time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC)
)

const retorno = "https://sitio.ejemplo/auth/google/callback"

func TestURLDeGoogle(t *testing.T) {
	u, err := url.Parse(Cliente{ID: "cliente-1", Secreto: "no-sale"}.URL(peticion, retorno))
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	if u.Host != "accounts.google.com" || q.Get("redirect_uri") != retorno || q.Get("state") != "e" || q.Get("nonce") != "n-1" ||
		q.Get("code_challenge_method") != "S256" || q.Get("code_challenge") != Reto(peticion.Verificador) || q.Get("scope") != "openid email profile" {
		t.Errorf("dirección: %s", u)
	}
	if strings.Contains(u.String(), "no-sale") || strings.Contains(u.String(), peticion.Verificador) {
		t.Error("la dirección no puede llevar el secreto ni el verificador")
	}
	// Ejemplo del RFC 7636.
	if r := Reto("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"); r != "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM" {
		t.Errorf("reto PKCE: %s", r)
	}
}

func TestCanjear(t *testing.T) {
	bueno := map[string]any{"iss": "https://accounts.google.com", "aud": "cliente-1", "exp": ahora.Add(time.Hour).Unix(), "nonce": "n-1", "sub": "123", "email": "ana@ejemplo.com", "email_verified": true, "name": "Ana Ruiz"}
	con := func(k string, v any) map[string]any { m := maps.Clone(bueno); m[k] = v; return m }
	for _, c := range []struct {
		que   string
		datos map[string]any
		bien  bool
	}{
		{"todo bien", bueno, true},
		{"el otro emisor de Google", con("iss", "accounts.google.com"), true},
		{"otro emisor", con("iss", "https://malo.ejemplo"), false},
		{"otra aplicación", con("aud", "cliente-2"), false},
		{"caducado", con("exp", ahora.Add(-time.Hour).Unix()), false},
		{"otro nonce", con("nonce", "n-2"), false},
		{"sin nonce", con("nonce", ""), false},
		{"sin sujeto", con("sub", ""), false},
		{"sin verificar", con("email_verified", false), false},
		{"sin correo", con("email", ""), false},
	} {
		g := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.PostFormValue("code") != "c-1" || r.PostFormValue("code_verifier") != peticion.Verificador || r.PostFormValue("client_secret") != "s" || r.PostFormValue("redirect_uri") != retorno {
				t.Errorf("%s: petición %v", c.que, r.PostForm)
			}
			b, _ := json.Marshal(c.datos)
			_ = json.NewEncoder(w).Encode(map[string]string{"id_token": "e30." + base64.RawURLEncoding.EncodeToString(b) + ".firma"})
		}))
		q, err := Cliente{ID: "cliente-1", Secreto: "s", Canje: g.URL, Ahora: func() time.Time { return ahora }}.Canjear(context.Background(), "c-1", peticion, retorno)
		if (err == nil) != c.bien || (c.bien && q != Identidad{"123", "ana@ejemplo.com", "Ana Ruiz"}) {
			t.Errorf("%s: %+v %v", c.que, q, err)
		}
		if strings.HasPrefix(c.que, "sin verificar") && !errors.Is(err, ErrSinVerificar) {
			t.Errorf("%s: %v", c.que, err)
		}
		g.Close()
	}
}

func TestCanjearRespuestasRotas(t *testing.T) {
	for _, c := range []struct {
		estado int
		cuerpo string
		dice   string
	}{
		{400, `{"error":"invalid_grant"}`, "invalid_grant"}, {502, `<html>`, "502"}, {200, `<html>`, "ilegible"},
		{200, `{}`, "falta"}, {200, `{"id_token":"a.%%.c"}`, "ilegible"}, {200, `{"id_token":"a.bm8.c"}`, "ilegible"},
	} {
		g := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(c.estado)
			_, _ = w.Write([]byte(c.cuerpo))
		}))
		_, err := Cliente{ID: "x", Canje: g.URL}.Canjear(context.Background(), "c", peticion, retorno)
		if err == nil || !strings.Contains(err.Error(), c.dice) {
			t.Errorf("%s: %v", c.cuerpo, err)
		}
		g.Close()
		if _, err := (Cliente{Canje: g.URL}).Canjear(context.Background(), "c", peticion, retorno); err == nil {
			t.Error("con el servidor apagado debe fallar")
		}
	}
}

func TestGoogleDePrueba(t *testing.T) {
	var g Prueba
	if u := g.URL(peticion, retorno); !strings.HasPrefix(u, RutaPrueba+"?") {
		t.Error(u)
	}
	ana := Identidad{"1", "ana@ejemplo.com", "Ana"}
	c := g.Emitir(ana, "n-1", Reto(peticion.Verificador))
	if q, err := g.Canjear(context.Background(), c, peticion, ""); err != nil || q != ana {
		t.Errorf("%+v %v", q, err)
	}
	if _, err := g.Canjear(context.Background(), c, peticion, ""); err == nil {
		t.Error("el código es de un solo uso")
	}
	c = g.Emitir(ana, "n-1", Reto("otro"))
	if _, err := g.Canjear(context.Background(), c, peticion, ""); err == nil {
		t.Error("sin el verificador, el código no sirve")
	}
}
