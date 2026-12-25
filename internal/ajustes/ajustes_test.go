package ajustes

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/DEUXMO/nexus-labs/internal/db"
)

func probar(t *testing.T, a Almacen) {
	ctx := context.Background()
	s := NuevoServicio(a)
	quien := Suceso{Actor: "Admin", Objeto: "Prueba"}
	todos := []string{"uno", "dos", "tres"}
	if err := s.Cargar(ctx); err != nil {
		t.Fatal(err)
	}
	if !s.RutaActiva("prueba") || s.LenguajeActivo("prueba", "uno") || !s.LenguajeNuevo("prueba", "uno") {
		t.Fatal("sin ajustes: las rutas encendidas y los lenguajes nuevos apagados")
	}
	base, err := s.Actividad(ctx, "", 1000)
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"uno", "dos"} {
		if err := s.CambiarLenguaje(ctx, "prueba", id, todos, true, quien); err != nil {
			t.Fatal(err)
		}
	}
	if !s.LenguajeActivo("prueba", "uno") || s.LenguajeNuevo("prueba", "uno") || s.LenguajeActivo("prueba", "tres") {
		t.Fatal("activar un lenguaje solo cambia ese")
	}

	// Apagar los dos a la vez deja siempre uno.
	var wg sync.WaitGroup
	errs := make(chan error, 2)
	for _, id := range []string{"uno", "dos"} {
		wg.Go(func() { errs <- s.CambiarLenguaje(ctx, "prueba", id, todos, false, quien) })
	}
	wg.Wait()
	close(errs)
	ultimos := 0
	for err := range errs {
		if errors.Is(err, ErrUltimoLenguaje) {
			ultimos++
		} else if err != nil {
			t.Fatal(err)
		}
	}
	if ultimos != 1 || s.LenguajeActivo("prueba", "uno") == s.LenguajeActivo("prueba", "dos") {
		t.Fatalf("debe quedar exactamente un lenguaje activo (rechazados: %d)", ultimos)
	}

	// Apagar la ruta no toca los lenguajes. Repetirlo no hace nada ni se anota.
	for range 2 {
		if err := s.CambiarRuta(ctx, "prueba", false, quien); err != nil {
			t.Fatal(err)
		}
	}
	if s.RutaActiva("prueba") || s.LenguajeActivo("prueba", "uno") == s.LenguajeActivo("prueba", "dos") {
		t.Fatal("apagar la ruta conserva el estado de sus lenguajes")
	}
	if err := s.CambiarRuta(ctx, "prueba", true, quien); err != nil || !s.RutaActiva("prueba") {
		t.Fatalf("volver a encender la ruta: %v", err)
	}
	if err := s.Anotar(ctx, Suceso{Actor: "Admin", Tipo: TipoCuentas, Accion: "hizo administrador a", Objeto: "Leo"}); err != nil {
		t.Fatal(err)
	}

	lista, err := s.Actividad(ctx, "", 1000)
	if err != nil || len(lista)-len(base) != 6 {
		t.Fatalf("esperaba 6 sucesos nuevos, hay %d (%v)", len(lista)-len(base), err)
	}
	if u := lista[0]; u.Objeto != "Leo" || u.Actor != "Admin" || u.Cuando.IsZero() || lista[1].Accion != "activó" || lista[2].Accion != "desactivó" {
		t.Fatalf("el más nuevo va primero: %+v", lista[:3])
	}
	if solo, err := s.Actividad(ctx, TipoCuentas, 1); err != nil || len(solo) != 1 || solo[0].Tipo != TipoCuentas {
		t.Fatalf("filtrar por tipo: %+v %v", solo, err)
	}

	// Otra instancia lee lo mismo.
	otra := NuevoServicio(a)
	if err := otra.Cargar(ctx); err != nil || otra.LenguajeActivo("prueba", "uno") != s.LenguajeActivo("prueba", "uno") {
		t.Fatal("los ajustes no quedaron guardados")
	}
}

func TestEnMemoria(t *testing.T) {
	probar(t, NuevaMemoria())
	if s := EnMemoria(); !s.LenguajeActivo("programacion", "nuevo") || s.LenguajeNuevo("programacion", "nuevo") {
		t.Error("sin base de datos se ofrecen todos los lenguajes")
	}
}

func TestEnPostgres(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("define TEST_DATABASE_URL para probar con PostgreSQL")
	}
	ctx := context.Background()
	pool, err := db.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if _, err := db.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	limpiar(t, pool)
	defer limpiar(t, pool)

	// La migración deja encendidos los lenguajes que ya se ofrecían.
	s := NuevoServicio(Postgres{Pool: pool})
	if err := s.Cargar(ctx); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"py", "js", "cob", "asm", "c", "lua", "pro"} {
		if !s.LenguajeActivo("programacion", id) {
			t.Errorf("%s debía seguir encendido", id)
		}
	}
	probar(t, Postgres{Pool: pool})
}

func limpiar(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	if _, err := pool.Exec(context.Background(),
		`DELETE FROM admin_settings WHERE key = 'ruta:prueba' OR key LIKE 'lenguaje:prueba/%'; DELETE FROM admin_activity WHERE target IN ('Prueba', 'Leo')`); err != nil {
		t.Fatal(err)
	}
}
