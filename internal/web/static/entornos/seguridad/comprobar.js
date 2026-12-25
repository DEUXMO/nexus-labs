(function (root) {
  'use strict';

  var IDS = [];
  for (var n = 1; n <= 16; n++) {
    for (var p = 1; p <= 4; p++) {
      IDS.push('SEG-' + n + '.' + p + '.1');
    }
  }

  function hasCmd(cmds, re) {
    for (var i = 0; i < cmds.length; i++) {
      if (re.test(cmds[i])) return true;
    }
    return false;
  }

  function validar(id, codigo, simOpt, resOpt, escenarioOpt) {
    if (IDS.indexOf(id) < 0) {
      return { ok: false, msg: 'Validador no reconocido: ' + id };
    }
    var raw = String(codigo == null ? '' : codigo);
    if (raw.length > root.SeguridadSim.MAX_INPUT) {
      return { ok: false, msg: 'La entrada supera el límite máximo de 64 KB.' };
    }
    var sim = simOpt || root.SeguridadSim.create(escenarioOpt);
    var res = resOpt;
    if (!res) {
      sim.reiniciar();
      res = sim.ejecutar(raw);
    }
    var st = res.estado || {};
    var cmds = st.comandos || [];

    if (cmds.length === 0) {
      return { ok: false, msg: 'Escribe un comando de laboratorio y pulsa Enter.' };
    }
    if (st.blockedOutOfScope) {
      return { ok: false, msg: 'Tu comando apuntó fuera del rango autorizado. Pulsa «Reiniciar», revisa scope.txt e inténtalo de nuevo.' };
    }

    var m = /^SEG-(\d+)\.(\d+)\.1$/.exec(id);
    var niv = Number(m[1]);
    var paso = Number(m[2]);

    // Reglas específicas de SEG-1..SEG-4 y SEG-16
    if (niv === 1) {
      if (paso === 1) {
        return hasCmd(cmds, /^ls\b/i)
          ? { ok: true, msg: '¡Listo! Listaste los archivos del laboratorio.' }
          : { ok: false, msg: 'Usa «ls» para listar los archivos disponibles.' };
      }
      if (paso === 2) {
        return st.scopeChecked
          ? { ok: true, msg: 'Alcance autorizado confirmado en scope.txt.' }
          : { ok: false, msg: 'Lee el archivo scope.txt con «cat scope.txt».' };
      }
      if (paso === 3) {
        return st.verifyDone
          ? { ok: true, msg: 'Reglas de compromiso revisadas en notas_roe.md.' }
          : { ok: false, msg: 'Lee notas_roe.md con «cat notas_roe.md».' };
      }
      return (st.scopeChecked && st.verifyDone && st.flagCaptured)
        ? { ok: true, msg: '¡Nivel SEG-1 completado!' }
        : { ok: false, msg: 'Asegúrate de leer scope.txt, notas_roe.md y flag.txt.' };
    }

    if (niv === 2) {
      if (paso === 1) return st.scopeChecked ? { ok: true, msg: 'Alcance verificado.' } : { ok: false, msg: 'Ejecuta «cat scope.txt».' };
      if (paso === 2) return st.enumDone ? { ok: true, msg: 'Triada CIA revisada.' } : { ok: false, msg: 'Lee triada_cia.txt con «cat triada_cia.txt».' };
      if (paso === 3) return st.verifyDone ? { ok: true, msg: 'Rutas del laboratorio revisadas.' } : { ok: false, msg: 'Consulta la tabla de rutas con «ip route».' };
      return (st.scopeChecked && st.verifyDone && st.flagCaptured)
        ? { ok: true, msg: '¡Nivel SEG-2 completado!' }
        : { ok: false, msg: 'Confirma scope.txt, ip route y luego cat flag.txt.' };
    }

    if (niv === 3) {
      if (paso === 1) return st.scopeChecked ? { ok: true, msg: 'Servidor confirmado.' } : { ok: false, msg: 'Ejecuta «cat scope.txt».' };
      if (paso === 2) return st.enumDone ? { ok: true, msg: 'Intentos fallidos detectados en auth.log.' } : { ok: false, msg: 'Filtra con «grep Failed auth.log».' };
      if (paso === 3) return st.verifyDone ? { ok: true, msg: 'Recomendación defensiva revisada.' } : { ok: false, msg: 'Lee defensa.txt con «cat defensa.txt».' };
      return (st.scopeChecked && st.enumDone && st.verifyDone && st.flagCaptured)
        ? { ok: true, msg: '¡Nivel SEG-3 completado!' }
        : { ok: false, msg: 'Ejecuta scope.txt, grep Failed auth.log, cat defensa.txt y cat flag.txt.' };
    }

    if (niv === 4) {
      if (paso === 1) return st.scopeChecked ? { ok: true, msg: 'Alcance confirmado.' } : { ok: false, msg: 'Ejecuta «cat scope.txt».' };
      if (paso === 2) return st.enumDone ? { ok: true, msg: 'Puertos escuchando revisados.' } : { ok: false, msg: 'Lista puertos con «ss -tuln».' };
      if (paso === 3) return st.port8080Closed ? { ok: true, msg: 'Puerto 8080/tcp bloqueado con UFW.' } : { ok: false, msg: 'Bloquea el puerto con «ufw deny 8080/tcp».' };
      return (st.scopeChecked && st.enumDone && st.port8080Closed && st.flagCaptured)
        ? { ok: true, msg: '¡Nivel SEG-4 completado!' }
        : { ok: false, msg: 'Confirma scope.txt, ss -tuln, ufw deny 8080/tcp y cat flag.txt.' };
    }

    if (niv === 16) {
      if (paso === 1) return st.scopeChecked ? { ok: true, msg: 'Alcance del reporte confirmado.' } : { ok: false, msg: 'Ejecuta «cat scope.txt».' };
      if (paso === 2) return (st.cvssScore !== null) ? { ok: true, msg: 'Severidad CVSS 3.1 calculada.' } : { ok: false, msg: 'Ejecuta «cvss AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:L/A:N».' };
      if (paso === 3) return st.reporteGenerado ? { ok: true, msg: 'Reporte Purple Team generado.' } : { ok: false, msg: 'Ejecuta «reporte».' };
      return (st.scopeChecked && st.cvssScore !== null && st.reporteGenerado && st.flagCaptured)
        ? { ok: true, msg: '¡Ruta de Ciberseguridad completada!' }
        : { ok: false, msg: 'Completa scope.txt, cvss, reporte y cat flag.txt.' };
    }

    // Misiones Red Team CTF (SEG-5..SEG-15 -> T17..T27)
    if (paso === 1) {
      return st.scopeChecked
        ? { ok: true, msg: 'Alcance autorizado confirmado en scope.txt.' }
        : { ok: false, msg: 'Confirma primero el alcance leyendo «cat scope.txt».' };
    }
    if (paso === 2) {
      return st.enumDone
        ? { ok: true, msg: 'Enumeración completada en el entorno aislado.' }
        : { ok: false, msg: 'Ejecuta el comando de enumeración sugerido en la pista.' };
    }
    if (paso === 3) {
      return st.verifyDone
        ? { ok: true, msg: 'Hallazgo validado de forma segura.' }
        : { ok: false, msg: 'Ejecuta el comando de validación sugerido en la pista.' };
    }
    return (st.scopeChecked && st.enumDone && st.verifyDone && st.flagCaptured)
      ? { ok: true, msg: '¡Misión completada! Flag verificada.' }
      : { ok: false, msg: 'Completa alcance, enumeración, validación y luego «cat flag.txt».' };
  }

  root.SeguridadComprobar = {
    ids: IDS,
    validar: validar
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
