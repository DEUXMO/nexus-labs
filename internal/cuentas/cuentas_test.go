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

	probarRecuperacion(t, s, u.ID, &ahora)
	probarCambiarClave(t, s, &ahora)
	probarCambiarNombre(t, s, u.ID)
}

// Cambiar el nombre desde «Mi cuenta»: solo cambia el de esa cuenta.
func probarCambiarNombre(t *testing.T, s *Servicio, id string) {
	t.Helper()
	ctx := context.Background()
	if err := s.CambiarNombre(ctx, id, "Ana Prueba"); err != nil {
		t.Fatalf("cambiar el nombre: %v", err)
	}
	if u, _, err := s.A.UsuarioPorCorreo(ctx, "ana@correo.com"); err != nil || u.Nombre != "Ana Prueba" {
		t.Errorf("nombre guardado: %q %v", u.Nombre, err)
	}
	if err := s.CambiarNombre(ctx, id, ""); err == nil {
		t.Error("un nombre vacío no se guarda")
	}
	if err := s.CambiarNombre(ctx, "00000000-0000-0000-0000-000000000000", "Eva"); !errors.Is(err, ErrUsuarioNoExiste) {
		t.Errorf("cuenta inexistente: %v", err)
	}
}

// Cambiar la contraseña desde «Mi cuenta»: pide la actual con freno de intentos, cierra las demás
// sesiones, conserva la de este dispositivo y anula los enlaces de recuperación pendientes.
// Al llegar aquí la contraseña de Ana es «tercera frase larga» (probarRecuperacion).
func probarCambiarClave(t *testing.T, s *Servicio, ahora *time.Time) {
	t.Helper()
	ctx := context.Background()
	*ahora = ahora.Add(time.Hour)
	ana, esta, err := s.Entrar(ctx, "ana@correo.com", "tercera frase larga")
	if err != nil {
		t.Fatal(err)
	}
	_, otra, _ := s.Entrar(ctx, "ana@correo.com", "tercera frase larga")
	_, enlace, _ := s.PedirRecuperacion(ctx, "ana@correo.com")

	if err := s.CambiarClave(ctx, ana, esta, "no es la actual", "frase nueva de mi cuenta"); !errors.Is(err, ErrCredenciales) {
		t.Errorf("con la actual mal: %v", err)
	}
	if err := s.CambiarClave(ctx, ana, esta, "tercera frase larga", "frase nueva de mi cuenta"); err != nil {
		t.Fatalf("cambiar: %v", err)
	}
	if _, err := s.Sesion(ctx, esta); err != nil {
		t.Error("la sesión de este dispositivo sigue abierta")
	}
	if _, err := s.Sesion(ctx, otra); !errors.Is(err, ErrSesionInvalida) {
		t.Error("las sesiones de los demás dispositivos se cierran")
	}
	if ok, _ := s.EnlaceValido(ctx, enlace); ok {
		t.Error("los enlaces de recuperación pendientes dejan de servir")
	}
	if _, _, err := s.Entrar(ctx, "ana@correo.com", "tercera frase larga"); !errors.Is(err, ErrCredenciales) {
		t.Error("la contraseña vieja ya no sirve")
	}
	if _, _, err := s.Entrar(ctx, "ana@correo.com", "frase nueva de mi cuenta"); err != nil {
		t.Errorf("la nueva sirve: %v", err)
	}
	// Freno: tras MaxFallos intentos con la actual mal, ni la correcta pasa durante la ventana.
	for i := 0; i < MaxFallos; i++ {
		_ = s.CambiarClave(ctx, ana, esta, "mala mala mala", "otra frase cualquiera")
	}
	if err := s.CambiarClave(ctx, ana, esta, "frase nueva de mi cuenta", "otra frase cualquiera"); !errors.Is(err, ErrDemasiados) {
		t.Errorf("tras varios fallos se frena: %v", err)
	}
	if err := s.CambiarClave(ctx, ana, "token-inventado", "x", "otra frase cualquiera"); err == nil {
		t.Error("sin una sesión válida no se cambia nada")
	}
	// Pasado el freno: con un token inventado no se cambia nada, y tampoco si el alumno ya no existe.
	*ahora = ahora.Add(VentanaFallos + time.Minute)
	if err := s.CambiarClave(ctx, ana, "token-inventado", "frase nueva de mi cuenta", "otra frase cualquiera"); !errors.Is(err, ErrSesionInvalida) {
		t.Errorf("token inventado: %v", err)
	}
	fantasma := Usuario{ID: "00000000-0000-0000-0000-000000000000", Correo: ana.Correo}
	if err := s.CambiarClave(ctx, fantasma, esta, "frase nueva de mi cuenta", "otra frase cualquiera"); err == nil {
		t.Error("un alumno que no existe no cambia nada")
	}
}

