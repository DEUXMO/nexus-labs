package web

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/cuentas"
	"github.com/DEUXMO/nexus-labs/internal/google"
)

const (
	esperaGoogle   = 10 * time.Minute // para volver de Google, y para escribir la contraseña al vincular
	rutaVuelta     = "/auth/google/callback"
	rutaVincular   = "/auth/google/vincular"
	cookieGoogle   = "google"
	cookieVincular = "google-vincular"
	filasGoogle    = 5 // en el panel
)

// googleFallos son los avisos de Entrar y Crear cuenta (?google=…).
var googleFallos = map[string]string{
	"cancelado": "Cancelaste el acceso con Google. No cambió nada: inténtalo de nuevo o usa tu correo.",
	"error":     "No pudimos comprobar tu cuenta de Google. No cambió nada: inténtalo de nuevo o usa tu correo.",
	"correo":    "Google no ha verificado el correo de esa cuenta. Usa otra o crea tu cuenta con tu correo.",
}

// googleDisponible: interruptor encendido y credenciales puestas.
func (s *Server) googleDisponible() bool {
	return s.flags.On("oauth-google") && s.google != nil && s.sitioURL != ""
}

// ponerCookie guarda un dato de ida y vuelta. Con valor vacío lo borra. Es Lax porque se vuelve desde la
// web de Google.
func (s *Server) ponerCookie(w http.ResponseWriter, nombre, valor string) {
	c := &http.Cookie{Name: nombre, Value: valor, Path: "/", MaxAge: int(esperaGoogle / time.Second), HttpOnly: true, Secure: s.production, SameSite: http.SameSiteLaxMode}
	if s.production {
		c.Name = "__Host-" + nombre
	}
	if valor == "" {
		c.MaxAge = -1
	}
	http.SetCookie(w, c)
}

func (s *Server) leerCookie(r *http.Request, nombre string) string {
	if s.production {
		nombre = "__Host-" + nombre
	}
	c, err := r.Cookie(nombre)
	if err != nil {
		return ""
	}
	return c.Value
}

// GET /auth/google: manda al alumno a Google.
func (s *Server) handleGoogle(w http.ResponseWriter, r *http.Request) {
	if !s.googleDisponible() {
		s.handleNotFound(w, r)
		return
	}
	// rand.Text da 26 letras y números (128 bits); el verificador de PKCE pide 43 o más.
	p := google.Peticion{Estado: rand.Text(), Nonce: rand.Text(), Verificador: rand.Text() + rand.Text()}
	s.ponerCookie(w, cookieGoogle, p.Estado+"."+p.Nonce+"."+p.Verificador)
	w.Header().Set("Cache-Control", "no-store")
	http.Redirect(w, r, s.google.URL(p, s.sitioURL+rutaVuelta), http.StatusSeeOther)
}

