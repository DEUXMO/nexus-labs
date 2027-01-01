"""nexus_ia: las herramientas del laboratorio de IA. Python puro: sin red, sin GPU y sin un modelo de lenguaje.

Lo que es de verdad: contar trozos de texto, BM25, el coseno, validar con JSON Schema y los mensajes JSON-RPC 2.0.
Lo que es una maqueta, y se dice: los vectores (una tabla pequeña hecha a mano) y el modelo (contesta lo que está
escrito en respuestas.py).
"""

import contextlib
import json
import math
import re
import unicodedata

VERSION_MCP = "2026-07-28"
traza = []  # lo que pasó, para que el aula lo enseñe
_callado = False


def _anotar(tipo, **datos):
    if not _callado and len(traza) < 200:
        traza.append({"tipo": tipo, **datos})


@contextlib.contextmanager
def sin_mostrar():
    """Lo que pase dentro no sale en el panel: lo usan los exámenes, que preguntan muchas veces."""
    global _callado
    antes, _callado = _callado, True
    try:
        yield
    finally:
        _callado = antes


# ---------- Tokens ----------

def partir_tokens(texto):
    """Parte un texto en tokens: trozos de hasta 4 letras, y cada signo aparte. Un modelo real usa su propia tabla."""
    return re.findall(r"\w{1,4}|[^\w\s]", str(texto))


def contar_tokens(texto):
    return len(partir_tokens(texto))


def mostrar_presupuesto(partes, ventana, reserva=0):
    """Enseña cuánto ocupa cada parte. partes es {nombre: tokens}."""
    partes = {str(n): int(t) for n, t in dict(partes).items()}
    _anotar("tokens", partes=[[n, t] for n, t in partes.items()], ventana=ventana, reserva=reserva, total=sum(partes.values()) + reserva)


# ---------- Buscar ----------

VACIAS = set("a al algo ante como con cual cuales cuando cuanto cuantos cuanta cuantas de del desde donde e el ella en es esta este "
             "esto fue ha hace hasta hay la las le les lo los mas me mi mis muy no nos o para pero por porque puede puedes que se ser "
             "si sin sobre son su sus te tengo tiene tienes tu tus u un una uno y ya yo".split())


def normalizar(texto):
    """Minúsculas y sin tildes."""
    plano = unicodedata.normalize("NFD", str(texto).lower())
    return "".join(c for c in plano if unicodedata.category(c) != "Mn")


def palabras(texto):
    """Las palabras que sirven para buscar: normalizadas y sin las que salen en todas partes (el, de, para…)."""
    return [p for p in re.findall(r"\w+", normalizar(texto)) if p not in VACIAS]


def puntos_bm25(pregunta, textos, k1=1.5, b=0.75):
    """BM25 de cada texto frente a la pregunta, en el mismo orden."""
    colecciones = [palabras(t) for t in textos]
    total = len(colecciones)
    medio = sum(len(c) for c in colecciones) / total if total else 0
    puntos = []
    for coleccion in colecciones:
        suma = 0.0
        for p in dict.fromkeys(palabras(pregunta)):
            veces = coleccion.count(p)
            if not veces:
                continue
            con = sum(1 for c in colecciones if p in c)
            raro = math.log(1 + (total - con + 0.5) / (con + 0.5))
            suma += raro * veces * (k1 + 1) / (veces + k1 * (1 - b + b * len(coleccion) / medio))
        puntos.append(suma)
    return puntos


