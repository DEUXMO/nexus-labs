"""Motor del aula de QA: pytest y coverage de verdad, dentro de Pyodide.

Recibe los archivos del reto, los escribe en una carpeta suya y devuelve JSON con lo que pasó en cada prueba.
No decide si el reto está aprobado: eso lo hace comprobar.js con estos datos.
"""

import ast
import contextlib
import importlib
import io
import json
import linecache
import os
import shutil
import sys
import time

sys.dont_write_bytecode = True
import coverage
import pytest

CARPETA = "/reto"
TEXTO_MAXIMO = 600
# Complementos de pytest que el aula no usa: sin ellos cada ejecución tarda la mitad.
SIN_COMPLEMENTOS = [x for n in ("cacheprovider", "faulthandler", "junitxml", "pastebin", "doctest", "stepwise", "unittest", "logging",
                                "setuponly", "setupplan", "debugging", "legacypath", "recwarn", "warnings", "threadexception", "unraisableexception")
                    for x in ("-p", f"no:{n}")]


def _corto(valor, tope=TEXTO_MAXIMO):
    texto = valor if isinstance(valor, str) else repr(valor)
    return texto if len(texto) <= tope else texto[:tope] + "…"


def _preparar(archivos):
    """Carpeta limpia y sin restos del programa anterior en la memoria de Python."""
    os.chdir("/")
    shutil.rmtree(CARPETA, ignore_errors=True)
    os.makedirs(CARPETA)
    for nombre, codigo in archivos.items():
        with open(f"{CARPETA}/{nombre}", "w", encoding="utf-8") as f:
            f.write(codigo)
    os.chdir(CARPETA)
    if CARPETA not in sys.path:
        sys.path.insert(0, CARPETA)
    for nombre, modulo in list(sys.modules.items()):
        if str(getattr(modulo, "__file__", None) or "").startswith(CARPETA + "/"):
            del sys.modules[nombre]
    importlib.invalidate_caches()
    linecache.clearcache()


def _archivo(ruta):
    ruta = str(ruta)
    return ruta[len(CARPETA) + 1:] if ruta.startswith(CARPETA + "/") else None


class _Recolector:
    """Se engancha a pytest para guardar cada resultado con su línea, lo esperado y lo obtenido."""

    def __init__(self):
        self.pruebas = []
        self.errores = []  # archivos que ni siquiera se pudieron leer
        self.comparacion = None

    def pytest_assertrepr_compare(self, config, op, left, right):
        self.comparacion = (op, left, right)

    @pytest.hookimpl(hookwrapper=True)
    def pytest_runtest_makereport(self, item, call):
        resultado = yield
        informe = resultado.get_result()
        if informe.when != "call" and informe.outcome == "passed":
            if informe.when == "setup":
                self.comparacion = None
            return
        if informe.when == "teardown" and self.pruebas and self.pruebas[-1]["id"] == item.nodeid and self.pruebas[-1]["estado"] != "pasa":
            return
        prueba = {
            "id": item.nodeid,
            "nombre": item.name,
            "funcion": getattr(item, "originalname", None) or item.name,
            "archivo": _archivo(item.path),
            "estado": {"passed": "pasa", "failed": "falla"}.get(informe.outcome, "saltada"),
            "segundos": round(informe.duration, 3),
            "salida": _corto(informe.capstdout or ""),
            "doc": (getattr(item.obj, "__doc__", None) or "").strip(),
        }
        if call.excinfo is not None and prueba["estado"] == "falla":
            prueba.update(self._fallo(call.excinfo, prueba["archivo"]))
        if informe.when == "teardown" and self.pruebas and self.pruebas[-1]["id"] == item.nodeid:
            self.pruebas[-1] = prueba
        else:
            self.pruebas.append(prueba)

    def _fallo(self, info, archivo):
        fallo = {"tipo": info.type.__name__, "mensaje": _corto(str(info.value)), "linea": None, "en": None}
        for paso in info.traceback:
            suyo = _archivo(paso.path)
            if suyo == archivo:
                fallo["linea"] = paso.lineno + 1
            elif suyo:
                fallo["en"] = {"archivo": suyo, "linea": paso.lineno + 1}
        if issubclass(info.type, AssertionError):
            fallo["mensaje"] = _corto(str(info.value).split("\n")[0])
            if self.comparacion and self.comparacion[0] == "==" and fallo["mensaje"].startswith("assert "):
                _, obtenido, esperado = self.comparacion
                fallo["obtenido"], fallo["esperado"] = _corto(obtenido, 160), _corto(esperado, 160)
        return fallo

    def pytest_collectreport(self, report):
        if report.failed:
            self.errores.append(report)