// almacenCambioRoto: la base falla en un paso concreto de cambiar la contraseña.
type almacenCambioRoto struct {
	*Memoria
	falla string
}

func (a almacenCambioRoto) ContarFallos(ctx context.Context, correo string, desde time.Time) (int, error) {
	if a.falla == "contar" {
		return 0, errBaseCaida
	}
	return a.Memoria.ContarFallos(ctx, correo, desde)
}

func (a almacenCambioRoto) AnotarFallo(ctx context.Context, correo string, cuando time.Time) error {
	if a.falla == "anotar" {
		return errBaseCaida
	}
	return a.Memoria.AnotarFallo(ctx, correo, cuando)
}

func (a almacenCambioRoto) CambiarClave(ctx context.Context, id, hash string, conservar []byte, ahora time.Time) error {
	if a.falla == "cambiar" {
		return errBaseCaida
	}
	return a.Memoria.CambiarClave(ctx, id, hash, conservar, ahora)
}

func TestCambiarClaveConBaseCaida(t *testing.T) {
	ctx := context.Background()
	for _, c := range []struct{ falla, actual string }{
		{"contar", "una frase larga"}, {"anotar", "no es la actual"}, {"cambiar", "una frase larga"},
	} {
		s := NuevoServicio(almacenCambioRoto{NuevaMemoria(), c.falla})
		ana, tok, err := s.Registrar(ctx, Registro{Nombre: "Ana", Correo: "ana@correo.com", Clave: "una frase larga"})
		if err != nil {
			t.Fatal(err)
		}
		if err := s.CambiarClave(ctx, ana, tok, c.actual, "frase nueva de mi cuenta"); !errors.Is(err, errBaseCaida) {
			t.Errorf("falla %s: %v", c.falla, err)
		}
	}
	// Una contraseña actual larguísima no se compara (no gasta procesador): cuenta como fallo.
	s := NuevoServicio(NuevaMemoria())
	ana, tok, _ := s.Registrar(ctx, Registro{Nombre: "Ana", Correo: "ana@correo.com", Clave: "una frase larga"})
	if err := s.CambiarClave(ctx, ana, tok, strings.Repeat("a", 500), "frase nueva de mi cuenta"); !errors.Is(err, ErrCredenciales) {
		t.Errorf("actual larguísima: %v", err)
	}
}

