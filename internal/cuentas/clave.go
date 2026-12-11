// Package cuentas gestiona alumnos, contraseñas, sesiones y el freno de intentos de entrada.
package cuentas

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"

	"golang.org/x/crypto/argon2"
)

// Parámetros de argon2id recomendados por OWASP (19 MiB, 2 pasadas, 1 hilo):
// lo bastante lentos para frenar a un atacante y lo bastante ligeros para el servidor pequeño del plan gratis.
const (
	argonMemoria = 19 * 1024
	argonPasadas = 2
	argonHilos   = 1
	argonLargo   = 32
	salLargo     = 16
)

var errFormatoHash = errors.New("hash de contraseña con formato desconocido")

// Cifrar devuelve el hash argon2id en formato PHC: $argon2id$v=19$m=...,t=...,p=...$sal$hash.
func Cifrar(clave string) (string, error) {
	sal := make([]byte, salLargo)
	if _, err := rand.Read(sal); err != nil {
		return "", err
	}
	h := argon2.IDKey([]byte(clave), sal, argonPasadas, argonMemoria, argonHilos, argonLargo)
	b64 := base64.RawStdEncoding
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s",
		argon2.Version, argonMemoria, argonPasadas, argonHilos, b64.EncodeToString(sal), b64.EncodeToString(h)), nil
}

// Comprobar dice si la clave coincide con el hash. Lee los parámetros del propio hash,
// así un cambio futuro de parámetros no rompe las cuentas antiguas.
func Comprobar(clave, hash string) (bool, error) {
	partes := strings.Split(hash, "$")
	if len(partes) != 6 || partes[1] != "argon2id" {
		return false, errFormatoHash
	}
	var version int
	if _, err := fmt.Sscanf(partes[2], "v=%d", &version); err != nil || version != argon2.Version {
		return false, errFormatoHash
	}
	var m, t uint32
	var p uint8
	if _, err := fmt.Sscanf(partes[3], "m=%d,t=%d,p=%d", &m, &t, &p); err != nil {
		return false, errFormatoHash
	}
	b64 := base64.RawStdEncoding
	sal, err := b64.DecodeString(partes[4])
	if err != nil {
		return false, errFormatoHash
	}
	esperado, err := b64.DecodeString(partes[5])
	if err != nil {
		return false, errFormatoHash
	}
	h := argon2.IDKey([]byte(clave), sal, t, m, p, uint32(len(esperado)))
	return subtle.ConstantTimeCompare(h, esperado) == 1, nil
}

// hashFalso se usa cuando el correo no existe: se compara igual contra él para que
// la respuesta tarde lo mismo y no delate qué correos tienen cuenta.
var hashFalso = func() string {
	h, err := Cifrar("clave-que-nadie-usa-para-igualar-tiempos")
	if err != nil {
		panic(err)
	}
	return h
}()