def _revisar_escritura(archivos):
    """El primer archivo de Python que no se puede leer, con su línea."""
    for nombre, codigo in archivos.items():
        if nombre.endswith(".py"):
            try:
                compile(codigo, nombre, "exec")
            except SyntaxError as e:
                return {"tipo": type(e).__name__, "mensaje": str(e.msg), "archivo": nombre, "linea": e.lineno,
                        "columna": e.offset, "texto": (e.text or "").rstrip("\n")}
            except ValueError as e:
                return {"tipo": "ValueError", "mensaje": str(e), "archivo": nombre, "linea": None}
    return None


def _error_al_importar(archivos, pruebas):
    """pytest no pudo cargar un archivo de pruebas: se carga otra vez para saber la línea."""
    for nombre in pruebas:
        _preparar(archivos)
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                importlib.import_module(nombre[:-3])
        except BaseException as e:  # noqa: BLE001 - también SystemExit
            linea, t = None, e.__traceback__
            donde = nombre
            while t is not None:
                suyo = _archivo(t.tb_frame.f_code.co_filename)
                if suyo:
                    donde, linea = suyo, t.tb_lineno
                t = t.tb_next
            return {"tipo": type(e).__name__, "mensaje": _corto(str(e)), "archivo": donde, "linea": linea}
    return {"tipo": "Error", "mensaje": "pytest no pudo leer el archivo de pruebas", "archivo": pruebas[0] if pruebas else None, "linea": None}


def _medidas(medidor, archivos):
    destino = "/tmp/cobertura.json"
    medidor.json_report(outfile=destino)
    with open(destino, encoding="utf-8") as f:
        datos = json.load(f)["files"]
    salida = []
    for nombre in archivos:
        d = datos.get(nombre) or datos.get(f"{CARPETA}/{nombre}")
        if d is None:
            continue
        s = d["summary"]
        salida.append({
            "archivo": nombre,
            "lineas": s["num_statements"], "lineas_ok": s["covered_lines"],
            "ramas": s["num_branches"], "ramas_ok": s["covered_branches"],
            "ejecutadas": d["executed_lines"], "faltan": d["missing_lines"],
            "ramas_faltan": [list(x) for x in d["missing_branches"]],
        })
    return salida


def _correr(archivos, cobertura=None):
    empieza = time.perf_counter()
    error = _revisar_escritura(archivos)
    if error:
        return {"error": error, "pruebas": [], "segundos": 0}
    _preparar(archivos)
    de_prueba = sorted(n for n in archivos if n.startswith("test_") and n.endswith(".py"))
    recolector = _Recolector()
    medidor = None
    if cobertura:
        medidor = coverage.Coverage(branch=True, data_file=None, config_file=False, include=[f"{CARPETA}/{n}" for n in cobertura])
        medidor.start()
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            pytest.main(["-q", *SIN_COMPLEMENTOS, "--capture=sys", "--rootdir", CARPETA,
                         "-c", "/dev/null", *(f"{CARPETA}/{n}" for n in de_prueba)] if de_prueba else ["--version"], plugins=[recolector])
    finally:
        if medidor:
            medidor.stop()
    r = {"pruebas": recolector.pruebas, "segundos": round(time.perf_counter() - empieza, 2)}
    if recolector.errores:
        r["error"] = _error_al_importar(archivos, de_prueba)
    if medidor:
        # Un programa que ninguna prueba llegó a importar no tiene nada que medir.
        try:
            r["cobertura"] = _medidas(medidor, cobertura)
        except coverage.exceptions.CoverageException:
            r["cobertura"] = []
    generador = sys.modules.get("generador")
    if generador is not None and hasattr(generador, "usados"):
        r["propiedades"] = [{"nombre": n, "casos": c} for n, c in generador.usados.items()]
    return r


# ---------- Mutación: un cambio pequeño cada vez ----------

_COMPARAR = {ast.Lt: ("<", "<="), ast.LtE: ("<=", "<"), ast.Gt: (">", ">="), ast.GtE: (">=", ">"), ast.Eq: ("==", "!="), ast.NotEq: ("!=", "==")}
_OPERAR = {ast.Add: ("+", "-"), ast.Sub: ("-", "+"), ast.Mult: ("*", "+"), ast.FloorDiv: ("//", "*"), ast.Div: ("/", "*")}