// Recuperar la contraseña: enlace de un solo uso, que caduca, con límite por hora, y que al usarse
// cierra las sesiones viejas y quita el bloqueo por intentos fallidos.
func probarRecuperacion(t *testing.T, s *Servicio, idAna string, ahora *time.Time) {
	t.Helper()
	ctx := context.Background()
	_, sesionVieja, err := s.Entrar(ctx, "ana@correo.com", "una frase larga")
	if err != nil {
		t.Fatal(err)
	}
	if u, cod, err := s.PedirRecuperacion(ctx, "nadie@correo.com"); err != nil || u != nil || cod != "" {
		t.Errorf("correo sin cuenta: no se envía nada (%v %q %v)", u, cod, err)
	}
	u, cod, err := s.PedirRecuperacion(ctx, "  ANA@correo.com ")
	if err != nil || u == nil || u.ID != idAna || cod == "" {
		t.Fatalf("pedir enlace: %v %q %v", u, cod, err)
	}
	if ok, _ := s.EnlaceValido(ctx, cod); !ok {
		t.Error("el enlace recién creado sirve")
	}
	if ok, _ := s.EnlaceValido(ctx, "codigo-inventado"); ok {
		t.Error("un código inventado no sirve")
	}
	if ok, _ := s.EnlaceValido(ctx, cod); !ok {
		t.Error("mirar el enlace (como hacen algunos programas de correo) no lo gasta")
	}

	// Ana estaba bloqueada por intentos fallidos: recuperar la cuenta la desbloquea.
	for i := 0; i < MaxFallos; i++ {
		_, _, _ = s.Entrar(ctx, "ana@correo.com", "mala mala mala")
	}
	_, sesionNueva, err := s.Restablecer(ctx, cod, "otra frase larguísima")
	if err != nil {
		t.Fatalf("restablecer: %v", err)
	}
	if _, err := s.Sesion(ctx, sesionVieja); !errors.Is(err, ErrSesionInvalida) {
		t.Error("cambiar la contraseña cierra las sesiones anteriores")
	}
	if got, err := s.Sesion(ctx, sesionNueva); err != nil || got.ID != idAna {
		t.Errorf("tras cambiarla, queda dentro con una sesión nueva: %v", err)
	}
	if _, _, err := s.Restablecer(ctx, cod, "intento con el mismo enlace"); !errors.Is(err, ErrEnlaceInvalido) {
		t.Errorf("el enlace sirve una sola vez: %v", err)
	}
	if _, _, err := s.Entrar(ctx, "ana@correo.com", "una frase larga"); !errors.Is(err, ErrCredenciales) {
		t.Errorf("la contraseña vieja ya no entra: %v", err)
	}
	if _, _, err := s.Entrar(ctx, "ana@correo.com", "otra frase larguísima"); err != nil {
		t.Errorf("la nueva entra y sin bloqueo: %v", err)
	}

	// Como mucho 3 enlaces por hora (cuentan también los usados).
	_, c2, _ := s.PedirRecuperacion(ctx, "ana@correo.com")
	_, c3, _ := s.PedirRecuperacion(ctx, "ana@correo.com")
	u4, c4, err := s.PedirRecuperacion(ctx, "ana@correo.com")
	if c2 == "" || c3 == "" || u4 != nil || c4 != "" || err != nil {
		t.Errorf("límite por hora: c2=%q c3=%q 4.º=%v %q %v", c2, c3, u4, c4, err)
	}
	// Usar uno anula los demás pendientes.
	if _, _, err := s.Restablecer(ctx, c2, "tercera frase larga"); err != nil {
		t.Fatal(err)
	}
	if ok, _ := s.EnlaceValido(ctx, c3); ok {
		t.Error("al cambiar la contraseña, los otros enlaces dejan de servir")
	}

	// Pasada la hora se puede pedir otro, y caduca a los 30 minutos.
	*ahora = ahora.Add(time.Hour + time.Second)
	_, c5, _ := s.PedirRecuperacion(ctx, "ana@correo.com")
	if c5 == "" {
		t.Fatal("pasada la hora se puede volver a pedir")
	}
	*ahora = ahora.Add(DuracionEnlace + time.Second)
	if ok, _ := s.EnlaceValido(ctx, c5); ok {
		t.Error("el enlace caduca a los 30 minutos")
	}
	if _, _, err := s.Restablecer(ctx, c5, "cuarta frase larga"); !errors.Is(err, ErrEnlaceInvalido) {
		t.Errorf("un enlace caducado no cambia la contraseña: %v", err)
	}
}

