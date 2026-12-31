package cuentas

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

func probarGoogle(t *testing.T, a Almacen) {
	ctx := context.Background()
	ahora := time.Now().UTC().Truncate(time.Second)
	s := NuevoServicio(a).ConAdmins([]string{"google-ana@correo.com"})
	s.Ahora = func() time.Time { return ahora }
	deAna := CuentaGoogle{Sujeto: "g-ana", Correo: "Google-Ana@Correo.com"}

	// La primera vez crea la cuenta, sin contraseña y sin rol de administrador aunque el correo esté en la lista.
	ana, tok, nueva, err := s.EntrarConGoogle(ctx, deAna, "  Ana   Ruiz ")
	if err != nil || !nueva || ana.Correo != "google-ana@correo.com" || ana.Nombre != "Ana Ruiz" || ana.EsAdmin() {
		t.Fatalf("crear: %+v %v %v", ana, nueva, err)
	}
	if u, err := s.Sesion(ctx, tok); err != nil || u.ID != ana.ID {
		t.Errorf("sesión: %v", err)
	}
	// La segunda entra en la misma, aunque en Google haya cambiado el correo.
	otra, _, nueva, err := s.EntrarConGoogle(ctx, CuentaGoogle{Sujeto: "g-ana", Correo: "ana-nuevo@correo.com"}, "Otro nombre")
	if err != nil || nueva || otra.ID != ana.ID || otra.Nombre != "Ana Ruiz" {
		t.Errorf("volver: %+v %v %v", otra, nueva, err)
	}
	// Sin contraseña no hay ninguna que sirva para entrar, tampoco la vacía.
	for _, c := range []string{"", "una frase larga"} {
		if _, _, err := s.Entrar(ctx, ana.Correo, c); !errors.Is(err, ErrCredenciales) {
			t.Errorf("entrar con %q: %v", c, err)
		}
	}
	if err := s.CambiarClave(ctx, ana, tok, "", "una frase larga"); !errors.Is(err, ErrCredenciales) {
		t.Errorf("cambiar una contraseña que no existe: %v", err)
	}
	// Sin contraseña no se puede desvincular; con ella sí.
	if g, con, err := s.Metodos(ctx, ana); err != nil || con || g == nil || g.Correo != ana.Correo || !g.Registro || !g.VinculadaEn.Equal(ahora) {
		t.Errorf("métodos: %+v %v %v", g, con, err)
	}
	if err := s.DesvincularGoogle(ctx, ana); !errors.Is(err, ErrSinClave) {
		t.Errorf("desvincular sin contraseña: %v", err)
	}
	if err := s.CrearClave(ctx, ana, "roto", "una frase larga"); !errors.Is(err, ErrSesionInvalida) {
		t.Errorf("crear contraseña sin sesión: %v", err)
	}
	if err := s.CrearClave(ctx, ana, tok, "una frase larga"); err != nil {
		t.Fatal(err)
	}
	if err := s.CrearClave(ctx, ana, tok, "otra frase larga"); !errors.Is(err, ErrCredenciales) {
		t.Errorf("ya tenía contraseña: %v", err)
	}
	if err := s.DesvincularGoogle(ctx, ana); err != nil {
		t.Fatal(err)
	}
	if g, con, err := s.Metodos(ctx, ana); g != nil || !con || err != nil {
		t.Errorf("tras desvincular: %+v %v %v", g, con, err)
	}

	// Ahora el correo ya tiene cuenta con contraseña: Google solo no basta.
	if _, tok, _, err := s.EntrarConGoogle(ctx, deAna, "Ana"); !errors.Is(err, ErrPideClave) || tok != "" {
		t.Errorf("debe pedir la contraseña: %v", err)
	}
	if _, _, err := s.VincularGoogle(ctx, "no es la suya", deAna); !errors.Is(err, ErrCredenciales) {
		t.Errorf("vincular con otra contraseña: %v", err)
	}
	if u, _, err := s.VincularGoogle(ctx, "una frase larga", deAna); err != nil || u.ID != ana.ID {
		t.Errorf("vincular: %+v %v", u, err)
	}
	if _, _, err := s.VincularGoogle(ctx, "una frase larga", CuentaGoogle{Sujeto: "g-2", Correo: ana.Correo}); !errors.Is(err, ErrGoogleUsado) {
		t.Errorf("segunda cuenta de Google: %v", err)
	}
	// Mismo freno de intentos que Entrar.
	for i := 1; i <= MaxFallos; i++ {
		_, _, err := s.VincularGoogle(ctx, "no es la suya", deAna)
		if quiere := map[bool]error{true: ErrDemasiados, false: ErrCredenciales}[i == MaxFallos]; !errors.Is(err, quiere) {
			t.Errorf("fallo %d: %v", i, err)
		}
	}
	if _, _, err := s.VincularGoogle(ctx, "una frase larga", deAna); !errors.Is(err, ErrDemasiados) {
		t.Errorf("bloqueado: %v", err)
	}

	// Sin nombre se usa el principio del correo; uno larguísimo se recorta.
	ahora = ahora.Add(time.Minute)
	luis, _, _, err := s.EntrarConGoogle(ctx, CuentaGoogle{Sujeto: "g-luis", Correo: "google-luis@correo.com"}, "")
	if err != nil || luis.Nombre != "google-luis" {
		t.Errorf("sin nombre: %+v %v", luis, err)
	}
	if n := nombreDeGoogle(strings.Repeat("ñ", 90), "x@y.co"); len([]rune(n)) != nombreMaximo {
		t.Errorf("nombre largo: %d", len([]rune(n)))
	}
	if _, _, _, err := s.EntrarConGoogle(ctx, CuentaGoogle{Sujeto: "g-3", Correo: "sin arroba"}, ""); err == nil {
		t.Error("un correo inválido no crea cuenta")
	}
	r, err := a.ResumenGoogle(ctx, 1)
	if err != nil || r.Con != 2 || len(r.Recientes) != 1 || r.Recientes[0].Nombre != "google-luis" || r.Recientes[0].ConClave || !r.Recientes[0].Registro {
		t.Errorf("resumen: %+v %v", r, err)
	}
	if err := a.DesvincularGoogle(ctx, ana.ID); err != nil {
		t.Fatal(err)
	}
	if r2, _ := a.ResumenGoogle(ctx, 5); r2.Con != 1 || r2.Sin != r.Sin+1 {
		t.Errorf("resumen tras desvincular: %+v", r2)
	}
}