TEMAS = ["envío", "devolución", "pago", "garantía", "cuenta", "tiempo"]
# Cuánto habla cada palabra de cada tema, en el orden de TEMAS. Un modelo de vectores de verdad aprende miles de números
# por palabra leyendo textos; aquí son seis y están puestos a mano.
_SIGNIFICADO = {
    "envio": (1, 0, 0, 0, 0, .2), "envios": (1, 0, 0, 0, 0, .2), "enviar": (1, 0, 0, 0, 0, 0), "llega": (.9, 0, 0, 0, 0, .3), "llegar": (.9, 0, 0, 0, 0, .3),
    "entrega": (.9, 0, 0, 0, 0, .2), "reparto": (1, 0, 0, 0, 0, 0), "paquete": (.9, 0, 0, 0, 0, 0), "domicilio": (.9, 0, 0, 0, 0, 0), "direccion": (.7, 0, 0, 0, .3, 0),
    "reembolso": (0, 1, .3, 0, 0, 0), "reembolsos": (0, 1, .3, 0, 0, 0), "devolucion": (0, 1, .1, 0, 0, 0), "devoluciones": (0, 1, .1, 0, 0, 0),
    "devolver": (0, 1, .1, 0, 0, 0), "devuelvo": (0, 1, .1, 0, 0, 0), "regresar": (0, .9, 0, 0, 0, 0), "dinero": (0, .5, .7, 0, 0, 0), "cambio": (0, .7, 0, .2, 0, 0),
    "recibo": (0, .5, .4, .1, 0, 0), "pago": (0, 0, 1, 0, 0, 0), "pagar": (0, 0, 1, 0, 0, 0), "pagas": (0, 0, 1, 0, 0, 0), "tarjeta": (0, 0, 1, 0, 0, 0), "efectivo": (0, 0, 1, 0, 0, 0),
    "transferencia": (0, 0, 1, 0, 0, 0), "cuotas": (0, 0, .9, 0, 0, .1), "precio": (0, 0, .8, 0, 0, 0), "garantia": (0, .1, 0, 1, 0, 0), "averia": (0, 0, 0, 1, 0, 0),
    "roto": (0, .2, 0, .9, 0, 0), "danado": (0, .2, 0, .9, 0, 0), "falla": (0, 0, 0, 1, 0, 0), "reparar": (0, 0, 0, 1, 0, 0), "reparamos": (0, 0, 0, 1, 0, 0), "arreglan": (0, 0, 0, 1, 0, 0),
    "defecto": (0, .1, 0, .9, 0, 0), "cuenta": (0, 0, 0, 0, 1, 0), "correo": (0, 0, 0, 0, .9, 0), "acceso": (0, 0, 0, 0, 1, 0), "usuario": (0, 0, 0, 0, 1, 0), "entrar": (0, 0, 0, 0, .9, 0),
    "dias": (0, 0, 0, 0, 0, .5), "dia": (0, 0, 0, 0, 0, .5), "meses": (0, 0, 0, 0, 0, .5), "horas": (0, 0, 0, 0, 0, .5), "plazo": (0, .1, 0, 0, 0, .6), "tarda": (.3, 0, 0, 0, 0, .6), "rapido": (.5, 0, 0, 0, 0, .3),
}


def vector(texto):
    """Seis números: cuánto habla el texto de cada tema de TEMAS."""
    suma = [0.0] * len(TEMAS)
    for p in palabras(texto):
        for i, n in enumerate(_SIGNIFICADO.get(p, ())):
            suma[i] += n
    return [round(n, 3) for n in suma]


def parecido(a, b):
    """Similitud coseno de dos vectores: 1, hablan de lo mismo; 0, de nada en común."""
    largo = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return sum(x * y for x, y in zip(a, b)) / largo if largo else 0.0


def recuperar(pregunta, documentos, k=2, puntuar=None, minimo=0.0):
    """Los k documentos que mejor contestan. puntuar(bm25, coseno) junta las dos notas, las dos de 0 a 1."""
    puntuar = puntuar or (lambda bm25, coseno: 0.5 * bm25 + 0.5 * coseno)
    textos = [d["titulo"] + ". " + d["texto"] if d.get("titulo") else d["texto"] for d in documentos]
    notas = puntos_bm25(pregunta, textos)
    mayor = max(notas, default=0) or 1
    v = vector(pregunta)
    filas = []
    for d, t, n in zip(documentos, textos, notas):
        f = {"id": d["id"], "titulo": d.get("titulo", ""), "texto": d["texto"], "bm25": round(n / mayor, 2), "coseno": round(parecido(v, vector(t)), 2)}
        f["puntaje"] = round(float(puntuar(f["bm25"], f["coseno"])), 3)
        filas.append(f)
    filas.sort(key=lambda f: -f["puntaje"])
    elegidos = [f for f in filas if f["puntaje"] > 0 and f["puntaje"] >= minimo][:k]
    _anotar("fragmentos", pregunta=str(pregunta), filas=[{**{c: f[c] for c in ("id", "titulo", "bm25", "coseno", "puntaje")}, "elegido": f in elegidos} for f in filas[:8]])
    return elegidos