func probarRoles(t *testing.T, a Almacen) {
	ctx := context.Background()
	s := NuevoServicio(a)
	est, _, err := s.Registrar(ctx, Registro{Nombre: "Estudiante", Correo: "estudiante-rol@correo.com", Clave: "una frase larga"})
	if err != nil {
		t.Fatal(err)
	}
	if est.Rol != RolEstudiante || est.EsAdmin() || est.EtiquetaRol() != "Estudiante" {
		t.Fatalf("rol por defecto inesperado: %+v", est)
	}

	// Registrarse o entrar con un correo de ADMIN_EMAILS no da el rol: nadie ha demostrado que sea suyo.
	sAdmin := NuevoServicio(a).ConAdmins([]string{"", "   ", "Admin-Rol@Correo.COM", "otro-rol@correo.com"})
	intruso, tokIntruso, err := sAdmin.Registrar(ctx, Registro{Nombre: "Admin", Correo: "admin-rol@correo.com", Clave: "clave del intruso"})
	if err != nil {
		t.Fatal(err)
	}
	if intruso.EsAdmin() {
		t.Fatalf("registrarse con un correo de ADMIN_EMAILS no debe dar el rol: %+v", intruso)
	}
	if u, _, err := sAdmin.Entrar(ctx, "admin-rol@correo.com", "clave del intruso"); err != nil || u.EsAdmin() {
		t.Fatalf("entrar con un correo de ADMIN_EMAILS no debe dar el rol: %+v %v", u, err)
	}

	// El dueño del correo usa el enlace que le llega: recibe el rol y el intruso queda fuera.
	porEnlace := func(correo string) Usuario {
		t.Helper()
		_, codigo, err := sAdmin.PedirRecuperacion(ctx, correo)
		if err != nil || codigo == "" {
			t.Fatalf("pedir enlace para %s: %q %v", correo, codigo, err)
		}
		u, tok, err := sAdmin.Restablecer(ctx, codigo, "la frase del dueño")
		if err != nil {
			t.Fatal(err)
		}
		if ses, err := sAdmin.Sesion(ctx, tok); err != nil || ses.Rol != u.Rol {
			t.Fatalf("la sesión nueva no refleja el rol: %+v %v", ses, err)
		}
		return u
	}
	adm := porEnlace("admin-rol@correo.com")
	if !adm.EsAdmin() || adm.EtiquetaRol() != "Administrador" {
		t.Fatalf("usar el enlace del correo debe dar el rol: %+v", adm)
	}
	if _, err := sAdmin.Sesion(ctx, tokIntruso); !errors.Is(err, ErrSesionInvalida) {
		t.Errorf("la sesión del intruso debe cerrarse, llegó %v", err)
	}
	if _, _, err := sAdmin.Entrar(ctx, "admin-rol@correo.com", "clave del intruso"); !errors.Is(err, ErrCredenciales) {
		t.Errorf("la contraseña del intruso no debe servir, llegó %v", err)
	}
	if u := porEnlace("estudiante-rol@correo.com"); u.EsAdmin() {
		t.Errorf("recuperar la contraseña no da el rol a quien no está en ADMIN_EMAILS: %+v", u)
	}

	if _, _, err := s.Registrar(ctx, Registro{Nombre: "Otro", Correo: "otro-rol@correo.com", Clave: "una frase larga"}); err != nil {
		t.Fatal(err)
	}
	otro := porEnlace("otro-rol@correo.com")
	if !otro.EsAdmin() {
		t.Fatalf("una cuenta que ya existía también recibe el rol con el enlace: %+v", otro)
	}

	lista, err := s.ListarUsuarios(ctx)
	if err != nil || len(lista) < 3 {
		t.Fatalf("ListarUsuarios devolvió %d usuarios (%v)", len(lista), err)
	}

	// Rol inválido, usuario inexistente y UUID inválido.
	if err := s.CambiarRol(ctx, est.ID, "superusuario"); !errors.Is(err, ErrRolInvalido) {
		t.Errorf("rol inválido: esperaba ErrRolInvalido, llegó %v", err)
	}
	if err := s.CambiarRol(ctx, "00000000-0000-0000-0000-000000000000", RolAdministrador); !errors.Is(err, ErrUsuarioNoExiste) {
		t.Errorf("usuario inexistente: esperaba ErrUsuarioNoExiste, llegó %v", err)
	}
	if err := s.CambiarRol(ctx, "no-es-uuid", RolAdministrador); !errors.Is(err, ErrUsuarioNoExiste) {
		t.Errorf("uuid inválido: esperaba ErrUsuarioNoExiste, llegó %v", err)
	}

	// Con 2 administradores sí se puede degradar uno, pero al último NO.
	if err := s.CambiarRol(ctx, otro.ID, RolEstudiante); err != nil {
		t.Fatalf("degradar cuando hay 2 admins debería funcionar: %v", err)
	}
	if err := s.CambiarRol(ctx, adm.ID, RolEstudiante); !errors.Is(err, ErrUltimoAdmin) {
		t.Fatalf("degradar al último admin debe devolver ErrUltimoAdmin, llegó %v", err)
	}
	// Cambios idempotentes y ciclo promover -> degradar.
	if err := s.CambiarRol(ctx, adm.ID, RolAdministrador); err != nil {
		t.Fatalf("cambiar admin a admin debe ser idempotente: %v", err)
	}
	if err := s.CambiarRol(ctx, est.ID, RolEstudiante); err != nil {
		t.Fatalf("cambiar estudiante a estudiante debe ser idempotente: %v", err)
	}
	if err := s.CambiarRol(ctx, est.ID, RolAdministrador); err != nil {
		t.Fatalf("promover estudiante falló: %v", err)
	}
	if err := s.CambiarRol(ctx, est.ID, RolEstudiante); err != nil {
		t.Fatalf("degradar estudiante promovido falló: %v", err)
	}

	// Dos administradores que se quitan el rol a la vez: siempre queda uno.
	for i := 0; i < 25; i++ {
		if err := s.CambiarRol(ctx, est.ID, RolAdministrador); err != nil {
			t.Fatal(err)
		}
		if err := s.CambiarRol(ctx, adm.ID, RolAdministrador); err != nil {
			t.Fatal(err)
		}
		errs := make(chan error, 2)
		salida := make(chan struct{})
		for _, id := range []string{est.ID, adm.ID} {
			go func() {
				<-salida
				errs <- s.CambiarRol(ctx, id, RolEstudiante)
			}()
		}
		close(salida)
		bien, ultimo := 0, 0
		for range 2 {
			switch err := <-errs; {
			case err == nil:
				bien++
			case errors.Is(err, ErrUltimoAdmin):
				ultimo++
			default:
				t.Fatalf("error inesperado: %v", err)
			}
		}
		if bien != 1 || ultimo != 1 {
			t.Fatalf("intento %d: se degradaron %d y se protegió a %d; esperaba 1 y 1", i, bien, ultimo)
		}
	}
}

