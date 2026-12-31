package ajustes

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/db"
)

func siempre(Estado) error { return nil }

// probarAlmacen corre las mismas reglas contra memoria y contra PostgreSQL.
func probarAlmacen(t *testing.T, a Almacen, usuario string) {
	ctx := context.Background()
	ahora := time.Date(2026, 12, 25, 9, 0, 0, 0, time.UTC)
	s := &Servicio{A: a, Ahora: func() time.Time { return ahora }}
	if e := s.Estado(); len(e) != 0 {
		t.Fatalf("sin tocar nada: %v", e)
	}
	cambiar := func(clave string, activo bool, permitir func(Estado) error) error {
		ahora = ahora.Add(time.Second)
		return s.Cambiar(ctx, Cambio{QuienID: usuario, Quien: "Ana", Clave: clave, Activo: activo}, permitir)
	}
	if err := cambiar("ruta:web", false, siempre); err != nil {
		t.Fatal(err)
	}
	if err := cambiar("lenguaje:programacion/lua", true, func(e Estado) error {
		if v, hay := e["ruta:web"]; v || !hay {
			t.Errorf("permitir no ve lo guardado: %v", e)
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	if err := cambiar("ruta:web", true, siempre); err != nil {
		t.Fatal(err)
	}
	// Lo que no se permite, o ya estaba así, no se guarda ni se anota.
	no := errors.New("no")
	if err := cambiar("ruta:git", false, func(Estado) error { return no }); !errors.Is(err, no) {
		t.Errorf("sin permiso: %v", err)
	}
	if err := cambiar("ruta:web", true, func(Estado) error { return ErrSinCambio }); err != nil {
		t.Errorf("ya estaba así: %v", err)
	}
	leido, err := a.Leer(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range []Estado{leido, s.Estado()} {
		if len(e) != 2 || !e["ruta:web"] || !e["lenguaje:programacion/lua"] {
			t.Errorf("estado: %v", e)
		}
	}
	h, err := s.Actividad(ctx, "", 2)
	if err != nil || len(h) != 2 || h[0].Clave != "ruta:web" || !h[0].Activo || h[1].Clave != "lenguaje:programacion/lua" ||
		h[0].Quien != "Ana" || h[0].QuienID != usuario || !h[0].Cuando.After(h[1].Cuando) {
		t.Errorf("actividad: %+v %v", h, err)
	}
	if h, _ := s.Actividad(ctx, "", 10); len(h) != 3 {
		t.Errorf("deben ser 3 líneas: %+v", h)
	}
	// Un cambio de rol se anota sin tocar los ajustes, y el registro se filtra por tipo.
	ahora = ahora.Add(time.Second)
	if err := s.Anotar(ctx, Cambio{QuienID: usuario, Quien: "Ana", Clave: "cuenta:administrador", Activo: true, Sobre: "Leo"}); err != nil {
		t.Fatal(err)
	}
	if h, err := s.Actividad(ctx, "cuenta:", 10); err != nil || len(h) != 1 || h[0].Sobre != "Leo" || !h[0].Activo {
		t.Errorf("registro de cuentas: %+v %v", h, err)
	}
	if h, _ := s.Actividad(ctx, "ruta:", 10); len(h) != 2 {
		t.Errorf("registro de rutas: %+v", h)
	}
	if e, _ := a.Leer(ctx); len(e) != 2 {
		t.Errorf("anotar cambió los ajustes: %v", e)
	}
}

func TestMemoria(t *testing.T) { probarAlmacen(t, NuevaMemoria(), "u1") }

func TestPostgres(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("define TEST_DATABASE_URL para probar con PostgreSQL")
	}
	ctx := context.Background()
	pool, err := db.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	if _, err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	const correo = "ajustes@prueba.local"
	borrar := func() {
		for _, q := range []string{`DELETE FROM site_visibility`, `DELETE FROM admin_activity`, `DELETE FROM users WHERE email = '` + correo + `'`} {
			if _, err := pool.Exec(ctx, q); err != nil {
				t.Error(err)
			}
		}
	}
	borrar()
	t.Cleanup(borrar)
	var id string
	if err := pool.QueryRow(ctx,
		`INSERT INTO users (email, display_name, password_hash) VALUES ($1, 'Ana', 'x') RETURNING id::text`, correo).Scan(&id); err != nil {
		t.Fatal(err)
	}
	a := Postgres{Pool: pool}
	probarAlmacen(t, a, id)

	// La tabla admite el candado de los niveles (migración 0010) y sigue rechazando lo que no conoce.
	for clave, vale := range map[string]bool{"candado:todas": true, "candado:web": true, "candado:": false, "candado:web/py": false, "otra:web": false} {
		if _, err := pool.Exec(ctx, `INSERT INTO site_visibility (key, enabled) VALUES ($1, true)`, clave); (err == nil) != vale {
			t.Errorf("clave %q: %v", clave, err)
		}
		if _, err := pool.Exec(ctx, `DELETE FROM site_visibility WHERE key = $1`, clave); err != nil {
			t.Fatal(err)
		}
	}

	// Dos administradores apagan a la vez las dos últimas cosas encendidas: solo uno puede.
	s := NuevoServicio(a)
	ultima := errors.New("es la última")
	var espera sync.WaitGroup
	errores := make(chan error, 2)
	for _, clave := range []string{"ruta:web", "lenguaje:programacion/lua"} {
		espera.Go(func() {
			errores <- s.Cambiar(ctx, Cambio{QuienID: id, Quien: "Ana", Clave: clave}, func(e Estado) error {
				time.Sleep(50 * time.Millisecond)
				encendidas := 0
				for _, v := range e {
					if v {
						encendidas++
					}
				}
				if encendidas < 2 {
					return ultima
				}
				return nil
			})
		})
	}
	espera.Wait()
	if uno, otro := <-errores, <-errores; (uno == nil) == (otro == nil) || (!errors.Is(uno, ultima) && !errors.Is(otro, ultima)) {
		t.Errorf("a la vez: %v / %v", uno, otro)
	}

	// Una clave con otra forma no entra, y no deja una línea suelta en el registro.
	antes, _ := s.Actividad(ctx, "", 100)
	if err := s.Cambiar(ctx, Cambio{QuienID: id, Quien: "Ana", Clave: "ruta:'; --"}, siempre); err == nil {
		t.Error("una clave inválida no debe guardarse")
	}
	if despues, _ := s.Actividad(ctx, "", 100); len(despues) != len(antes) {
		t.Errorf("línea suelta en el registro: %d, eran %d", len(despues), len(antes))
	}

	// Si se borra la cuenta, el registro conserva el nombre.
	if _, err := pool.Exec(ctx, `DELETE FROM users WHERE id = $1::uuid`, id); err != nil {
		t.Fatal(err)
	}
	if h, err := s.Actividad(ctx, "", 1); err != nil || len(h) != 1 || h[0].Quien != "Ana" || h[0].QuienID != "" {
		t.Errorf("tras borrar la cuenta: %+v %v", h, err)
	}
}

// almacenLento deja decidir cuándo falla y cuánto tarda la lectura.
type almacenLento struct {
	*Memoria
	mu       sync.Mutex
	falla    bool
	lecturas int
	alLeer   func()
}

func (a *almacenLento) Leer(ctx context.Context) (Estado, error) {
	a.mu.Lock()
	falla, alLeer := a.falla, a.alLeer
	a.lecturas++
	a.mu.Unlock()
	e, err := a.Memoria.Leer(ctx)
	if alLeer != nil {
		alLeer()
	}
	if falla {
		return nil, errors.New("la base no responde")
	}
	return e, err
}

func (a *almacenLento) veces() int {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.lecturas
}

// Con la base caída se sigue con lo último que se supo, y no se la consulta en cada visita.
func TestEstadoConLaBaseCaida(t *testing.T) {
	ctx := context.Background()
	a := &almacenLento{Memoria: NuevaMemoria(), falla: true}
	var mu sync.Mutex
	ahora := time.Date(2026, 12, 25, 9, 0, 0, 0, time.UTC)
	s := &Servicio{A: a, Ahora: func() time.Time { mu.Lock(); defer mu.Unlock(); return ahora }}
	pasar := func(d time.Duration) { mu.Lock(); ahora = ahora.Add(d); mu.Unlock() }

	for range 5 {
		if e := s.Estado(); len(e) != 0 {
			t.Fatalf("sin base: %v", e)
		}
	}
	if a.veces() != 1 {
		t.Errorf("consultó %d veces en el mismo momento", a.veces())
	}
	a.mu.Lock()
	a.falla = false
	a.mu.Unlock()
	if err := a.Memoria.Cambiar(ctx, Cambio{Clave: "ruta:web", Activo: false}, siempre); err != nil {
		t.Fatal(err)
	}
	pasar(vigencia + time.Second)
	if v, hay := s.Estado()["ruta:web"]; v || !hay {
		t.Error("al volver la base debe leer lo guardado")
	}

	// Cambia otra copia del servidor: se ve al renovar, sin hacer esperar a la visita.
	if err := a.Memoria.Cambiar(ctx, Cambio{Clave: "ruta:web", Activo: true}, siempre); err != nil {
		t.Fatal(err)
	}
	pasar(vigencia + time.Second)
	s.Estado()
	for i := 0; !s.Estado()["ruta:web"]; i++ {
		if i > 200 {
			t.Fatal("el cambio de otra copia no llega")
		}
		time.Sleep(5 * time.Millisecond)
	}
	a.mu.Lock()
	a.falla = true
	a.mu.Unlock()
	if err := s.Cargar(ctx); err == nil || !s.Estado()["ruta:web"] {
		t.Errorf("si la base cae se conserva lo último: %v %v", err, s.Estado())
	}
}

// Una lectura que empezó antes de un cambio propio no lo pisa al terminar después.
func TestUnaLecturaViejaNoPisaElCambio(t *testing.T) {
	ctx := context.Background()
	a := &almacenLento{Memoria: NuevaMemoria()}
	s := NuevoServicio(a)
	a.alLeer = func() {
		a.alLeer = nil
		if err := s.Cambiar(ctx, Cambio{Clave: "ruta:web", Activo: false}, siempre); err != nil {
			t.Error(err)
		}
	}
	if err := s.Cargar(ctx); err != nil {
		t.Fatal(err)
	}
	if _, hay := s.Estado()["ruta:web"]; !hay {
		t.Error("se perdió el cambio")
	}
}