def citas(texto):
    """Los identificadores citados entre corchetes, sin repetir: «… [DOC-04]» → ["DOC-04"]."""
    return list(dict.fromkeys(re.findall(r"\[([\w.#/-]*\d[\w.#/-]*)\]", str(texto))))


# ---------- El modelo simulado ----------

class Modelo:
    """Contesta lo que está escrito en una lista de filas {"si": [...], "dice": "..."}.

    Usa la primera fila cuyos textos de «si» están todos en lo que recibe, sin mirar mayúsculas. Una fila puede llevar
    también «sin»: textos que no pueden estar. Siempre contesta lo mismo a lo mismo.
    """

    def __init__(self, respuestas):
        self.respuestas = respuestas
        self.llamadas = []

    def responder(self, contexto):
        contexto = contexto if isinstance(contexto, str) else json.dumps(contexto, ensure_ascii=False)
        plano = contexto.lower()
        self.llamadas.append(contexto)
        for n, fila in enumerate(self.respuestas, 1):
            if all(s.lower() in plano for s in fila.get("si", [])) and not any(s.lower() in plano for s in fila.get("sin", [])):
                dice = fila["dice"] if isinstance(fila["dice"], str) else json.dumps(fila["dice"], ensure_ascii=False)
                _anotar("modelo", recibe=contexto[-900:], tokens=contar_tokens(contexto), dice=dice, fila=n, citas=citas(dice))
                return dice
        _anotar("modelo", recibe=contexto[-900:], tokens=contar_tokens(contexto), dice="No tengo una respuesta escrita para eso.", fila=None, citas=[])
        return "No tengo una respuesta escrita para eso."


# ---------- JSON Schema (las reglas que usan los retos) ----------

_TIPOS = {"object": dict, "array": list, "string": str, "boolean": bool, "null": type(None)}
_REGLAS = {"type", "properties", "required", "additionalProperties", "enum", "const", "minimum", "maximum", "minLength", "maxLength", "pattern",
           "items", "minItems", "maxItems", "title", "description", "$schema", "default", "examples"}


def _es(valor, tipo):
    if tipo in ("integer", "number"):
        return not isinstance(valor, bool) and (isinstance(valor, int) or isinstance(valor, float) and (tipo == "number" or valor.is_integer()))
    if tipo not in _TIPOS:
        raise ValueError(f"«{tipo}» no es un tipo de JSON Schema. Son: object, array, string, integer, number, boolean y null")
    return isinstance(valor, _TIPOS[tipo])


def _igual(a, b):  # en JSON, 1 y true no son lo mismo
    return type(a) is type(b) and a == b or _es(a, "number") and _es(b, "number") and a == b


