package cuentas

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/DEUXMO/nexus-labs/internal/db"
)

func TestCifrarYComprobar(t *testing.T) {
	h, err := Cifrar("una frase larga")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(h, "$argon2id$v=19$m=19456,t=2,p=1$") {
		t.Errorf("formato inesperado: %s", h)
	}
	if strings.Contains(h, "una frase larga") {
		t.Fatal("el hash no puede contener la contraseña")
	}
	if ok, _ := Comprobar("una frase larga", h); !ok {
		t.Error("la contraseña correcta no coincide")
	}
	if ok, _ := Comprobar("otra frase larga", h); ok {
		t.Error("una contraseña incorrecta coincide")
	}
	h2, _ := Cifrar("una frase larga")
	if h == h2 {
		t.Error("dos hashes de la misma contraseña deben ser distintos (sal aleatoria)")
	}
	if _, err := Comprobar("x", "$bcrypt$roto"); err == nil {
		t.Error("un hash con formato desconocido debe dar error")
	}
}

func TestValidarRegistro(t *testing.T) {
	r := Registro{Nombre: "  Ana   María ", Correo: " Ana@Correo.COM ", Clave: "diez letra"}
	if e := r.Validar(); len(e) != 0 {
		t.Fatalf("registro válido rechazado: %v", e)
	}
	if r.Nombre != "Ana María" || r.Correo != "ana@correo.com" {
		t.Errorf("no se normalizó: %q %q", r.Nombre, r.Correo)
	}
	malos := []struct {
		r     Registro
		campo string
	}{
		{Registro{Nombre: "", Correo: "a@b.co", Clave: "0123456789"}, "nombre"},
		{Registro{Nombre: strings.Repeat("a", 61), Correo: "a@b.co", Clave: "0123456789"}, "nombre"},
		{Registro{Nombre: "Ana", Correo: "ana", Clave: "0123456789"}, "correo"},
		{Registro{Nombre: "Ana", Correo: "ana@correo", Clave: "0123456789"}, "correo"},
		{Registro{Nombre: "Ana", Correo: "Ana <ana@correo.com>", Clave: "0123456789"}, "correo"},
		{Registro{Nombre: "Ana", Correo: "a@b.co", Clave: "corta"}, "clave"},
		{Registro{Nombre: "Ana", Correo: "a@b.co", Clave: strings.Repeat("x", 201)}, "clave"},
	}
	for _, m := range malos {
		e := m.r.Validar()
		if e[m.campo] == "" {
			t.Errorf("%+v debería fallar en %s", m.r, m.campo)
		}
	}
}

