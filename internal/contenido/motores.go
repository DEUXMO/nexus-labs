package contenido

import (
	"slices"
)

// El catálogo de Bases de datos (Etapa 24) reparte la misma ruta por motores, igual que Programación por
// lenguajes: los relacionales comparten los niveles de SQL y cada uno de los demás tiene los suyos. Un motor es
// un «lenguaje» del curso; los niveles, los retos y sus ids no cambian.

var motoresDatos = []Lenguaje{{ID: "pg", Nombre: "PostgreSQL"}, {ID: "my", Nombre: "MySQL"}, {ID: "mongo", Nombre: "MongoDB"}, {ID: "redis", Nombre: "Redis"}, {ID: "neo", Nombre: "Neo4j"}}

func motorPorID(id string) Lenguaje {
	i := slices.IndexFunc(motoresDatos, func(l Lenguaje) bool { return l.ID == id })
	return motoresDatos[i] // cargarNiveles ya comprobó que existe
}

func esMotor(id string) bool {
	return slices.ContainsFunc(motoresDatos, func(l Lenguaje) bool { return l.ID == id })
}

// PorMotores devuelve el curso repartido según los motores de cada parte: la primera es la que comparten sus
// motores y cada una de las demás es una variante. Es el mismo curso si alguna parte no dice sus motores. No
// cambia el original.
func (c *Curso) PorMotores() *Curso {
	if len(c.Partes) == 0 || slices.ContainsFunc(c.Partes, func(p *Parte) bool { return len(p.motores) == 0 }) {
		return c
	}
	out := c.deParte(c.Partes[0])
	for _, p := range c.Partes[1:] {
		out.variantes = append(out.variantes, c.deParte(p))
	}
	return out
}

// deParte es el curso con los niveles de una sola parte, numerados desde 1.
func (c *Curso) deParte(p *Parte) *Curso {
	v := &Curso{Slug: c.Slug, Nombre: c.Nombre, Ficha: c.Ficha, Entorno: c.Entorno, Motores: true, retos: map[string]*Reto{}}
	for _, id := range p.motores {
		v.Lenguajes = append(v.Lenguajes, motorPorID(id))
	}
	for i, n := range p.Niveles {
		nivel := *n
		nivel.Numero, nivel.Parte, nivel.Retos = i+1, 0, nil
		for _, r := range n.Retos {
			reto := *r
			reto.Nivel = &nivel
			nivel.Retos = append(nivel.Retos, &reto)
			v.retos[reto.ID] = &reto
		}
		v.Niveles = append(v.Niveles, &nivel)
	}
	return v
}

// MotorDe dice con qué motor se hace un reto: el del alumno si es de sus niveles o, si no, el dueño del reto.
func (c *Curso) MotorDe(r *Reto, suyo string) string {
	if v := c.Para(suyo); v.Reto(r.ID) != nil && c.BuscarLenguaje(suyo) != nil {
		return suyo
	}
	for _, v := range c.variantes {
		if v.Reto(r.ID) != nil {
			return v.Lenguajes[0].ID
		}
	}
	return c.Lenguajes[0].ID
}