// GET /auth/google/callback: Google devuelve aquí al alumno, con un código o con un error.
func (s *Server) handleGoogleVuelta(w http.ResponseWriter, r *http.Request) {
	if !s.googleDisponible() {
		s.handleNotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	guardado := strings.Split(s.leerCookie(r, cookieGoogle), ".")
	s.ponerCookie(w, cookieGoogle, "") // sirve para un solo intento
	actual, _ := s.usuario(r)
	falla := func(motivo string) {
		destino := "/entrar"
		if actual != nil {
			destino = "/cuenta"
		}
		http.Redirect(w, r, destino+"?google="+motivo, http.StatusSeeOther)
	}
	q := r.URL.Query()
	if len(guardado) != 3 || subtle.ConstantTimeCompare([]byte(q.Get("state")), []byte(guardado[0])) != 1 {
		falla("error") // caducó, o la respuesta no es de un intento de este navegador
		return
	}
	if q.Get("error") != "" || q.Get("code") == "" {
		falla("cancelado")
		return
	}
	quien, err := s.google.Canjear(r.Context(), q.Get("code"), google.Peticion{Estado: guardado[0], Nonce: guardado[1], Verificador: guardado[2]}, s.sitioURL+rutaVuelta)
	if err != nil {
		if errors.Is(err, google.ErrSinVerificar) {
			falla("correo")
			return
		}
		s.log.Error("entrar con Google", "err", err) // sin el código ni el correo
		falla("error")
		return
	}
	if actual != nil {
		s.conectarGoogle(w, r, *actual, quien)
		return
	}
	u, tok, nueva, err := s.cuentas.EntrarConGoogle(r.Context(), cuentas.CuentaGoogle{Sujeto: quien.Sujeto, Correo: quien.Correo}, quien.Nombre)
	switch {
	case errors.Is(err, cuentas.ErrPideClave):
		s.ponerCookie(w, cookieVincular, s.firmarIdentidad(quien, s.cuentas.Ahora().Add(esperaGoogle)))
		http.Redirect(w, r, rutaVincular, http.StatusSeeOther)
	case err != nil:
		s.errorInterno(w, r, "entrar con Google", err)
	default:
		s.ponerSesion(w, tok)
		if nueva {
			s.irTrasCrear(w, r, u)
			return
		}
		s.irTrasEntrar(w, r, u)
	}
}

// conectarGoogle: «Conectar Google» en Mi cuenta. También pide la contraseña, para que una sesión
// olvidada abierta no sirva para quedarse con la cuenta.
func (s *Server) conectarGoogle(w http.ResponseWriter, r *http.Request, u cuentas.Usuario, quien google.Identidad) {
	g, _, err := s.cuentas.Metodos(r.Context(), u)
	if err != nil {
		s.errorInterno(w, r, "métodos de acceso", err)
		return
	}
	switch {
	case g != nil && g.Sujeto == quien.Sujeto:
		http.Redirect(w, r, "/cuenta?google=conectada", http.StatusSeeOther)
	case g != nil:
		http.Redirect(w, r, "/cuenta?google=usada", http.StatusSeeOther)
	case cuentas.NormalizarCorreo(quien.Correo) != u.Correo:
		http.Redirect(w, r, "/cuenta?google=otro", http.StatusSeeOther)
	default:
		s.ponerCookie(w, cookieVincular, s.firmarIdentidad(quien, s.cuentas.Ahora().Add(esperaGoogle)))
		http.Redirect(w, r, rutaVincular, http.StatusSeeOther)
	}
}

type identidadFirmada struct {
	google.Identidad
	Vence int64
}

// firmarIdentidad guarda en el navegador quién dijo Google que es, sin que se pueda cambiar.
func (s *Server) firmarIdentidad(q google.Identidad, vence time.Time) string {
	b, _ := json.Marshal(identidadFirmada{q, vence.Unix()})
	datos := base64.RawURLEncoding.EncodeToString(b)
	return datos + "." + base64.RawURLEncoding.EncodeToString(s.firma(datos))
}

func (s *Server) firma(datos string) []byte {
	m := hmac.New(sha256.New, s.googleLlave[:])
	m.Write([]byte(datos))
	return m.Sum(nil)
}

// identidadPendiente lee la cookie. ok es false si falta, caducó o no la firmó este servidor.
func (s *Server) identidadPendiente(r *http.Request) (google.Identidad, bool) {
	datos, firma, _ := strings.Cut(s.leerCookie(r, cookieVincular), ".")
	f, err := base64.RawURLEncoding.DecodeString(firma)
	if err != nil || !hmac.Equal(f, s.firma(datos)) {
		return google.Identidad{}, false
	}
	var q identidadFirmada
	b, _ := base64.RawURLEncoding.DecodeString(datos)
	if json.Unmarshal(b, &q) != nil || s.cuentas.Ahora().Unix() >= q.Vence {
		return google.Identidad{}, false
	}
	return q.Identidad, true
}

// GET /auth/google/vincular: ya hay una cuenta con ese correo; se pide su contraseña.
func (s *Server) handleGoogleVincularForm(w http.ResponseWriter, r *http.Request) {
	if q, d, ok := s.datosVincular(w, r); ok {
		d.VincularCorreo = q.Correo
		s.render(w, http.StatusOK, "vincular-google", d)
	}
}

func (s *Server) datosVincular(w http.ResponseWriter, r *http.Request) (google.Identidad, pageData, bool) {
	if !s.googleDisponible() {
		s.handleNotFound(w, r)
		return google.Identidad{}, pageData{}, false
	}
	w.Header().Set("Cache-Control", "private, no-store")
	q, ok := s.identidadPendiente(r)
	if !ok {
		http.Redirect(w, r, "/entrar?google=error", http.StatusSeeOther)
		return q, pageData{}, false
	}
	d := s.datosCuenta(r, "Conecta tu cuenta de Google")
	d.Usuario, _ = s.usuario(r)
	return q, d, true
}

// POST /auth/google/vincular
func (s *Server) handleGoogleVincular(w http.ResponseWriter, r *http.Request) {
	q, d, ok := s.datosVincular(w, r)
	if !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, limiteFormulario)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Formulario demasiado grande.", http.StatusRequestEntityTooLarge)
		return
	}
	d.VincularCorreo = q.Correo
	u, tok, err := s.cuentas.VincularGoogle(r.Context(), r.PostFormValue("clave"), cuentas.CuentaGoogle{Sujeto: q.Sujeto, Correo: q.Correo})
	switch {
	case err == nil:
		s.ponerCookie(w, cookieVincular, "")
		if d.Usuario != nil && d.Usuario.ID == u.ID {
			http.Redirect(w, r, "/cuenta?google=conectada", http.StatusSeeOther) // sigue con su sesión de antes
			return
		}
		s.ponerSesion(w, tok)
		s.irTrasEntrar(w, r, u)
	case errors.Is(err, cuentas.ErrDemasiados):
		d.Bloqueado = true
		d.Aviso = "Has probado muchas veces. Por seguridad, espera 15 minutos antes de volver a intentarlo."
		w.Header().Set("Retry-After", "900")
		s.render(w, http.StatusTooManyRequests, "vincular-google", d)
	case errors.Is(err, cuentas.ErrCredenciales):
		d.Aviso = "Esa no es la contraseña de tu cuenta en NEXUS LABS. Vuelve a intentarlo."
		d.Errores = cuentas.ErroresCampo{"clave": "no coincide"}
		s.render(w, http.StatusUnauthorized, "vincular-google", d)
	case errors.Is(err, cuentas.ErrGoogleUsado): // se vinculó desde otra pestaña
		s.ponerCookie(w, cookieVincular, "")
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
	default:
		s.errorInterno(w, r, "vincular Google", err)
	}
}

