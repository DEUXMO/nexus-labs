package contenido

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"strings"
)

// Guia es la chuleta que abre el botón «Guía rápida» del aula: qué quieres hacer y cómo se escribe. Van en el
// guia.json de cada ruta. Solo enseña lo que los simuladores aceptan (lo comprueba tests/entornos/marco.cjs).
type Guia struct {
	ID    string     `json:"id"`             // el lenguaje («py») o, si la herramienta es única, el entorno («git»)
	Tema  string     `json:"tema,omitempty"` // cómo se llama en /guia; vacío en los lenguajes, que ya tienen nombre
	De    string     `json:"de"`             // «Python», «Git»…
	Filas []FilaGuia `json:"filas"`
}

// FilaGuia es una ficha de la guía.
type FilaGuia struct {
	Para    string `json:"para"`
	Escribe string `json:"escribe"`
}

// cargarGuias lee el guia.json de una ruta. Una ruta puede no tener: SEO usa la de su entorno, que es el de Web.
func cargarGuias(fsys fs.FS, slug string) ([]Guia, error) {
	b, err := fs.ReadFile(fsys, slug+"/guia.json")
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var guias []Guia
	if err := json.Unmarshal(b, &guias); err != nil {
		return nil, fmt.Errorf("%s/guia.json: %w", slug, err)
	}
	for _, g := range guias {
		if g.ID == "" || g.De == "" || len(g.Filas) == 0 {
			return nil, fmt.Errorf("%s/guia.json: a la guía %q le falta «id», «de» o «filas»", slug, g.ID)
		}
		for _, f := range g.Filas {
			if strings.TrimSpace(f.Para) == "" || strings.TrimSpace(f.Escribe) == "" {
				return nil, fmt.Errorf("%s/guia.json: la guía %q tiene una fila vacía", slug, g.ID)
			}
		}
	}
	return guias, nil
}

// GuiasPorID junta las guías de todas las rutas. Cada id es de una sola (lo comprueba revisarFichas).
func GuiasPorID(cursos map[string]*Curso) map[string]Guia {
	out := map[string]Guia{}
	for _, c := range cursos {
		for _, g := range c.Ficha.Guias {
			out[g.ID] = g
		}
	}
	return out
}
