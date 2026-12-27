// Corrección de los retos SQL-1..8 con PostgreSQL real. Usa los mismos retos que la consola simulada
// (consulta de referencia, palabras que se practican, si cuenta el orden) de ../sql/comprobar.js:
// se aprueba cualquier forma correcta de escribirlo y ninguna que devuelva otra cosa.

const corto = (c) => String(c).toLowerCase().split('.').pop();

function firmaFilas(filas, indices, orden) {
  const f = filas.map((x) => JSON.stringify(indices.map((i) => (x[i] === undefined ? null : x[i]))));
  return JSON.stringify(orden ? f : f.sort());
}

const ok = (msg) => ({ ok: true, msg });
const no = (msg) => ({ ok: false, msg });

function compararSelect(reto, res, ref) {
  if (res.tipo !== 'select') return no('Este reto se resuelve con un SELECT. ' + reto.mal);
  const mias = res.columnas.map(corto);
  const suyas = ref.columnas.map(corto);
  let mioIdx = mias.map((_, i) => i);
  let refIdx = suyas.map((_, i) => i);
  if (mias.join() !== suyas.join()) {
    const sirve = reto.columnasLibres && mias.every((c) => suyas.indexOf(c) >= 0);
    if (!sirve) {
      return no('El resultado debe tener ' + (suyas.length === 1 ? 'la columna ' : 'las columnas, en este orden: ') + suyas.join(', ') +
        '. El tuyo tiene: ' + mias.join(', ') + '.');
    }
    refIdx = mias.map((c) => suyas.indexOf(c));
  }
  if (res.total !== ref.total) {
    return no(reto.mal + ' Tu consulta devolvió ' + res.total + (res.total === 1 ? ' fila' : ' filas') + ' y se esperaban ' + ref.total + '.');
  }
  return firmaFilas(res.filas, mioIdx, reto.orden) === firmaFilas(ref.filas, refIdx, reto.orden) ? ok(reto.bien) : no(reto.mal);
}

// Ejecuta en una base recién puesta y devuelve el resultado, la huella de la base y si quedó una transacción abierta.
async function correr(motor, sql, extra) {
  await motor.reiniciar(extra);
  const res = await motor.ejecutar(sql);
  const huella = res.ok ? await motor.firma() : null;
  const abierta = await motor.cerrarTransaccion();
  return { res, huella, abierta };
}

export async function validar(motor, datos, id, sql) {
  const reto = datos.retos[id];
  if (!reto) return no('No se encontró el validador para este reto.');
  const entrada = String(sql || '');
  if (entrada.length > 65536) return no('La consulta es demasiado larga (máximo 64 KB).');
  const mio = await correr(motor, entrada);
  if (!mio.res.ok) return no(mio.res.error);
  const texto = datos.norm(entrada);
  const falta = (reto.usa || []).filter((p) => !new RegExp('\\b' + p.replace(' ', '\\s+(OUTER\\s+)?') + '\\b').test(texto));
  const ref = await correr(motor, reto.ref);
  if (ref.res.tipo === 'select') {
    let r = compararSelect(reto, mio.res, ref.res);
    if (r.ok) {
      // Segunda pasada con más filas: no aprueba una consulta que acierta por casualidad.
      const mio2 = await correr(motor, entrada, datos.otrosDatos);
      const ref2 = await correr(motor, reto.ref, datos.otrosDatos);
      if (!mio2.res.ok || !compararSelect(reto, mio2.res, ref2.res).ok) {
        r = no('Con estos datos sale bien, pero con otras filas daría un resultado equivocado. ' + reto.mal);
      }
    }
    await motor.reiniciar();
    return r.ok && falta.length ? no('El resultado es correcto, pero este reto practica ' + falta.join(' y ') + '. ' + reto.mal) : r;
  }
  await motor.reiniciar();
  if (mio.abierta) return no('La transacción quedó abierta: ciérrala con COMMIT o ROLLBACK.');
  if (mio.huella !== ref.huella || falta.length) return no(reto.mal);
  return ok(reto.bien);
}
