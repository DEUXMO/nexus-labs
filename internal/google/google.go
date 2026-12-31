// Package google pide a Google quién es el alumno (OpenID Connect con PKCE).
//
// Solo se pide el nombre y el correo verificado. El resultado llega de servidor a servidor, por HTTPS y
// con la clave secreta, así que la especificación permite no comprobar la firma del id_token: se
// comprueba quién lo emite, para quién, cuándo caduca y que responde a esta petición (nonce).
package google

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const (
	urlAutorizar = "https://accounts.google.com/o/oauth2/v2/auth"
	urlCanje     = "https://oauth2.googleapis.com/token"
	margenReloj  = time.Minute
)

// ErrSinVerificar: Google no garantiza que el correo sea de esa persona.
var ErrSinVerificar = errors.New("google: el correo no está verificado")

// Identidad es lo que se guarda de la cuenta de Google.
type Identidad struct {
	Sujeto string // identificador fijo de la cuenta en Google
	Correo string // verificado
	Nombre string
}

// Peticion son los datos de un intento de entrar. El navegador los guarda hasta que Google responde.
type Peticion struct {
	Estado      string // vuelve en la dirección: demuestra que la respuesta es de este navegador
	Nonce       string // vuelve dentro del id_token
	Verificador string // PKCE: sin él, un código robado no sirve
}

// Proveedor es Google, o el de prueba fuera de producción.
type Proveedor interface {
	// URL es la dirección a la que va el alumno; al terminar, Google lo manda a retorno.
	URL(p Peticion, retorno string) string
	// Canjear cambia el código de la respuesta por la identidad.
	Canjear(ctx context.Context, codigo string, p Peticion, retorno string) (Identidad, error)
}

// Cliente habla con Google.
type Cliente struct {
	ID, Secreto string
	HTTP        *http.Client // nil: uno con límite de tiempo
	Canje       string       // vacío: el de Google (las pruebas ponen el suyo)
	Ahora       func() time.Time
}

// Reto es el resumen del verificador que viaja en la dirección (PKCE, S256).
func Reto(verificador string) string {
	h := sha256.Sum256([]byte(verificador))
	return base64.RawURLEncoding.EncodeToString(h[:])
}

func (c Cliente) URL(p Peticion, retorno string) string {
	return urlAutorizar + "?" + url.Values{
		"client_id":             {c.ID},
		"redirect_uri":          {retorno},
		"response_type":         {"code"},
		"scope":                 {"openid email profile"},
		"state":                 {p.Estado},
		"nonce":                 {p.Nonce},
		"code_challenge":        {Reto(p.Verificador)},
		"code_challenge_method": {"S256"},
		"prompt":                {"select_account"}, // en un equipo compartido no entra solo con la cuenta de otro
	}.Encode()
}

func (c Cliente) Canjear(ctx context.Context, codigo string, p Peticion, retorno string) (Identidad, error) {
	cliente, destino, ahora := c.HTTP, c.Canje, c.Ahora
	if cliente == nil {
		cliente = &http.Client{Timeout: 10 * time.Second}
	}
	if destino == "" {
		destino = urlCanje
	}
	if ahora == nil {
		ahora = time.Now
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, destino, strings.NewReader(url.Values{
		"client_id":     {c.ID},
		"client_secret": {c.Secreto},
		"code":          {codigo},
		"code_verifier": {p.Verificador},
		"grant_type":    {"authorization_code"},
		"redirect_uri":  {retorno},
	}.Encode()))
	if err != nil {
		return Identidad{}, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := cliente.Do(req)
	if err != nil {
		return Identidad{}, fmt.Errorf("google: canjear el código: %w", err)
	}
	defer func() { _ = res.Body.Close() }()
	var r struct {
		IDToken string `json:"id_token"`
		Error   string `json:"error"` // «invalid_grant», «redirect_uri_mismatch»…: sin datos del alumno
	}
	err = json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&r)
	if res.StatusCode != http.StatusOK {
		return Identidad{}, fmt.Errorf("google: canjear el código: %d %.60q", res.StatusCode, r.Error)
	}
	if err != nil {
		return Identidad{}, fmt.Errorf("google: respuesta ilegible: %w", err)
	}
	return leerToken(r.IDToken, c.ID, p.Nonce, ahora())
}

func leerToken(token, cliente, nonce string, ahora time.Time) (Identidad, error) {
	partes := strings.Split(token, ".")
	if len(partes) != 3 {
		return Identidad{}, errors.New("google: falta el id_token")
	}
	b, err := base64.RawURLEncoding.DecodeString(partes[1])
	if err != nil {
		return Identidad{}, errors.New("google: id_token ilegible")
	}
	var t struct {
		Emisor     string `json:"iss"`
		Para       string `json:"aud"`
		Caduca     int64  `json:"exp"`
		Nonce      string `json:"nonce"`
		Sujeto     string `json:"sub"`
		Correo     string `json:"email"`
		Verificado bool   `json:"email_verified"`
		Nombre     string `json:"name"`
	}
	if err := json.Unmarshal(b, &t); err != nil {
		return Identidad{}, errors.New("google: id_token ilegible")
	}
	switch {
	case t.Emisor != "https://accounts.google.com" && t.Emisor != "accounts.google.com":
		return Identidad{}, errors.New("google: el id_token es de otro emisor")
	case t.Para != cliente:
		return Identidad{}, errors.New("google: el id_token es para otra aplicación")
	case ahora.After(time.Unix(t.Caduca, 0).Add(margenReloj)):
		return Identidad{}, errors.New("google: el id_token caducó")
	case nonce == "" || subtle.ConstantTimeCompare([]byte(t.Nonce), []byte(nonce)) != 1:
		return Identidad{}, errors.New("google: el id_token no responde a esta petición")
	case t.Sujeto == "":
		return Identidad{}, errors.New("google: el id_token no dice de quién es")
	case !t.Verificado || t.Correo == "":
		return Identidad{}, ErrSinVerificar
	}
	return Identidad{Sujeto: t.Sujeto, Correo: t.Correo, Nombre: t.Nombre}, nil
}
