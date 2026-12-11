'use strict';

const Datos = {
  EST: ['NO', 'SI', 'NC'],
  SIN_MOTIVO: 'Sin dato (histórico)',
  NO_EVALUADO: ['Otro turno', 'Ausente', 'Franco / licencia', 'No aplica'],

  fecha(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  },

  normalizar(c) {
    const epps = c.epps || [];
    const grupos = c.grupos || {};
    const personas = (c.personas || []).map(p => {
      const s = new Set([].concat(grupos[p.g1] || [], grupos[p.g2] || []));
      return Object.assign({}, p, { req: epps.filter(e => s.has(e)), grupoTxt: [p.g1, p.g2].filter(Boolean).join(' + ') });
    });
    const porDni = new Map(personas.map(p => [p.dni, p]));
    const motivos = c.config.motivos;
    const controles = (c.controles || []).map(r => {
      const items = (r[14] || []).map(x => ({ epp: epps[x[0]], est: this.EST[x[1]], motivo: x[2] >= 0 ? motivos[x[2]] : '', entrega: x[3] ? this.fecha(x[3]) : null, entrego: x[4] })).filter(x => x.epp);
      const ex = items.filter(x => x.est !== 'NC');
      const ok = ex.filter(x => x.est === 'SI').length;
      const per = porDni.get(r[3]);
      return {
        id: r[0], fecha: this.fecha(r[1]), iso: r[1], turno: r[2] || 'Sin dato', dni: r[3], persona: r[4] || (per && per.nombre) || '', sector: r[5] || 'Sin sector', puesto: r[6] || 'Sin puesto',
        grupos: r[7], g1: (r[7] || '').split(' + ')[0] || 'Sin grupo', asistencia: r[8], obs: r[9], controlador: r[10] || 'Sin dato', registrado: r[11] ? new Date(r[11]) : null,
        origen: r[12], migrado: /^Migraci/.test(r[12] || ''), revisar: r[13], items, ex: ex.length, ok, pct: ex.length ? ok / ex.length : null
      };
    }).filter(x => x.fecha).sort((a, b) => a.fecha - b.fecha || a.persona.localeCompare(b.persona));
    const uniq = (arr, orden) => { const u = Array.from(new Set(arr.filter(Boolean))); return orden ? orden.filter(x => u.includes(x)).concat(u.filter(x => !orden.includes(x)).sort()) : u.sort((a, b) => a.localeCompare(b, 'es')); };
    const M = {
      version: c.version, generado: new Date(c.generado || Date.now()), config: c.config, epps, grupos, nombresGrupo: Object.keys(grupos),
      personas, porDni, controles, calidad: c.calidad || [], perfil: c.perfil,
      listas: {
        sector: uniq(controles.map(x => x.sector).concat(personas.map(p => p.sector)), c.sectores),
        puesto: uniq(controles.map(x => x.puesto).concat(personas.map(p => p.puesto))),
        epp: epps.slice(),
        turno: uniq(controles.map(x => x.turno), c.config.turnos),
        controlador: uniq(controles.map(x => x.controlador))
      }
    };
    return M;
  },

  filtrar(M, F, r, sinGrupo) {
    return M.controles.filter(c =>
      (!r || ((!r.desde || c.fecha >= r.desde) && (!r.hasta || c.fecha <= r.hasta))) &&
      (sinGrupo || F.grupo === '*' || c.g1 === F.grupo || (c.grupos || '').split(' + ').includes(F.grupo)) &&
      (!F.sector.length || F.sector.includes(c.sector)) &&
      (!F.puesto.length || F.puesto.includes(c.puesto)) &&
      (!F.turno.length || F.turno.includes(c.turno)) &&
      (!F.controlador.length || F.controlador.includes(c.controlador)));
  },

  items(ctrls, F) {
    const out = [];
    ctrls.forEach(c => {
      if (c.asistencia !== 'Controlado') return;
      c.items.forEach(it => { if (it.est !== 'NC' && (!F.epp.length || F.epp.includes(it.epp))) out.push({ c, it }); });
    });
    return out;
  },

  pctCtrl(c, F) {
    const ex = c.items.filter(it => it.est !== 'NC' && (!F.epp.length || F.epp.includes(it.epp)));
    return ex.length ? ex.filter(it => it.est === 'SI').length / ex.length : null;
  },

  activosFiltro(M, F) {
    return M.personas.filter(p => p.activo &&
      (F.grupo === '*' || p.g1 === F.grupo || p.g2 === F.grupo) &&
      (!F.sector.length || F.sector.includes(p.sector)) &&
      (!F.puesto.length || F.puesto.includes(p.puesto)));
  },

  kpis(M, F, r) {
    const ctrls = this.filtrar(M, F, r);
    const its = this.items(ctrls, F);
    const si = its.filter(x => x.it.est === 'SI').length;
    const evaluados = ctrls.filter(c => c.asistencia === 'Controlado' && this.pctCtrl(c, F) != null);
    const completos = evaluados.filter(c => this.pctCtrl(c, F) === 1).length;
    const dias = new Map();
    ctrls.forEach(c => { if (!dias.has(c.iso)) dias.set(c.iso, new Set()); dias.get(c.iso).add(c.dni); });
    const base = this.activosFiltro(M, F).length;
    const cob = dias.size && base ? Array.from(dias.values()).reduce((s, set) => s + Math.min(1, set.size / base), 0) / dias.size : null;
    return {
      controles: ctrls.length, evaluados: evaluados.length, items: its.length, si, no: its.length - si,
      cumplimiento: its.length ? si / its.length : null,
      completos, pctCompletos: evaluados.length ? completos / evaluados.length : null,
      personas: new Set(evaluados.map(c => c.dni)).size, dias: dias.size, cobertura: cob, base,
      noEvaluados: ctrls.length - evaluados.length
    };
  },

  escala(r, ctrls) {
    const d0 = r && r.desde ? r.desde : ctrls.length ? ctrls[0].fecha : null;
    const d1 = r && r.hasta ? r.hasta : ctrls.length ? ctrls[ctrls.length - 1].fecha : null;
    const dias = d0 && d1 ? (d1 - d0) / DIA : 0;
    return dias > 400 ? 'mes' : dias > 70 ? 'semana' : 'día';
  },

  claveTiempo(d, esc) {
    if (esc === 'mes') return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    if (esc === 'semana') { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return isoDia(x); }
    return isoDia(d);
  },

  etiquetaTiempo(k, esc) {
    if (esc === 'mes') { const [a, m] = k.split('-'); return MESES[Number(m) - 1] + ' ' + a.slice(2); }
    const d = this.fecha(k);
    return (esc === 'semana' ? 'sem ' : '') + d.getDate() + ' ' + MESES[d.getMonth()];
  },

  tendencia(M, F, r) {
    const ctrls = this.filtrar(M, F, r);
    const esc = this.escala(r, ctrls);
    const g = new Map();
    ctrls.forEach(c => {
      const k = this.claveTiempo(c.fecha, esc);
      if (!g.has(k)) g.set(k, { si: 0, n: 0, per: new Set() });
      const o = g.get(k);
      if (c.asistencia === 'Controlado') o.per.add(c.dni);
      c.items.forEach(it => { if (c.asistencia === 'Controlado' && it.est !== 'NC' && (!F.epp.length || F.epp.includes(it.epp))) { o.n++; if (it.est === 'SI') o.si++; } });
    });
    const claves = Array.from(g.keys()).sort();
    return { escala: esc, claves, etiquetas: claves.map(k => this.etiquetaTiempo(k, esc)), pct: claves.map(k => g.get(k).n ? g.get(k).si / g.get(k).n : null), n: claves.map(k => g.get(k).per.size) };
  },

  porDim(M, F, r, dim) {
    const its = this.items(this.filtrar(M, F, r, dim === 'g1'), F);
    const g = new Map();
    its.forEach(({ c, it }) => {
      const k = dim === 'epp' ? it.epp : c[dim];
      if (!g.has(k)) g.set(k, { k, si: 0, n: 0, per: new Set() });
      const o = g.get(k);
      o.n++;
      o.per.add(c.dni);
      if (it.est === 'SI') o.si++;
    });
    return Array.from(g.values()).map(o => Object.assign(o, { pct: o.si / o.n, no: o.n - o.si, personas: o.per.size })).sort((a, b) => a.pct - b.pct || b.n - a.n);
  },

  matriz(M, F, r) {
    const its = this.items(this.filtrar(M, F, r, true), F);
    const filas = M.nombresGrupo.filter(g => its.some(x => x.c.g1 === g));
    const cols = M.epps.filter(e => its.some(x => x.it.epp === e));
    const celda = {};
    its.forEach(({ c, it }) => {
      const k = c.g1 + '|' + it.epp;
      const o = celda[k] = celda[k] || { si: 0, n: 0 };
      o.n++;
      if (it.est === 'SI') o.si++;
    });
    return { filas, cols, celda };
  },

  motivos(M, F, r) {
    const m = new Map();
    this.items(this.filtrar(M, F, r), F).forEach(({ it }) => {
      if (it.est !== 'NO') return;
      const k = it.motivo || this.SIN_MOTIVO;
      m.set(k, (m.get(k) || 0) + 1);
    });
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  },

  reincidencias(M, F) {
    const cfg = (window.CONFIG && CONFIG.REINCIDENCIA) || { ultimos: 5, minimo: 3 };
    const ctrls = this.filtrar(M, F, null).filter(c => c.asistencia === 'Controlado' && this.pctCtrl(c, F) != null);
    const por = new Map();
    ctrls.forEach(c => { if (!por.has(c.dni)) por.set(c.dni, []); por.get(c.dni).push(c); });
    const out = [];
    por.forEach((lista, dni) => {
      const ult = lista.slice(-cfg.ultimos);
      const malos = ult.filter(c => this.pctCtrl(c, F) < 1);
      if (malos.length < cfg.minimo) return;
      const cuenta = {};
      malos.forEach(c => c.items.forEach(it => { if (it.est === 'NO' && (!F.epp.length || F.epp.includes(it.epp))) cuenta[it.epp] = (cuenta[it.epp] || 0) + 1; }));
      const eppTop = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]);
      const u = lista[lista.length - 1];
      out.push({ dni, persona: u.persona, sector: u.sector, g1: u.g1, malos: malos.length, de: ult.length, epps: eppTop.map(e => ({ epp: e, n: cuenta[e] })), ultimo: u.fecha, racha: this.racha(lista, F) });
    });
    return out.sort((a, b) => b.malos / b.de - a.malos / a.de || b.racha - a.racha || b.ultimo - a.ultimo);
  },

  racha(lista, F) {
    let n = 0;
    for (let i = lista.length - 1; i >= 0; i--) { if (this.pctCtrl(lista[i], F) < 1) n++; else break; }
    return n;
  },

  faltantes(M) {
    const mf = M.config.motivosFaltante || [];
    const g = new Map();
    M.controles.forEach(c => c.items.forEach(it => {
      if (it.est !== 'NO' || !mf.includes(it.motivo) || it.entrega) return;
      const k = c.dni + '|' + it.epp;
      const o = g.get(k) || { dni: c.dni, persona: c.persona, sector: c.sector, g1: c.g1, epp: it.epp, desde: c.fecha, ultimo: c.fecha, motivo: it.motivo, veces: 0 };
      o.veces++;
      if (c.fecha < o.desde) o.desde = c.fecha;
      if (c.fecha >= o.ultimo) { o.ultimo = c.fecha; o.motivo = it.motivo; }
      g.set(k, o);
    }));
    return Array.from(g.values()).sort((a, b) => a.desde - b.desde);
  },

  entregas(M) {
    const g = new Map();
    M.controles.forEach(c => c.items.forEach(it => {
      if (!it.entrega) return;
      const k = c.dni + '|' + it.epp + '|' + isoDia(it.entrega);
      if (!g.has(k)) g.set(k, { persona: c.persona, epp: it.epp, fecha: it.entrega, por: it.entrego });
    }));
    return Array.from(g.values()).sort((a, b) => b.fecha - a.fecha);
  },

  historial(M, dni) {
    return M.controles.filter(c => c.dni === dni).sort((a, b) => b.fecha - a.fecha);
  },

  personasResumen(M, F, r) {
    const ctrls = this.filtrar(M, F, r);
    const por = new Map();
    ctrls.forEach(c => { if (!por.has(c.dni)) por.set(c.dni, []); por.get(c.dni).push(c); });
    const reinc = new Set(this.reincidencias(M, F).map(x => x.dni));
    const falt = new Map();
    this.faltantes(M).forEach(f => falt.set(f.dni, (falt.get(f.dni) || 0) + 1));
    const base = this.activosFiltro(M, F);
    const dnis = new Set(base.map(p => p.dni).concat(Array.from(por.keys())));
    return Array.from(dnis).map(dni => {
      const p = M.porDni.get(dni);
      const l = por.get(dni) || [];
      const ev = l.filter(c => c.asistencia === 'Controlado');
      const its = this.items(ev, F);
      const si = its.filter(x => x.it.est === 'SI').length;
      const u = l[l.length - 1];
      return {
        dni, persona: (p && p.nombre) || (u && u.persona) || dni, sector: p ? p.sector : u.sector, puesto: p ? p.puesto : u.puesto, grupo: p ? p.grupoTxt : u.grupos, activo: p ? p.activo : false,
        controles: ev.length, registros: l.length, pct: its.length ? si / its.length : null, no: its.length - si, ultimo: u ? u.fecha : null, ultimoPct: u ? this.pctCtrl(u, F) : null,
        reincidente: reinc.has(dni), faltantes: falt.get(dni) || 0, revisar: l.some(c => c.revisar)
      };
    });
  }
};