func TestServicioEnMemoria(t *testing.T) {
	probarAlmacen(t, NuevaMemoria())
	probarRoles(t, NuevaMemoria())
	probarAdminDirecto(t, NuevaMemoria())
	probarGoogle(t, NuevaMemoria())
}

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
	limpiar(t, pool)
	probarRoles(t, Postgres{Pool: pool})
	limpiar(t, pool)
	probarAdminDirecto(t, Postgres{Pool: pool})
	limpiar(t, pool)
	probarGoogle(t, Postgres{Pool: pool})
}

func limpiar(t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	if _, err := pool.Exec(context.Background(),
		`DELETE FROM login_failures; DELETE FROM users WHERE email IN ('ana@correo.com', 'nadie@correo.com', 'estudiante-rol@correo.com', 'admin-rol@correo.com', 'otro-rol@correo.com', 'directo@correo.com', 'google-ana@correo.com', 'google-luis@correo.com')`); err != nil {
		t.Fatal(err)
	}
}

// almacenRecuperarRoto: la base falla en un paso concreto de recuperar la contraseña.
type almacenRecuperarRoto struct {
	*Memoria
	falla string
}

var errBaseCaida = errors.New("la base no responde")

func (a almacenRecuperarRoto) ContarRecuperaciones(ctx context.Context, id string, desde time.Time) (int, error) {
	if a.falla == "contar" {
		return 0, errBaseCaida
	}
	return a.Memoria.ContarRecuperaciones(ctx, id, desde)
}

func (a almacenRecuperarRoto) CrearRecuperacion(ctx context.Context, h []byte, id string, c, v time.Time) error {
	if a.falla == "crear" {
		return errBaseCaida
	}
	return a.Memoria.CrearRecuperacion(ctx, h, id, c, v)
}

func (a almacenRecuperarRoto) RecuperacionValida(ctx context.Context, h []byte, ahora time.Time) (bool, error) {
	if a.falla == "valida" {
		return false, errBaseCaida
	}
	return a.Memoria.RecuperacionValida(ctx, h, ahora)
}

func (a almacenRecuperarRoto) CambiarClaveConEnlace(ctx context.Context, h []byte, hash string, ahora time.Time) (Usuario, error) {
	if a.falla == "cambiar" {
		return Usuario{}, errBaseCaida
	}
	return a.Memoria.CambiarClaveConEnlace(ctx, h, hash, ahora)
}

func (a almacenRecuperarRoto) BorrarFallos(ctx context.Context, correo string) error {
	if a.falla == "fallos" {
		return errBaseCaida
	}
	return a.Memoria.BorrarFallos(ctx, correo)
}

