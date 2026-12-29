'use strict';

const Datos = {
  EST: ['NO', 'SI', 'NC'],
  SIN_MOTIVO: 'Sin dato (histórico)',
  LEGADO: { 'Mañana': 'T2', 'Tarde': 'T3', 'Noche': 'T1' },
  DIAS_AVISO: 30,

  fecha(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  },

  turnoActual(d) {
    const x = d || new Date();
    const h = x.getHours();
    const f = new Date(x.getFullYear(), x.getMonth(), x.getDate());
    if (h >= 22) { f.setDate(f.getDate() + 1); return { turno: 'T1', fecha: f }; }
    if (h < 6) return { turno: 'T1', fecha: f };
    return { turno: h < 14 ? 'T2' : 'T3', fecha: f };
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
      const items = (r[14] || []).map(x => ({ epp: epps[x[0]], est: this.EST[x[1]], motivo: x[2] >= 0 ? motivos[x[2]] : '', entrega: x[3] ? this.fecha(x[3]) : null, entrego: x[4], oblig: x[5] === 1, asig: x[6] === 1, obs: x[7] || '' })).filter(x => x.epp);
      const ob = items.filter(x => x.oblig && x.est !== 'NC');
      const ok = ob.filter(x => x.est === 'SI').length;
      const per = porDni.get(r[3]);
      const turno = this.LEGADO[r[2]] || r[2] || 'Sin dato';
      return {
        id: r[0], fecha: this.fecha(r[1]), iso: r[1], turno, insp: r[1] + '|' + turno, dni: r[3], persona: r[4] || (per && per.nombre) || '', sector: r[5] || 'Sin sector', puesto: r[6] || 'Sin puesto',
        grupos: r[7], g1: (r[7] || '').split(' + ')[0] || 'Sin grupo', asistencia: r[8], obs: r[9], controlador: r[10] || 'Sin dato', registrado: r[11] ? new Date(r[11]) : null,
        origen: r[12], migrado: /^Migraci/.test(r[12] || ''), revisar: r[13], items, ex: ob.length, ok, pct: ob.length ? ok / ob.length : null
      };
    }).filter(x => x.fecha).sort((a, b) => a.fecha - b.fecha || a.turno.localeCompare(b.turno) || a.persona.localeCompare(b.persona));
    const articulos = (c.articulos || []).map(a => ({ id: a[0], epp: a[1], marca: a[2], modelo: a[3], talle: a[4], carac: a[5], min: a[6], activo: a[7] === 1, obs: a[8], stock: a[9], dep: a[10] || 'CMP' }));
    articulos.forEach(a => { a.desc = [a.marca, a.modelo].filter(Boolean).join(' ') || a.epp; });
    const entregas = (c.entregas || []).map(e => ({ id: e[0], fecha: this.fecha(e[1]), dni: e[2], persona: e[3] || (porDni.get(e[2]) || {}).nombre || '', epp: e[4], art: e[5], desc: e[6], talle: e[7], cant: e[8], vida: e[9], prox: this.fecha(e[10]), motivo: e[11], idCtrl: e[12], entrego: e[13], obs: e[14] })).filter(e => e.fecha).sort((a, b) => a.fecha - b.fecha);
    const movimientos = (c.movimientos || []).map(m => ({ id: m[0], fecha: this.fecha(m[1]), tipo: m[2], art: m[3], cant: m[4], prov: m[5], remito: m[6], dni: m[7], persona: m[8], usuario: m[9], obs: m[10] })).filter(m => m.fecha).sort((a, b) => b.fecha - a.fecha);
    const uniq = (arr, orden) => { const u = Array.from(new Set(arr.filter(Boolean))); return orden ? orden.filter(x => u.includes(x)).concat(u.filter(x => !orden.includes(x)).sort()) : u.sort((a, b) => a.localeCompare(b, 'es')); };
    return {
      version: c.version, generado: new Date(c.generado || Date.now()), config: c.config, epps, eppsGrupo: c.eppsGrupo || epps.slice(), depositos: c.depositos && c.depositos.length ? c.depositos : ['CMP'], puestos: c.puestos && Object.keys(c.puestos).length ? c.puestos : personas.reduce((o, p) => { if (p.puesto && p.g1 && !o[p.puesto]) o[p.puesto] = p.g1; return o; }, {}), sectoresLista: c.sectores || [], grupos, nombresGrupo: Object.keys(grupos), cfgEpp: c.config.epp || {},
      personas, porDni, controles, articulos, entregas, movimientos, calidad: c.calidad || [], perfil: c.perfil,
      listas: {
        sector: uniq(controles.map(x => x.sector).concat(personas.map(p => p.sector)), c.sectores),
        puesto: uniq(controles.map(x => x.puesto).concat(personas.map(p => p.puesto))),
        epp: epps.slice(),
        turno: uniq(controles.map(x => x.turno), c.config.turnos),
        controlador: uniq(controles.map(x => x.controlador))
      }
    };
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
      c.items.forEach(it => { if (it.oblig && it.est !== 'NC' && (!F.epp.length || F.epp.includes(it.epp))) out.push({ c, it }); });
    });
    return out;
  },

  pctCtrl(c, F) {
    const ex = c.items.filter(it => it.oblig && it.est !== 'NC' && (!F.epp.length || F.epp.includes(it.epp)));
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
    const insp = new Set(evaluados.map(c => c.insp));
    const base = this.activosFiltro(M, F);
    const baseSet = new Set(base.map(p => p.dni));
    const controlados = new Set(evaluados.map(c => c.dni).filter(d => baseSet.has(d)));
    const d0 = r && r.desde ? r.desde : ctrls.length ? ctrls[0].fecha : null;
    const d1 = r && r.hasta ? r.hasta : hoy0();
    const semanas = d0 ? Math.max(1, (d1 - d0) / DIA / 7) : 1;
    let nc = 0;
    let adic = 0;
    ctrls.forEach(c => { if (c.asistencia === 'Controlado') c.items.forEach(it => { if (!F.epp.length || F.epp.includes(it.epp)) { if (it.oblig && it.est === 'NC') nc++; if (!it.oblig && it.est !== 'NC') adic++; } }); });
    return {
      controles: ctrls.length, evaluados: evaluados.length, items: its.length, si, no: its.length - si,
      cumplimiento: its.length ? si / its.length : null,
      completos, pctCompletos: evaluados.length ? completos / evaluados.length : null,
      inspecciones: insp.size, porSemana: insp.size / semanas, personas: new Set(evaluados.map(c => c.dni)).size,
      cobertura: base.length ? controlados.size / base.length : null, base: base.length, controlados: controlados.size,
      noEvaluados: ctrls.length - evaluados.length, noAplica: nc, adicionales: adic
    };
  },

  escala(r, n, ctrls) {
    if (n <= 40) return 'inspección';
    const d0 = r && r.desde ? r.desde : ctrls.length ? ctrls[0].fecha : null;
    const d1 = r && r.hasta ? r.hasta : ctrls.length ? ctrls[ctrls.length - 1].fecha : null;
    return d0 && d1 && (d1 - d0) / DIA > 400 ? 'mes' : 'semana';
  },

  claveTiempo(c, esc) {
    const d = c.fecha;
    if (esc === 'inspección') return c.iso + '|' + c.turno;
    if (esc === 'mes') return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const x = new Date(d);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return isoDia(x);
  },

  etiquetaTiempo(k, esc) {
    if (esc === 'mes') { const [a, m] = k.split('-'); return MESES[Number(m) - 1] + ' ' + a.slice(2); }
    if (esc === 'inspección') { const [iso, t] = k.split('|'); const d = this.fecha(iso); return d.getDate() + ' ' + MESES[d.getMonth()] + (t && t !== 'Sin dato' ? ' ' + t : ''); }
    const d = this.fecha(k);
    return 'sem ' + d.getDate() + ' ' + MESES[d.getMonth()];
  },

  tendencia(M, F, r) {
    const ctrls = this.filtrar(M, F, r).filter(c => c.asistencia === 'Controlado');
    const nInsp = new Set(ctrls.map(c => c.insp)).size;
    const esc = this.escala(r, nInsp, ctrls);
    const g = new Map();
    ctrls.forEach(c => {
      const k = this.claveTiempo(c, esc);
      if (!g.has(k)) g.set(k, { si: 0, n: 0, per: new Set() });
      const o = g.get(k);
      o.per.add(c.dni);
      c.items.forEach(it => { if (it.oblig && it.est !== 'NC' && (!F.epp.length || F.epp.includes(it.epp))) { o.n++; if (it.est === 'SI') o.si++; } });
    });
    const claves = Array.from(g.keys()).sort();
    return { escala: esc, claves, etiquetas: claves.map(k => this.etiquetaTiempo(k, esc)), pct: claves.map(k => g.get(k).n ? g.get(k).si / g.get(k).n : null), n: claves.map(k => g.get(k).per.size) };
  },

  inspecciones(M, F, r) {
    const g = new Map();
    this.filtrar(M, F, r).forEach(c => {
      if (!g.has(c.insp)) g.set(c.insp, { k: c.insp, fecha: c.fecha, turno: c.turno, ctrls: [], por: new Set() });
      const o = g.get(c.insp);
      o.ctrls.push(c);
      o.por.add(c.controlador);
    });
    return Array.from(g.values()).map(o => {
      const its = this.items(o.ctrls, F);
      const si = its.filter(x => x.it.est === 'SI').length;
      const ev = o.ctrls.filter(c => c.asistencia === 'Controlado');
      return Object.assign(o, { personas: ev.length, noEv: o.ctrls.length - ev.length, pct: its.length ? si / its.length : null, conFaltas: ev.filter(c => this.pctCtrl(c, F) < 1).length, por: Array.from(o.por).join(', ') });
    }).sort((a, b) => b.fecha - a.fecha || b.turno.localeCompare(a.turno));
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
      malos.forEach(c => c.items.forEach(it => { if (it.oblig && it.est === 'NO' && (!F.epp.length || F.epp.includes(it.epp))) cuenta[it.epp] = (cuenta[it.epp] || 0) + 1; }));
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

  ultimaEntrega(M, dni, epp) {
    let u = null;
    M.entregas.forEach(e => { if (e.dni === dni && e.epp === epp && (!u || e.fecha >= u.fecha)) u = e; });
    return u;
  },

  estadoVida(e) {
    if (!e || !e.prox) return null;
    const dias = Math.round((e.prox - hoy0()) / DIA);
    return { dias, estado: dias < 0 ? 'vencido' : dias <= this.DIAS_AVISO ? 'proximo' : 'ok' };
  },

  vencimientos(M) {
    const ult = new Map();
    M.entregas.forEach(e => { const k = e.dni + '|' + e.epp; const u = ult.get(k); if (!u || e.fecha >= u.fecha) ult.set(k, e); });
    const out = [];
    ult.forEach(e => {
      const p = M.porDni.get(e.dni);
      if (p && !p.activo) return;
      const v = this.estadoVida(e);
      if (!v || v.estado === 'ok') return;
      out.push(Object.assign({}, e, v, { sector: p ? p.sector : '', g1: p ? p.g1 : '' }));
    });
    return out.sort((a, b) => a.dias - b.dias);
  },

  stockBajo(M) {
    return M.articulos.filter(a => a.activo && a.min > 0 && a.stock <= a.min);
  },

  stockPorEpp(M, dep) {
    const g = new Map();
    M.articulos.filter(a => a.activo && (!dep || dep === '*' || a.dep === dep)).forEach(a => {
      const o = g.get(a.epp) || { epp: a.epp, stock: 0, arts: 0, bajo: 0 };
      o.stock += a.stock;
      o.arts++;
      if (a.min > 0 && a.stock <= a.min) o.bajo++;
      g.set(a.epp, o);
    });
    return M.epps.filter(e => g.has(e)).map(e => g.get(e));
  },

  historial(M, dni) {
    return M.controles.filter(c => c.dni === dni).sort((a, b) => b.fecha - a.fecha || b.turno.localeCompare(a.turno));
  },

  ultimoControl(M, dni) {
    let u = null;
    M.controles.forEach(c => { if (c.dni === dni && c.asistencia === 'Controlado' && (!u || c.fecha >= u.fecha)) u = c; });
    return u;
  },

  sorteo(M, opciones) {
    const excluir = new Set(opciones.excluir || []);
    const pool = M.personas.filter(p => p.activo && !excluir.has(p.dni) && (!opciones.sector || opciones.sector === '*' || p.sector === opciones.sector));
    const pesos = pool.map(p => { const u = this.ultimoControl(M, p.dni); return 1 + Math.min(60, u ? (hoy0() - u.fecha) / DIA : 60); });
    const out = [];
    const n = Math.min(opciones.n || 1, pool.length);
    while (out.length < n) {
      const total = pesos.reduce((s, x) => s + x, 0);
      let r = Math.random() * total;
      let i = 0;
      while (i < pesos.length - 1 && r >= pesos[i]) { r -= pesos[i]; i++; }
      out.push(pool[i]);
      pool.splice(i, 1);
      pesos.splice(i, 1);
    }
    return out;
  },

  buscar(M, q, n) {
    const t = norm(q).split(/\s+/).filter(Boolean);
    if (!t.length) return [];
    return M.personas.filter(p => p.activo).map(p => {
      const h = norm(p.nombre + ' ' + p.dni + ' ' + p.puesto + ' ' + p.sector + ' ' + p.grupoTxt);
      if (!t.every(x => h.includes(x))) return null;
      const nom = norm(p.nombre);
      const sc = t.reduce((s, x) => s + (nom.startsWith(x) ? 3 : nom.split(' ').some(w => w.startsWith(x)) ? 2 : 1), 0);
      return { p, sc };
    }).filter(Boolean).sort((a, b) => b.sc - a.sc || a.p.nombre.localeCompare(b.p.nombre)).slice(0, n || 8).map(x => x.p);
  },

  personasResumen(M, F, r) {
    const ctrls = this.filtrar(M, F, r);
    const por = new Map();
    ctrls.forEach(c => { if (!por.has(c.dni)) por.set(c.dni, []); por.get(c.dni).push(c); });
    const reinc = new Set(this.reincidencias(M, F).map(x => x.dni));
    const falt = new Map();
    this.faltantes(M).forEach(f => falt.set(f.dni, (falt.get(f.dni) || 0) + 1));
    const venc = new Map();
    this.vencimientos(M).forEach(v => { if (v.estado === 'vencido') venc.set(v.dni, (venc.get(v.dni) || 0) + 1); });
    const base = this.activosFiltro(M, F);
    const dnis = new Set(base.map(p => p.dni).concat(Array.from(por.keys())));
    return Array.from(dnis).map(dni => {
      const p = M.porDni.get(dni);
      const l = por.get(dni) || [];
      const ev = l.filter(c => c.asistencia === 'Controlado');
      const its = this.items(ev, F);
      const si = its.filter(x => x.it.est === 'SI').length;
      const u = l[l.length - 1];
      const ug = this.ultimoControl(M, dni);
      return {
        dni, persona: (p && p.nombre) || (u && u.persona) || dni, sector: p ? p.sector : u.sector, puesto: p ? p.puesto : u.puesto, grupo: p ? p.grupoTxt : u.grupos, activo: p ? p.activo : false,
        controles: ev.length, registros: l.length, pct: its.length ? si / its.length : null, no: its.length - si, ultimo: ug ? ug.fecha : null, ultimoPct: ug ? this.pctCtrl(ug, F) : null,
        diasSin: ug ? Math.round((hoy0() - ug.fecha) / DIA) : null,
        reincidente: reinc.has(dni), faltantes: falt.get(dni) || 0, vencidos: venc.get(dni) || 0, revisar: l.some(c => c.revisar)
      };
    });
  }
};

function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
