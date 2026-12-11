package correo

import (
	"bytes"
	"html/template"
	"strconv"
	"strings"
)

// Los programas de correo no cargan hojas de estilo: aquí el estilo va dentro del HTML.
// (Esto no es una página de la web, así que no le aplica la CSP ni la regla de plantillas.)
var plantillaRecuperacion = template.Must(template.New("recuperacion").Parse(`<!DOCTYPE html>
<html lang="es">
<body style="margin:0;padding:24px;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#0f1a2a">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #d5dde8;border-radius:12px;padding:28px">
    <p style="margin:0 0 20px;font-weight:bold;letter-spacing:0.04em">NEXUS LABS</p>
    <p style="margin:0 0 16px">Hola, {{.Nombre}}:</p>
    <p style="margin:0 0 16px">Alguien (seguramente tú) pidió crear una contraseña nueva para tu cuenta de NEXUS LABS.</p>
    <p style="margin:0 0 24px">Pulsa el botón para elegirla. El enlace sirve una sola vez y caduca en {{.Minutos}} minutos.</p>
    <p style="margin:0 0 24px"><a href="{{.Enlace}}" style="display:inline-block;background:#0369a1;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Crear contraseña nueva</a></p>
    <p style="margin:0 0 8px;font-size:14px;color:#4a5a70">Si el botón no funciona, copia este enlace en tu navegador:</p>
    <p style="margin:0 0 24px;font-size:14px;word-break:break-all"><a href="{{.Enlace}}" style="color:#0369a1">{{.Enlace}}</a></p>
    <p style="margin:0;font-size:14px;color:#4a5a70">Si no lo pediste, ignora este correo: tu contraseña actual sigue igual.</p>
  </div>
</body>
</html>`))

// Recuperacion arma el correo con el enlace para crear una contraseña nueva.
func Recuperacion(para, nombre, enlace string, minutos int) (Mensaje, error) {
	datos := struct {
		Nombre, Enlace string
		Minutos        int
	}{nombre, enlace, minutos}
	var html bytes.Buffer
	if err := plantillaRecuperacion.Execute(&html, datos); err != nil {
		return Mensaje{}, err
	}
	var texto strings.Builder
	texto.WriteString("Hola, " + nombre + ":\n\n")
	texto.WriteString("Alguien (seguramente tú) pidió crear una contraseña nueva para tu cuenta de NEXUS LABS.\n\n")
	texto.WriteString("Abre este enlace para elegirla. Sirve una sola vez y caduca en ")
	texto.WriteString(strconv.Itoa(minutos) + " minutos:\n\n" + enlace + "\n\n")
	texto.WriteString("Si no lo pediste, ignora este correo: tu contraseña actual sigue igual.\n\nNEXUS LABS\n")
	return Mensaje{
		Para:   para,
		Nombre: nombre,
		Asunto: "Crea tu contraseña nueva de NEXUS LABS",
		Texto:  texto.String(),
		HTML:   html.String(),
	}, nil
}