// Si la base falla en cualquier paso, el error llega a la pantalla (que responde 500) y nunca se
// confunde con «no hay cuenta» o «enlace inválido».
func TestRecuperacionConBaseCaida(t *testing.T) {
	ctx := context.Background()
	for _, paso := range []string{"contar", "crear"} {
		s := NuevoServicio(almacenRecuperarRoto{NuevaMemoria(), paso})
		if _, _, err := s.Registrar(ctx, Registro{Nombre: "Ana", Correo: "ana@correo.com", Clave: "una frase larga"}); err != nil {
			t.Fatal(err)
		}
		if _, _, err := s.PedirRecuperacion(ctx, "ana@correo.com"); !errors.Is(err, errBaseCaida) {
			t.Errorf("pedir, falla %s: %v", paso, err)
		}
	}
	for _, paso := range []string{"valida", "cambiar", "fallos"} {
		s := NuevoServicio(almacenRecuperarRoto{NuevaMemoria(), paso})
		if _, _, err := s.Registrar(ctx, Registro{Nombre: "Ana", Correo: "ana@correo.com", Clave: "una frase larga"}); err != nil {
			t.Fatal(err)
		}
		_, codigo, err := s.PedirRecuperacion(ctx, "ana@correo.com")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := s.EnlaceValido(ctx, codigo); paso == "valida" && !errors.Is(err, errBaseCaida) {
			t.Errorf("ver enlace, falla %s: %v", paso, err)
		}
		if _, _, err := s.Restablecer(ctx, codigo, "mi frase nueva y larga"); !errors.Is(err, errBaseCaida) {
			t.Errorf("restablecer, falla %s: %v", paso, err)
		}
	}
	// Códigos que ni siquiera tienen el formato correcto: inválidos sin tocar la base.
	s := NuevoServicio(almacenRecuperarRoto{NuevaMemoria(), "valida"})
	for _, codigo := range []string{"", "no-es-base64!", "corto"} {
		if _, _, err := s.Restablecer(ctx, codigo, "mi frase nueva y larga"); !errors.Is(err, ErrEnlaceInvalido) {
			t.Errorf("código %q: %v", codigo, err)
		}
		if ok, err := s.EnlaceValido(ctx, codigo); ok || err != nil {
			t.Errorf("ver código %q: %v %v", codigo, ok, err)
		}
	}
	if u, _, err := s.PedirRecuperacion(ctx, "no es un correo"); u != nil || err != nil {
		t.Errorf("correo inválido: %v %v", u, err)
	}
}

// probarAdminDirecto: el rol al arrancar solo llega a una cuenta creada antes de un límite ya pasado.
func probarAdminDirecto(t *testing.T, a Almacen) {
	ctx := context.Background()
	s := NuevoServicio(a)
	const correo = "directo@correo.com"
	esAdmin := func() bool {
		t.Helper()
		u, _, err := a.UsuarioPorCorreo(ctx, correo)
		if err != nil {
			t.Fatal(err)
		}
		return u.EsAdmin()
	}

	if cambio, err := s.DarAdminDirecto(ctx, correo, time.Now()); cambio || !errors.Is(err, ErrUsuarioNoExiste) {
		t.Fatalf("sin cuenta no pasa nada: %v %v", cambio, err)
	}
	u, tok, err := s.Registrar(ctx, Registro{Nombre: "Directo", Correo: correo, Clave: "una frase larga"})
	if err != nil {
		t.Fatal(err)
	}
	// Límite anterior o igual a la creación: es quien se registró después, no recibe el rol.
	for _, limite := range []time.Time{u.CreadoEn.Add(-time.Hour), u.CreadoEn} {
		if cambio, err := s.DarAdminDirecto(ctx, correo, limite); cambio || !errors.Is(err, ErrCuentaPosterior) || esAdmin() {
			t.Fatalf("cuenta posterior al límite: %v %v", cambio, err)
		}
	}
	// Límite futuro: se rechaza aunque la cuenta exista.
	if cambio, err := s.DarAdminDirecto(ctx, correo, time.Now().Add(time.Hour)); cambio || !errors.Is(err, ErrLimiteFuturo) || esAdmin() {
		t.Fatalf("límite futuro: %v %v", cambio, err)
	}

	s.Ahora = func() time.Time { return time.Now().Add(time.Hour) }
	limite := u.CreadoEn.Add(time.Minute)
	if cambio, err := s.DarAdminDirecto(ctx, " Directo@Correo.com ", limite); !cambio || err != nil || !esAdmin() {
		t.Fatalf("cuenta anterior al límite: %v %v", cambio, err)
	}
	if ses, err := s.Sesion(ctx, tok); err != nil || !ses.EsAdmin() {
		t.Fatalf("la sesión abierta ya refleja el rol: %+v %v", ses, err)
	}
	if cambio, err := s.DarAdminDirecto(ctx, correo, limite); cambio || err != nil || !esAdmin() {
		t.Fatalf("repetirlo no cambia nada: %v %v", cambio, err)
	}
}
