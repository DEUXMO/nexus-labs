package progreso

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/DEUXMO/nexus-labs/internal/db"
)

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
}

// probarAlmacen corre las mismas reglas contra memoria y contra PostgreSQL.
func probarAlmacen(t *testing.T, a Almacen, usuario string) {
	ctx := context.Background()
	ahora := time.Date(2026, 12, 10, 9, 0, 0, 0, time.UTC)
	s := &Servicio{A: a, Ahora: func() time.Time { return ahora }}

	if r, err := s.Resumen(ctx, usuario); err != nil || r != (Resumen{}) {
		t.Fatalf("sin retos debe ser 0 y 0: %+v %v", r, err)
	}
	if nuevo, err := s.Completar(ctx, usuario, "LOG-1.1.1"); err != nil || !nuevo {
		t.Fatalf("primer reto: nuevo=%v err=%v", nuevo, err)
	}
	if nuevo, _ := s.Completar(ctx, usuario, "LOG-1.1.1"); nuevo {
		t.Error("repetir un reto no debe contar como nuevo")
	}
	ahora = ahora.Add(24 * time.Hour)
	if _, err := s.Completar(ctx, usuario, "LOG-1.1.2"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Completar(ctx, usuario, "LOG-11.1.1"); err != nil {
		t.Fatal(err)
	}
	r, err := s.Resumen(ctx, usuario)
	if err != nil || r.XP != 3*XPPorReto || r.Racha != 2 {
		t.Errorf("resumen: %+v %v (esperaba 30 XP y 2 días)", r, err)
	}
	hechos, err := s.Completados(ctx, usuario, "LOG-1.")
	if err != nil || len(hechos) != 2 || !hechos["LOG-1.1.1"] || !hechos["LOG-1.1.2"] || hechos["LOG-11.1.1"] {
		t.Errorf("completados de LOG-1: %v %v", hechos, err)
	}
	if otros, _ := s.Completados(ctx, "00000000-0000-0000-0000-000000000000", "LOG-1."); len(otros) != 0 {
		t.Errorf("otro alumno no debe ver este progreso: %v", otros)
	}

	// El historial va del más reciente al más antiguo y conserva la fecha de la primera vez.
	h, err := s.Historial(ctx, usuario)
	if err != nil || len(h) != 3 || h[0].Reto != "LOG-11.1.1" || h[1].Reto != "LOG-1.1.2" || h[2].Reto != "LOG-1.1.1" ||
		!h[0].Cuando.Equal(ahora) || !h[2].Cuando.Equal(ahora.Add(-24*time.Hour)) {
		t.Errorf("historial: %+v %v", h, err)
	}
	if otros, _ := s.Historial(ctx, "00000000-0000-0000-0000-000000000000"); len(otros) != 0 {
		t.Errorf("otro alumno no debe ver este historial: %v", otros)
	}

	// Lenguaje escogido: vacío al principio, se guarda por curso y se puede cambiar.
	if l, err := s.Lenguaje(ctx, usuario, "programacion"); l != "" || err != nil {
		t.Errorf("sin escoger: %q %v", l, err)
	}
	for _, l := range []string{"py", "js", "cob"} {
		if err := s.GuardarLenguaje(ctx, usuario, "programacion", l); err != nil {
			t.Fatal(err)
		}
		if got, err := s.Lenguaje(ctx, usuario, "programacion"); got != l || err != nil {
			t.Errorf("escogido %s: %q %v", l, got, err)
		}
	}
	if l, _ := s.Lenguaje(ctx, usuario, "otro-curso"); l != "" {
		t.Errorf("el lenguaje es de un curso, no de todos: %q", l)
	}
	if l, _ := s.Lenguaje(ctx, "00000000-0000-0000-0000-000000000000", "programacion"); l != "" {
		t.Errorf("otro alumno no hereda el lenguaje: %q", l)
	}
}

// probarTraslados: lo traído de la versión anterior suma una sola vez y queda anotado.
func probarTraslados(t *testing.T, a Almacen, usuario string) {
	ctx := context.Background()
	s := &Servicio{A: a, Ahora: func() time.Time { return time.Date(2027, 1, 5, 9, 0, 0, 0, time.UTC) }}
	antes, err := s.Resumen(ctx, usuario)
	if err != nil {
		t.Fatal(err)
	}
	global, err := s.Traslados(ctx, 3)
	if err != nil {
		t.Fatal(err)
	}
	if u, err := s.UltimoTraslado(ctx, usuario); err != nil || u.Retos() != 0 {
		t.Errorf("sin traer nada: %+v %v", u, err)
	}
	// LOG-1.1.1 ya estaba hecho, y DOCK-1.1.1 viene repetido.
	retos := []string{"LOG-1.1.1", "LOG-2.1.1", "DOCK-1.1.1", "DOCK-1.1.1", "DOCK-1.1.2"}
	tr, err := s.Trasladar(ctx, usuario, retos)
	if err != nil || tr.Programacion != 1 || tr.Docker != 2 || tr.XP() != 3*XPPorReto {
		t.Fatalf("traslado: %+v %v", tr, err)
	}
	if otra, err := s.Trasladar(ctx, usuario, retos); err != nil || otra.Retos() != 0 {
		t.Errorf("repetirlo no suma: %+v %v", otra, err)
	}
	if u, err := s.UltimoTraslado(ctx, usuario); err != nil || u.Retos() != 3 || !u.Cuando.Equal(s.Ahora()) {
		t.Errorf("último: %+v %v", u, err)
	}
	if r, _ := s.Resumen(ctx, usuario); r.XP != antes.XP+3*XPPorReto {
		t.Errorf("XP: %d, antes %d", r.XP, antes.XP)
	}
	h, err := s.Historial(ctx, usuario)
	if err != nil {
		t.Fatal(err)
	}
	for _, x := range h {
		if x.Reto == "LOG-1.1.1" && x.Cuando.Year() != 2026 {
			t.Error("lo ya hecho conserva su fecha")
		}
	}
	r, err := s.Traslados(ctx, 1)
	if err != nil || r.Cuentas != global.Cuentas+1 || r.Retos != global.Retos+3 || len(r.Recientes) != 1 || r.Recientes[0].UsuarioID != usuario {
		t.Errorf("resumen de la academia: %+v %v", r, err)
	}
	if u, _ := s.UltimoTraslado(ctx, "00000000-0000-0000-0000-000000000000"); u.Retos() != 0 {
		t.Errorf("otro alumno no lo ve: %+v", u)
	}
}

func TestMemoria(t *testing.T) {
	m := NuevaMemoria()
	probarAlmacen(t, m, "u1")
	probarTraslados(t, m, "u1")
}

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
	const correo = "progreso@prueba.local"
	borrar := func() { _, _ = pool.Exec(ctx, `DELETE FROM users WHERE email = $1`, correo) }
	borrar()
	t.Cleanup(borrar)
	var id string
	if err := pool.QueryRow(ctx,
		`INSERT INTO users (email, display_name, password_hash) VALUES ($1, 'Prueba', 'x') RETURNING id::text`,
		correo).Scan(&id); err != nil {
		t.Fatal(err)
	}
	probarAlmacen(t, Postgres{Pool: pool}, id)
	probarTraslados(t, Postgres{Pool: pool}, id)
}