// POST /cuenta/google/desvincular. Funciona también con el interruptor apagado.
func (s *Server) handleGoogleDesvincular(w http.ResponseWriter, r *http.Request) {
	u, _ := s.usuario(r)
	if u == nil {
		http.Redirect(w, r, "/entrar", http.StatusSeeOther)
		return
	}
	resultado := "desvinculada"
	if err := s.cuentas.DesvincularGoogle(r.Context(), *u); errors.Is(err, cuentas.ErrSinClave) {
		resultado = "sin-clave"
	} else if err != nil {
		s.errorInterno(w, r, "desvincular Google", err)
		return
	}
	http.Redirect(w, r, "/cuenta?google="+resultado, http.StatusSeeOther)
}

// vistaGoogle es «Métodos de acceso» en Mi cuenta.
type vistaGoogle struct {
	Vinculada    *cuentas.CuentaGoogle
	Fecha        string
	Listo, Fallo string
}

func (s *Server) ponerMetodos(r *http.Request, u *cuentas.Usuario, v *vistaCuenta) error {
	g, conClave, err := s.cuentas.Metodos(r.Context(), *u)
	if err != nil {
		return err
	}
	v.SinClave = !conClave
	if g == nil && !s.googleDisponible() {
		return nil
	}
	v.Google = &vistaGoogle{Vinculada: g}
	if g != nil {
		v.Google.Fecha = fechaCorta(g.VinculadaEn)
	}
	switch q := r.URL.Query().Get("google"); q {
	case "conectada":
		if g != nil {
			v.Google.Listo = "Listo: ya puedes entrar con Google."
		}
	case "desvinculada":
		if g == nil {
			v.Google.Listo = "Desconectamos tu cuenta de Google. Entra con tu correo y tu contraseña."
		}
	case "usada":
		v.Google.Fallo = "Ya tienes otra cuenta de Google conectada. Desvincúlala antes de conectar una nueva."
	case "otro":
		v.Google.Fallo = "Esa cuenta de Google tiene otro correo. Conecta la de " + u.Correo + "."
	case "sin-clave":
		v.Google.Fallo = "Crea primero una contraseña: sin ella no podrías volver a entrar."
	default:
		v.Google.Fallo = googleFallos[q]
	}
	return nil
}

// adminGoogle es el bloque del panel. Las cuentas salen por sus iniciales.
type adminGoogle struct {
	cuentas.ResumenGoogle
	Encendido, Configurado bool
	Retorno                string
	Recientes              []adminVinculo
}

type adminVinculo struct {
	cuentas.VinculoReciente
	Fecha string
}

func (s *Server) googleAdmin(r *http.Request) *adminGoogle {
	res, err := s.cuentas.A.ResumenGoogle(r.Context(), filasGoogle)
	if err != nil {
		s.log.Error("cuentas con Google", "err", err) // el resto del panel sirve igual
		return nil
	}
	v := &adminGoogle{ResumenGoogle: res, Encendido: s.flags.On("oauth-google"), Configurado: s.google != nil}
	if !v.Encendido && res.Con == 0 {
		return nil
	}
	if s.sitioURL != "" {
		v.Retorno = s.sitioURL + rutaVuelta
	}
	for _, x := range res.Recientes {
		v.Recientes = append(v.Recientes, adminVinculo{x, fechaCorta(x.Cuando)})
	}
	return v
}

// GET /pruebas/google: hace de Google fuera de producción. Con ?correo= responde como si esa persona
// hubiera aceptado; sin él, como si hubiera cancelado.
func (s *Server) handleGooglePrueba(w http.ResponseWriter, r *http.Request) {
	g, ok := s.google.(*google.Prueba)
	if s.production || !ok || !s.googleDisponible() {
		s.handleNotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	q := r.URL.Query()
	vuelta := url.Values{"state": {q.Get("state")}}
	if correo := q.Get("correo"); correo != "" {
		sujeto := q.Get("sujeto")
		if sujeto == "" {
			sujeto = "prueba-" + correo
		}
		vuelta.Set("code", g.Emitir(google.Identidad{Sujeto: sujeto, Correo: correo, Nombre: q.Get("nombre")}, q.Get("nonce"), q.Get("reto")))
	} else {
		vuelta.Set("error", "access_denied")
	}
	http.Redirect(w, r, rutaVuelta+"?"+vuelta.Encode(), http.StatusSeeOther)
}
