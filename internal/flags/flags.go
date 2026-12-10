// Package flags implementa interruptores de funciones (skill safe-shipping-feature-flags).
// Una función nueva se publica apagada y se enciende con la variable FLAGS="aula,radar",
// sin desplegar código otra vez. Apagarla es el plan de vuelta atrás.
package flags

import "strings"

// Known lista los interruptores válidos. Un nombre fuera de esta lista se ignora,
// así un error de escritura en FLAGS no enciende nada por accidente.
var Known = map[string]string{
	"aula":  "Pantalla del reto con editor (fase 2)",
	"radar": "Radar de progreso (fase 4)",
}

// Set guarda qué interruptores están encendidos.
type Set map[string]bool

// Parse convierte "aula, radar" en un Set.
func Parse(raw string) Set {
	s := Set{}
	for _, part := range strings.Split(raw, ",") {
		name := strings.ToLower(strings.TrimSpace(part))
		if _, ok := Known[name]; ok {
			s[name] = true
		}
	}
	return s
}

// On indica si un interruptor está encendido.
func (s Set) On(name string) bool { return s[name] }