type almacenGoogleRoto struct {
	*Memoria
	falla string
}

func (a almacenGoogleRoto) UsuarioPorGoogle(ctx context.Context, s string) (Usuario, error) {
	if a.falla == "buscar" {
		return Usuario{}, errBaseCaida
	}
	return a.Memoria.UsuarioPorGoogle(ctx, s)
}

func (a almacenGoogleRoto) VincularGoogle(ctx context.Context, id string, g CuentaGoogle) error {
	return errBaseCaida
}

func (a almacenGoogleRoto) UsuarioPorCorreo(ctx context.Context, c string) (Usuario, string, error) {
	if a.falla == "correo" {
		return Usuario{}, "", errBaseCaida
	}
	return a.Memoria.UsuarioPorCorreo(ctx, c)
}

func TestGoogleConLaBaseCaida(t *testing.T) {
	ctx := context.Background()
	m := NuevaMemoria()
	ana, tok, err := NuevoServicio(m).Registrar(ctx, Registro{Nombre: "Ana", Correo: "ana@correo.com", Clave: "una frase larga"})
	if err != nil {
		t.Fatal(err)
	}
	g := CuentaGoogle{Sujeto: "g", Correo: "ana@correo.com"}
	if _, _, _, err := NuevoServicio(almacenGoogleRoto{m, "buscar"}).EntrarConGoogle(ctx, g, "Ana"); !errors.Is(err, errBaseCaida) {
		t.Errorf("buscar: %v", err)
	}
	s := NuevoServicio(almacenGoogleRoto{m, "correo"})
	if _, _, err := s.VincularGoogle(ctx, "una frase larga", g); !errors.Is(err, errBaseCaida) {
		t.Errorf("vincular: %v", err)
	}
	if _, _, err := s.Metodos(ctx, ana); !errors.Is(err, errBaseCaida) {
		t.Errorf("métodos: %v", err)
	}
	if err := s.CrearClave(ctx, ana, tok, "una frase larga"); !errors.Is(err, errBaseCaida) {
		t.Errorf("crear contraseña: %v", err)
	}
	if _, _, err := NuevoServicio(almacenGoogleRoto{m, ""}).VincularGoogle(ctx, "una frase larga", g); !errors.Is(err, errBaseCaida) {
		t.Errorf("guardar el vínculo: %v", err)
	}
}