def _mutantes(codigo):
    """Cambia una sola cosa por copia: comparaciones, and/or, cuentas y el número que se devuelve."""
    arbol = ast.parse(codigo)
    lineas = codigo.split("\n")
    inicio = [0]
    for linea in lineas:
        inicio.append(inicio[-1] + len(linea) + 1)

    def pos(linea, columna):  # ast cuenta bytes y el texto, letras
        return inicio[linea - 1] + len(lineas[linea - 1].encode()[:columna].decode())

    hallados = []

    def anotar(nodo, desde, hasta, viejo, nuevo):
        i = codigo.find(viejo, desde, hasta)
        if i >= 0:
            a, b = pos(nodo.lineno, nodo.col_offset), pos(nodo.end_lineno, nodo.end_col_offset)
            hallados.append((i, {"linea": codigo.count("\n", 0, i) + 1, "antes": codigo[a:b],
                                 "despues": codigo[a:i] + nuevo + codigo[i + len(viejo):b],
                                 "codigo": codigo[:i] + nuevo + codigo[i + len(viejo):]}))

    for nodo in ast.walk(arbol):
        if isinstance(nodo, ast.Compare) and len(nodo.ops) == 1 and type(nodo.ops[0]) in _COMPARAR:
            viejo, nuevo = _COMPARAR[type(nodo.ops[0])]
            anotar(nodo, pos(nodo.left.end_lineno, nodo.left.end_col_offset), pos(nodo.comparators[0].lineno, nodo.comparators[0].col_offset), viejo, nuevo)
        elif isinstance(nodo, ast.BoolOp):
            viejo, nuevo = ("or", "and") if isinstance(nodo.op, ast.Or) else ("and", "or")
            anotar(nodo, pos(nodo.values[0].end_lineno, nodo.values[0].end_col_offset), pos(nodo.values[1].lineno, nodo.values[1].col_offset), viejo, nuevo)
        elif isinstance(nodo, ast.BinOp) and type(nodo.op) in _OPERAR:
            viejo, nuevo = _OPERAR[type(nodo.op)]
            anotar(nodo, pos(nodo.left.end_lineno, nodo.left.end_col_offset), pos(nodo.right.lineno, nodo.right.col_offset), viejo, nuevo)
        elif isinstance(nodo, ast.Return) and isinstance(nodo.value, ast.Constant) and type(nodo.value.value) is int and nodo.value.value != 0:
            v = nodo.value
            anotar(nodo, pos(v.lineno, v.col_offset), pos(v.end_lineno, v.end_col_offset), codigo[pos(v.lineno, v.col_offset):pos(v.end_lineno, v.end_col_offset)], "0")
    return [m for _, m in sorted(hallados, key=lambda x: x[0])]


def _detecta(archivos):
    """Qué prueba falla con esta copia del programa, o None si todas siguen pasando."""
    r = _correr(archivos)
    if r.get("error"):
        return {"nombre": r["error"]["archivo"], "mensaje": r["error"]["mensaje"]}
    for p in r["pruebas"]:
        if p["estado"] == "falla":
            return {"nombre": p["nombre"], "mensaje": p.get("mensaje", ""), "tipo": p.get("tipo"), "esperado": p.get("esperado"), "obtenido": p.get("obtenido")}
    return None


# ---------- Lo que se puede ver en el código del alumno ----------

def _mirar(codigo):
    """Qué usa un archivo: llamadas y decoradores por su último nombre, palabras clave, y cada número escrito."""
    arbol = ast.parse(codigo)
    usa, numeros, listas = set(), {}, set()

    def ultimo(n):
        if isinstance(n, ast.Call):
            return ultimo(n.func)
        return n.attr if isinstance(n, ast.Attribute) else n.id if isinstance(n, ast.Name) else None

    for n in ast.walk(arbol):
        if isinstance(n, ast.Call):
            usa.add(ultimo(n))
            usa.update(k.arg for k in n.keywords if k.arg)
        if isinstance(n, ast.FunctionDef):
            usa.update(ultimo(d) for d in n.decorator_list)
        if isinstance(n, ast.Assert):
            usa.add("assert")
        if isinstance(n, ast.Constant) and type(n.value) is int:
            numeros[str(n.value)] = numeros.get(str(n.value), 0) + 1
    for n in arbol.body:  # listas y diccionarios sueltos, que comparten todas las pruebas
        if isinstance(n, ast.Assign) and isinstance(n.value, (ast.List, ast.Dict, ast.Set)):
            listas.update(t.id for t in n.targets if isinstance(t, ast.Name))
    return {"usa": sorted(x for x in usa if x), "numeros": numeros, "compartidas": sorted(listas)}


def atender(peticion):
    p = json.loads(peticion)
    que = p["que"]
    if que == "correr":
        r = _correr(p["archivos"], p.get("cobertura"))
    elif que == "detecta":
        r = _detecta(p["archivos"])
    elif que == "mutantes":
        r = _mutantes(p["codigo"])
    elif que == "mirar":
        r = _mirar(p["codigo"])
    else:
        raise ValueError(que)
    return json.dumps(r, ensure_ascii=False, default=str)


# La primera vez pytest carga sus complementos: se hace al preparar, y no mientras el alumno espera su resultado.
_correr({"test_arranque.py": "def test_arranque():\n    assert 1 == 1\n"})
