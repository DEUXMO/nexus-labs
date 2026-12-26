// Package fuentes revisa una vez por semana qué versión publican los proyectos oficiales que enseña la
// academia y avisa en /admin/fuentes cuando sale una nueva. Solo avisa: nunca cambia un reto. Es el único
// módulo que lee o escribe source_checks y el único que consulta esas páginas.
package fuentes

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"slices"
	"sync"
	"time"
)

const (
	cadaCuanto    = 7 * 24 * time.Hour
	trasUnFallo   = 24 * time.Hour // lo que no respondió se intenta otra vez al día siguiente
	esperaFuente  = 10 * time.Second
	tamanoMaximo  = 2 << 20
	pausaVigilar  = time.Hour
	arranqueCalma = time.Minute // primero, atender a los alumnos que despertaron al servidor
)

// ErrDesconocida es una fuente que no está en la lista.
var ErrDesconocida = errors.New("fuentes: no existe")

// Estado es lo que se sabe de una fuente.
type Estado struct {
	Vista     string    // la última versión que el administrador ya revisó
	Hallada   string    // la última que publicó la fuente; "" si nunca respondió
	HalladaEn time.Time // cuándo se vio por primera vez
	Intento   time.Time // última consulta, respondiera o no
	Leida     time.Time // última consulta que respondió
	Fallo     string    // por qué no respondió la última vez; "" si respondió
}

// Pendiente dice si hay una versión nueva sin revisar.
func (e Estado) Pendiente() bool { return e.Hallada != e.Vista }

// Almacen es donde vive el estado: PostgreSQL en producción y memoria en pruebas.
type Almacen interface {
	Leer(ctx context.Context) (map[string]Estado, error)
	// Anotar guarda el resultado de una consulta. La primera versión que se lee queda como ya revisada: es el
	// punto de partida, no una novedad.
	Anotar(ctx context.Context, id, version, fallo string, cuando time.Time) error
	// MarcarVista da por revisada esa versión. Devuelve false si ya lo estaba o si ya salió otra.
	MarcarVista(ctx context.Context, id, version string) (bool, error)
}

// Servicio consulta las fuentes y guarda lo que encuentra.
type Servicio struct {
	A       Almacen
	Lista   []Fuente
	Cliente *http.Client
	Ahora   func() time.Time
}

// NuevoServicio crea el servicio con la lista y el reloj reales.
func NuevoServicio(a Almacen) *Servicio {
	return &Servicio{A: a, Lista: Lista, Ahora: time.Now, Cliente: &http.Client{
		Timeout: esperaFuente,
		CheckRedirect: func(r *http.Request, antes []*http.Request) error {
			if r.URL.Scheme != "https" || r.URL.Host != antes[0].URL.Host || len(antes) > 3 {
				return errors.New("redirección a otro sitio")
			}
			return nil
		},
	}}
}

// Buscar devuelve la fuente con ese identificador.
func (s *Servicio) Buscar(id string) (Fuente, bool) {
	i := slices.IndexFunc(s.Lista, func(f Fuente) bool { return f.ID == id })
	if i < 0 {
		return Fuente{}, false
	}
	return s.Lista[i], true
}

// Estados devuelve lo guardado, por identificador.
func (s *Servicio) Estados(ctx context.Context) (map[string]Estado, error) { return s.A.Leer(ctx) }

// MarcarVista da por revisada una versión.
func (s *Servicio) MarcarVista(ctx context.Context, id, version string) (bool, error) {
	if _, ok := s.Buscar(id); !ok {
		return false, ErrDesconocida
	}
	return s.A.MarcarVista(ctx, id, version)
}

// Revisar consulta ahora esas fuentes, todas a la vez; sin identificadores, la lista entera. Que una fuente no
// responda no es un error: queda anotado. Solo falla si no se pudo guardar.
func (s *Servicio) Revisar(ctx context.Context, ids ...string) error {
	lista := s.Lista
	if len(ids) > 0 {
		lista = nil
		for _, id := range ids {
			f, ok := s.Buscar(id)
			if !ok {
				return ErrDesconocida
			}
			lista = append(lista, f)
		}
	}
	errs := make([]error, len(lista))
	var wg sync.WaitGroup
	for i, f := range lista {
		wg.Add(1)
		go func() {
			defer wg.Done()
			version, fallo := s.consultar(ctx, f)
			if ctx.Err() != nil { // se cerró la página o se apaga el servidor: no es culpa de la fuente
				errs[i] = ctx.Err()
				return
			}
			errs[i] = s.A.Anotar(ctx, f.ID, version, fallo, s.Ahora())
		}()
	}
	wg.Wait()
	return errors.Join(errs...)
}

func (s *Servicio) consultar(ctx context.Context, f Fuente) (version, fallo string) {
	ctx, cancel := context.WithTimeout(ctx, esperaFuente)
	defer cancel()
	r, err := http.NewRequestWithContext(ctx, http.MethodGet, f.url, nil)
	if err != nil {
		return "", "Dirección no válida"
	}
	r.Header.Set("User-Agent", "revision-de-versiones/1.0")
	res, err := s.Cliente.Do(r)
	if err != nil {
		return "", "No respondió a tiempo"
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return "", fmt.Sprintf("Respondió con un error (%d)", res.StatusCode)
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, tamanoMaximo))
	if err != nil {
		return "", "Se cortó la respuesta"
	}
	m := f.patron.FindSubmatch(b)
	if m == nil {
		return "", "Respondió, pero la versión ya no está donde estaba"
	}
	return string(m[1]), ""
}

// vencidas son las fuentes que toca consultar.
func (s *Servicio) vencidas(estados map[string]Estado) []string {
	var ids []string
	for _, f := range s.Lista {
		e := estados[f.ID]
		plazo := cadaCuanto
		if e.Fallo != "" {
			plazo = trasUnFallo
		}
		if s.Ahora().Sub(e.Intento) >= plazo {
			ids = append(ids, f.ID)
		}
	}
	return ids
}

// Vigilar revisa lo que toque mientras el servidor está despierto, hasta que ctx termine. En el plan gratis
// el servidor se duerme sin visitas: si le tocaba revisar dormido, lo hace al despertar.
func (s *Servicio) Vigilar(ctx context.Context, log *slog.Logger) {
	espera := arranqueCalma
	for {
		select {
		case <-ctx.Done():
			return
		case <-time.After(espera):
		}
		espera = pausaVigilar
		estados, err := s.Estados(ctx)
		if err != nil {
			log.Error("fuentes oficiales: no se pudo leer el estado", "err", err)
			continue
		}
		ids := s.vencidas(estados)
		if len(ids) == 0 {
			continue
		}
		if err := s.Revisar(ctx, ids...); err != nil && ctx.Err() == nil {
			log.Error("fuentes oficiales: no se pudo guardar la revisión", "err", err)
			continue
		}
		log.Info("fuentes oficiales revisadas", "cuantas", len(ids))
	}
}
