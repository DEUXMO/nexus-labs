"""Motor del laboratorio de IA: corre los archivos del reto dentro de Pyodide y devuelve JSON con lo que pasó.

«correr» ejecuta el programa principal y «probar» una sola comprobación. No decide si el reto está aprobado: eso lo hace
comprobar.js.
"""

import contextlib
import importlib
import io
import json
import linecache
import math
import os
import shutil
import sys

import nexus_ia

sys.dont_write_bytecode = True
CARPETA = "/reto"
TEXTO_MAXIMO = 8000


def _corto(valor, tope=160):
    texto = repr(valor)
    return texto if len(texto) <= tope else texto[:tope] + "…"


def _preparar(archivos):
    """Carpeta limpia y sin restos del programa anterior en la memoria de Python."""
    os.chdir("/")
    shutil.rmtree(CARPETA, ignore_errors=True)
    for nombre, codigo in archivos.items():
        ruta = f"{CARPETA}/{nombre}"
        os.makedirs(os.path.dirname(ruta), exist_ok=True)
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(codigo)
    os.chdir(CARPETA)
    if CARPETA not in sys.path:
        sys.path.insert(0, CARPETA)
    for nombre, modulo in list(sys.modules.items()):
        if str(getattr(modulo, "__file__", None) or "").startswith(CARPETA + "/"):
            del sys.modules[nombre]
    importlib.invalidate_caches()
    linecache.clearcache()
    importlib.reload(nexus_ia)  # lo que el reto anterior haya cambiado en la biblioteca no pasa a este


def _revisar_escritura(archivos):
    """El primer archivo de Python que no se puede leer, con su línea."""
    for nombre, codigo in archivos.items():
        if nombre.endswith(".py"):
            try:
                compile(codigo, nombre, "exec")
            except (SyntaxError, ValueError) as e:
                return {"tipo": type(e).__name__, "mensaje": str(getattr(e, "msg", e)), "archivo": nombre, "linea": getattr(e, "lineno", None)}
    return None


def _error(e, suyos=()):
    """El error con la última línea que pertenece al reto; si pasó por un archivo del alumno, la de ese."""
    donde, t = None, e.__traceback__
    while t is not None:
        ruta = t.tb_frame.f_code.co_filename
        if ruta.startswith(CARPETA + "/"):
            nombre = ruta[len(CARPETA) + 1:]
            if nombre in suyos or not donde or donde[0] not in suyos:
                donde = (nombre, t.tb_lineno)
        t = t.tb_next
    if isinstance(e, RecursionError):
        mensaje = "maximum recursion depth exceeded"
    else:
        mensaje = str(e)[:600]
    return {"tipo": type(e).__name__, "mensaje": mensaje, "archivo": donde and donde[0], "linea": donde and donde[1]}


def _correr(archivos, principal, suyos):
    error = _revisar_escritura(archivos)
    if error:
        return {"error": error, "salida": "", "traza": []}
    _preparar(archivos)
    salida = io.StringIO()
    r = {}
    try:
        with contextlib.redirect_stdout(salida), contextlib.redirect_stderr(salida):
            ruta = f"{CARPETA}/{principal}"
            exec(compile(archivos[principal], ruta, "exec"), {"__name__": "__main__", "__file__": ruta})
    except BaseException as e:  # noqa: BLE001 - también SystemExit
        r["error"] = _error(e, suyos)
    texto = salida.getvalue()
    r["salida"] = texto if len(texto) <= TEXTO_MAXIMO else texto[:TEXTO_MAXIMO] + "\n… (se cortó: era demasiado texto)"
    r["traza"] = nexus_ia.traza
    return r


# ---------- Comprobaciones: lo que pueden usar las pruebas de un reto ----------

class _Falta(Exception):
    """La comprobación no se cumple, con el motivo en palabras para quien aprende."""


def debe(condicion, motivo):
    if not condicion:
        raise _Falta(motivo)


def igual(obtenido, esperado, caso):
    if obtenido is None and esperado is not None:
        raise _Falta(f"{caso}: no devolvió nada. ¿Falta un **return**?")
    if type(obtenido) is bool and type(esperado) is not bool or obtenido != esperado:
        raise _Falta(f"{caso}: se esperaba `{_corto(esperado)}` y salió `{_corto(obtenido)}`.")


def cerca(obtenido, esperado, caso):
    if obtenido is None:
        raise _Falta(f"{caso}: no devolvió nada. ¿Falta un **return**?")
    if not isinstance(obtenido, (int, float)) or not math.isclose(obtenido, esperado, abs_tol=0.005):
        raise _Falta(f"{caso}: se esperaba {esperado:.2f} y salió `{_corto(obtenido)}`.")


def _probar(archivos, codigo, suyos):
    _preparar(archivos)
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            exec(compile(codigo, "comprobacion", "exec"), {"debe": debe, "igual": igual, "cerca": cerca, "ia": nexus_ia, "json": json})
    except _Falta as e:
        return {"falta": str(e)}
    except BaseException as e:  # noqa: BLE001
        error = _error(e, suyos)
        # Un fallo que no pasó por ningún archivo del reto suele ser que su respuesta no tiene la forma pedida.
        return {"error": error} if error["archivo"] else {"falta": None, "interno": f"{error['tipo']}: {error['mensaje']}"}
    return {}


def atender(peticion):
    p = json.loads(peticion)
    if p["que"] == "correr":
        r = _correr(p["archivos"], p["principal"], p["suyos"])
    elif p["que"] == "probar":
        r = _probar(p["archivos"], p["codigo"], p["suyos"])
    else:
        raise ValueError(p["que"])
    return json.dumps(r, ensure_ascii=False, default=str)