def _revisar(valor, esquema, donde):
    if not isinstance(esquema, dict):
        raise ValueError(f"El esquema de {donde} tiene que ser un diccionario")
    for regla in esquema:
        if regla not in _REGLAS:
            raise ValueError(f"Este validador no conoce la regla «{regla}»")
    tipos = esquema.get("type")
    if tipos is not None:
        tipos = tipos if isinstance(tipos, list) else [tipos]
        if not any(_es(valor, t) for t in tipos):
            return [f"{donde}: se esperaba {' o '.join(tipos)} y llegó {json.dumps(valor, ensure_ascii=False)}"]
    malo = []
    if "enum" in esquema and not any(_igual(valor, x) for x in esquema["enum"]):
        malo.append(f"{donde}: {json.dumps(valor, ensure_ascii=False)} no está entre los valores permitidos")
    if "const" in esquema and not _igual(valor, esquema["const"]):
        malo.append(f"{donde}: tiene que ser {json.dumps(esquema['const'], ensure_ascii=False)}")
    if _es(valor, "number"):
        if "minimum" in esquema and valor < esquema["minimum"]:
            malo.append(f"{donde}: {valor} es menor que {esquema['minimum']}")
        if "maximum" in esquema and valor > esquema["maximum"]:
            malo.append(f"{donde}: {valor} es mayor que {esquema['maximum']}")
    if isinstance(valor, str):
        if len(valor) < esquema.get("minLength", 0):
            malo.append(f"{donde}: el texto es demasiado corto")
        if len(valor) > esquema.get("maxLength", math.inf):
            malo.append(f"{donde}: el texto es demasiado largo")
        if "pattern" in esquema and not re.search(esquema["pattern"], valor):
            malo.append(f"{donde}: «{valor}» no tiene la forma {esquema['pattern']}")
    if isinstance(valor, list):
        if len(valor) < esquema.get("minItems", 0):
            malo.append(f"{donde}: faltan elementos")
        if len(valor) > esquema.get("maxItems", math.inf):
            malo.append(f"{donde}: sobran elementos")
        for i, x in enumerate(valor if "items" in esquema else []):
            malo += _revisar(x, esquema["items"], f"{donde}[{i}]")
    if isinstance(valor, dict):
        campos = esquema.get("properties", {})
        malo += [f"{donde}: falta el campo obligatorio «{c}»" for c in esquema.get("required", []) if c not in valor]
        for c, x in valor.items():
            if c in campos:
                malo += _revisar(x, campos[c], c if donde == "dato" else f"{donde}.{c}")
            elif esquema.get("additionalProperties") is False:
                malo.append(f"{donde}: sobra el campo «{c}»")
    return malo


def validar(dato, esquema):
    """Lista de problemas del dato frente al esquema. Vacía: cumple."""
    problemas = _revisar(dato, esquema, "dato")
    _anotar("esquema", dato=json.dumps(dato, ensure_ascii=False, indent=2)[:900], problemas=problemas)
    return problemas


# ---------- MCP: JSON-RPC 2.0 en memoria ----------

def meta(nombre="taller-nexus"):
    """Los datos que el cliente manda en cada petición desde la versión 2026-07-28 de MCP."""
    return {"io.modelcontextprotocol/protocolVersion": VERSION_MCP,
            "io.modelcontextprotocol/clientInfo": {"name": nombre, "version": "1.0.0"},
            "io.modelcontextprotocol/clientCapabilities": {}}


class Transporte:
    """Lleva los mensajes del cliente al servidor como texto JSON, dentro del mismo Python.

    Un servidor MCP suele ser otro programa (stdio) o una dirección web (HTTP). El navegador no puede abrir procesos, así
    que aquí el camino es la memoria; los mensajes son los mismos.
    """

    def __init__(self, servidor):
        self.servidor = servidor

    def enviar(self, mensaje):
        ida = json.dumps(mensaje, ensure_ascii=False)
        vuelta = self.servidor(json.loads(ida))
        vuelta = None if vuelta is None else json.loads(json.dumps(vuelta, ensure_ascii=False))
        _anotar("mensaje", metodo=str(mensaje.get("method", "?")) if isinstance(mensaje, dict) else "?", ida=json.loads(ida), vuelta=vuelta)
        return vuelta


# ---------- Lo que enseña el aula ----------

def mostrar_paso(numero, herramienta, argumentos, observacion):
    _anotar("paso", numero=numero, herramienta=str(herramienta), argumentos=json.dumps(argumentos, ensure_ascii=False, default=str), observacion=str(observacion)[:400])


def mostrar_decision(accion, permitida, motivo=""):
    _anotar("decision", accion=str(accion), permitida=bool(permitida), motivo=str(motivo))


def mostrar_evals(filas):
    """filas: [{"caso": …, "criterio": …, "pasa": True, "antes": True}] («antes» es opcional)."""
    _anotar("evals", filas=[{"caso": str(f["caso"]), "criterio": str(f.get("criterio", "")), "pasa": bool(f["pasa"]),
                            "antes": None if f.get("antes") is None else bool(f["antes"])} for f in filas])
