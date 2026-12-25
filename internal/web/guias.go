package web

// guiaRapida es la chuleta que abre el botón «Guía rápida» del aula: qué quieres hacer y cómo se escribe.
type guiaRapida struct {
	De    string // «Python», «Git»…
	Filas []filaGuia
}

type filaGuia struct{ Para, Escribe string }

// guiasRapidas va por lenguaje («py», «js») o, si la herramienta es única, por entorno.
// Solo enseña lo que los simuladores aceptan (lo comprueba tests/entornos/marco.cjs).
var guiasRapidas = map[string]guiaRapida{
	"py": {"Python", []filaGuia{
		{"Mostrar un mensaje", `print("Hola")`},
		{"Guardar un texto", `ciudad = "Lima"`},
		{"Guardar un número", `precio = 25`},
		{"Hacer una cuenta", `total = precio * 4`},
		{"Mostrar una variable", `print(total)`},
		{"Juntar texto y variables", `print(f"Vives en {ciudad}")`},
		{"Pasar un texto a número", `int("25")`},
		{"Escribir una nota que no se ejecuta", `# esto es un comentario`},
	}},
	"js": {"JavaScript", []filaGuia{
		{"Mostrar un mensaje", `console.log("Hola");`},
		{"Guardar un texto", `const ciudad = "Lima";`},
		{"Guardar un número", `const precio = 25;`},
		{"Guardar algo que va a cambiar", `let puntos = 0;`},
		{"Hacer una cuenta", `const total = precio * 4;`},
		{"Juntar texto y variables", "console.log(`Vives en ${ciudad}`);"},
		{"Pasar un texto a número", `Number("25")`},
		{"Escribir una nota que no se ejecuta", `// esto es un comentario`},
	}},
	"cob": {"COBOL", []filaGuia{
		{"Mostrar un mensaje", `DISPLAY "Hola".`},
		{"Crear un dato de texto", `01 CIUDAD PIC X(10) VALUE "Lima".`},
		{"Crear un número de 3 cifras", `01 PUNTOS PIC 9(3) VALUE 10.`},
		{"Copiar un valor en un dato", `MOVE 25 TO PUNTOS.`},
		{"Sumar y restar", `ADD 5 TO PUNTOS.`},
		{"Hacer una cuenta", `COMPUTE PUNTOS = 4 * 3 + 1.`},
		{"Decidir", `IF PUNTOS >= 10 DISPLAY "Bien" END-IF.`},
		{"Escribir una nota que no se ejecuta", `*> esto es un comentario`},
	}},
	"asm": {"Ensamblador", []filaGuia{
		{"Poner un número en un registro", `li a0, 5`},
		{"Copiar un registro en otro", `mv a1, a0`},
		{"Sumar dos registros", `add a2, a0, a1`},
		{"Restar: el primero menos el segundo", `sub a2, a0, a1`},
		{"Sumar un número", `addi a0, a0, 3`},
		{"Restar un número", `addi a0, a0, -3`},
		{"Un número en binario", `li a0, 0b1010`},
		{"Un número en hexadecimal", `li a0, 0xff`},
		{"Una orden en lenguaje máquina", `.word 0x00500513`},
		{"Escribir una nota", `# esto no se ejecuta`},
	}},
	"c": {"C", []filaGuia{
		{"Mostrar algo en pantalla", `printf("Hola\n");`},
		{"Crear un número entero", `int edad = 20;`},
		{"Crear un número con decimales", `double precio = 2.5;`},
		{"Crear un texto", `char nombre[] = "Ana";`},
		{"Mostrar un entero", `printf("%d\n", edad);`},
		{"Mostrar dos decimales", `printf("%.2f\n", precio);`},
		{"Mostrar un texto", `printf("%s\n", nombre);`},
		{"Hacer una cuenta", `edad = edad + 1;`},
		{"Decidir", `if (edad >= 18) { printf("Mayor\n"); } else { printf("Menor\n"); }`},
		{"Escribir una nota", `// esto no se ejecuta`},
	}},
	"web": {"HTML, CSS y JavaScript", []filaGuia{
		{"Un título", `<h1>Mi página</h1>`},
		{"Un párrafo", `<p>Hola</p>`},
		{"Un enlace", `<a href="contacto.html">Contacto</a>`},
		{"Una imagen con su descripción", `<img src="gato.png" alt="Un gato">`},
		{"Dar color a un título", `h1 { color: navy; }`},
		{"Poner elementos en fila", `.menu { display: flex; }`},
		{"Encontrar un elemento", `document.querySelector("#boton")`},
		{"Hacer algo al pulsar", `boton.addEventListener("click", saludar);`},
	}},
	"api": {"peticiones a una API", []filaGuia{
		{"Pedir una lista", `GET /api/v1/productos`},
		{"Pedir un solo elemento", `GET /api/v1/productos/1`},
		{"Crear un elemento", `POST /api/v1/productos`},
		{"Cambiar un elemento", `PUT /api/v1/productos/1`},
		{"Borrar un elemento", `DELETE /api/v1/productos/1`},
		{"Decir quién eres", `Authorization: Bearer <token>`},
		{"Todo salió bien", `200 · 201 · 204`},
		{"Falta permiso, no existe, demasiadas", `401 y 403 · 404 · 429`},
	}},
	"sql": {"SQL", []filaGuia{
		{"Ver toda una tabla", `SELECT * FROM alumnos;`},
		{"Elegir columnas", `SELECT nombre, edad FROM alumnos;`},
		{"Filtrar filas", `SELECT * FROM alumnos WHERE edad > 20;`},
		{"Ordenar", `SELECT * FROM alumnos ORDER BY edad DESC;`},
		{"Contar", `SELECT COUNT(*) FROM alumnos;`},
	}},
	"nosql": {"consultas NoSQL", []filaGuia{
		{"Ver toda una colección", `db.productos.find()`},
		{"Filtrar por un valor", `db.productos.find({ "nombre": "Teclado" })`},
		{"Mayor que", `db.productos.find({ "precio": { "$gt": 50 } })`},
		{"Contar", `db.productos.countDocuments()`},
	}},
	"git": {"Git", []filaGuia{
		{"Empezar un repositorio", `git init`},
		{"Ver qué cambió", `git status`},
		{"Preparar un archivo", `git add index.html`},
		{"Guardar una versión", `git commit -m "Primera página"`},
		{"Ver el historial", `git log --oneline`},
		{"Crear una rama", `git branch menu`},
		{"Cambiar de rama", `git switch menu`},
		{"Traer una rama a la actual", `git merge menu`},
	}},
	"linux": {"Linux", []filaGuia{
		{"Saber en qué carpeta estás", `pwd`},
		{"Ver los archivos", `ls`},
		{"Ver permisos y archivos ocultos", `ls -la`},
		{"Entrar en una carpeta", `cd proyectos`},
		{"Leer un archivo", `cat notas.txt`},
		{"Crear una carpeta", `mkdir backups`},
		{"Copiar un archivo", `cp notas.txt copia.txt`},
		{"Buscar un texto", `grep ERROR logs/app.log`},
	}},
	"docker": {"Docker", []filaGuia{
		{"Crear y arrancar un contenedor", `docker run hello-world`},
		{"Ver los que están en marcha", `docker ps`},
		{"Ver también los detenidos", `docker ps -a`},
		{"Ver las imágenes", `docker images`},
		{"Descargar una imagen", `docker pull nginx`},
		{"Ver los volúmenes", `docker volume ls`},
		{"Ver las redes", `docker network ls`},
	}},
	"seguridad": {"el laboratorio", []filaGuia{
		{"Ver los archivos", `ls`},
		{"Leer qué puedes probar y qué no", `cat scope.txt`},
		{"Pedir una pista", `hint`},
		{"Ver los comandos disponibles", `help`},
	}},
}