// probarAlmacen ejecuta el mismo recorrido contra cualquier Almacen.
func probarAlmacen(t *testing.T, a Almacen) {
	ctx := context.Background()
	ahora := time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)
	s := &Servicio{A: a, Ahora: func() time.Time { return ahora }}

	u, tok, err := s.Registrar(ctx, Registro{Nombre: "Ana", Correo: "ana@correo.com", Clave: "una frase larga"})
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.Registrar(ctx, Registro{Nombre: "Otra", Correo: "ana@correo.com", Clave: "una frase larga"}); !errors.Is(err, ErrCorreoUsado) {
		t.Fatalf("correo repetido: esperaba ErrCorreoUsado, llegó %v", err)
	}
	if got, err := s.Sesion(ctx, tok); err != nil || got.ID != u.ID || got.Nombre != "Ana" {
		t.Fatalf("la sesión recién creada no funciona: %+v %v", got, err)
	}
	if _, err := s.Sesion(ctx, "token-inventado"); !errors.Is(err, ErrSesionInvalida) {
		t.Error("un token inventado no debe abrir sesión")
	}

	// Salir invalida la sesión en el servidor.
	if err := s.Salir(ctx, tok); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Sesion(ctx, tok); !errors.Is(err, ErrSesionInvalida) {
		t.Error("después de Salir la sesión debe dejar de valer")
	}

	// Entrar bien, con el correo escrito distinto.
	_, tok2, err := s.Entrar(ctx, "  ANA@correo.com", "una frase larga")
	if err != nil {
		t.Fatalf("entrar con datos buenos: %v", err)
	}

	// La sesión caduca.
	ahora = ahora.Add(DuracionSesion + time.Second)
	if _, err := s.Sesion(ctx, tok2); !errors.Is(err, ErrSesionInvalida) {
		t.Error("una sesión caducada debe dejar de valer")
	}

	// Freno: 4 fallos dan «no coinciden», el 5.º bloquea, y bloqueado ni la buena entra.
	for i := 1; i < MaxFallos; i++ {
		if _, _, err := s.Entrar(ctx, "ana@correo.com", "mala mala mala"); !errors.Is(err, ErrCredenciales) {
			t.Fatalf("fallo %d: esperaba ErrCredenciales, llegó %v", i, err)
		}
	}
	if _, _, err := s.Entrar(ctx, "ana@correo.com", "mala mala mala"); !errors.Is(err, ErrDemasiados) {
		t.Fatalf("el 5.º fallo debe bloquear, llegó %v", err)
	}
	if _, _, err := s.Entrar(ctx, "ana@correo.com", "una frase larga"); !errors.Is(err, ErrDemasiados) {
		t.Fatal("bloqueado, ni siquiera la contraseña buena debe entrar")
	}
	// Pasados 15 minutos se puede volver a intentar, y acertar limpia el contador.
	ahora = ahora.Add(VentanaFallos + time.Second)
	if _, _, err := s.Entrar(ctx, "ana@correo.com", "una frase larga"); err != nil {
		t.Fatalf("tras la espera debe poder entrar: %v", err)
	}
	if n, _ := a.ContarFallos(ctx, "ana@correo.com", time.Time{}); n != 0 {
		t.Errorf("acertar debe limpiar los fallos, quedan %d", n)
	}

	// Un correo que no existe da el mismo mensaje que una contraseña mala.
	if _, _, err := s.Entrar(ctx, "nadie@correo.com", "una frase larga"); !errors.Is(err, ErrCredenciales) {
		t.Errorf("correo inexistente: esperaba ErrCredenciales, llegó %v", err)
	}

	r, err := s.Resumen(ctx, u.ID)
	if err != nil || r.XP != 0 || r.Racha != 0 {
		t.Errorf("una cuenta nueva empieza con 0 XP y 0 días: %+v %v", r, err)
	}
}

func TestServicioEnMemoria(t *testing.T) { probarAlmacen(t, NuevaMemoria()) }

func TestServicioEnPostgres(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("define TEST_DATABASE_URL para probar con PostgreSQL")
	}
	ctx := context.Background()
	pool, err := db.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close) // se ejecuta después de limpiar (orden inverso)
	if _, err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	limpiar(t, pool)
	t.Cleanup(func() { limpiar(t, pool) })
	probarAlmacen(t, Postgres{Pool: pool})
}

func limpiar(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	if _, err := pool.Exec(context.Background(),
		`DELETE FROM login_failures; DELETE FROM users WHERE email IN ('ana@correo.com', 'nadie@correo.com')`); err != nil {
		t.Fatal(err)
	}
}

func TestRacha(t *testing.T) {
	hoy := time.Date(2026, 12, 10, 9, 0, 0, 0, time.UTC)
	d := func(n int) time.Time { return hoy.AddDate(0, 0, -n) }
	casos := []struct {
		nombre string
		dias   []time.Time
		want   int
	}{
		{"sin retos", nil, 0},
		{"solo hoy", []time.Time{d(0)}, 1},
		{"ayer y anteayer, hoy aún no", []time.Time{d(1), d(2)}, 2},
		{"hueco rompe la racha", []time.Time{d(0), d(1), d(3)}, 2},
		{"hace tres días no cuenta", []time.Time{d(3)}, 0},
		{"varios retos el mismo día", []time.Time{d(0), d(0), d(1)}, 2},
	}
	for _, c := range casos {
		if got := racha(c.dias, hoy); got != c.want {
			t.Errorf("%s: %d, esperaba %d", c.nombre, got, c.want)
		}
	}
	m := NuevaMemoria()
	m.completar("u1", 10, d(0))
	m.completar("u1", 15, d(1))
	r, _ := m.Resumen(context.Background(), "u1", hoy)
	if r.XP != 25 || r.Racha != 2 {
		t.Errorf("resumen en memoria: %+v", r)
	}
}
