'use strict';

const Optimista = {
  idArticulo() {
    return 'A-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
  },
  aplicarTodo(M) {
    if (!M || !Sesion.p) return;
    Cola.mios().filter(x => x.estado !== 'error').forEach(it => this.aplicar(M, it));
  },
  aplicar(M, it) {
    const fn = this[it.accion];
    if (!fn) return;
    try { fn.call(this, M, it.datos, it); } catch (e) { console.warn('No se pudo previsualizar', it.accion, e); }
  },
  art(M, id) { return M.articulos.find(a => a.id === id); },
  mov(M, tipo, art, cant, d, it, persona) {
    M.movimientos.unshift({ id: 'pend-' + it.id + '-' + M.movimientos.length, fecha: Datos.fecha(d.fecha) || hoy0(), tipo, art, cant, prov: d.proveedor || '', remito: d.remito || '', dni: persona ? persona.dni : '', persona: persona ? persona.nombre : '', usuario: Sesion.p.usuario, obs: d.obs || '', pend: true });
  },
  entregas(M, dni, lista, idCtrl, it) {
    const p = M.porDni.get(dni);
    (lista || []).forEach((e, i) => {
      const a = e.articulo ? this.art(M, e.articulo) : null;
      const fecha = Datos.fecha(e.fecha) || hoy0();
      M.entregas.push({ id: 'pend-' + it.id + '-' + i, fecha, dni, persona: p ? p.nombre : '', epp: e.epp, art: e.articulo || '', desc: a ? a.desc : '', talle: a ? a.talle : e.talle || '', cant: e.cantidad, vida: e.vida, prox: e.vida ? new Date(fecha.getTime() + e.vida * DIA) : null, motivo: e.motivo, idCtrl: idCtrl || '', entrego: Sesion.p.usuario, obs: e.obs || '', pend: true });
      if (a) { a.stock -= e.cantidad; this.mov(M, 'Entrega', a.id, -e.cantidad, e, it, p); }
      const mf = M.config.motivosFaltante || [];
      M.controles.forEach(c => { if (c.dni === dni) c.items.forEach(x => { if (x.epp === e.epp && x.est === 'NO' && mf.includes(x.motivo) && !x.entrega) { x.entrega = fecha; x.entrego = Sesion.p.usuario; } }); });
    });
    M.entregas.sort((a, b) => a.fecha - b.fecha);
  },
  personaGuardar(M, d) {
    const dni = String(d.dni || '').replace(/\D/g, '');
    const g1 = M.puestos[d.puesto] || '';
    const s = new Set([].concat(M.grupos[g1] || [], M.grupos[d.g2] || []));
    const datos = { dni, nombre: String(d.nombre || '').trim().toUpperCase().replace(/\s+/g, ' '), activo: d.activo !== false, sector: d.sector, puesto: d.puesto, g1, g2: d.g2 || '' };
    Object.assign(datos, { req: M.epps.filter(e => s.has(e)), grupoTxt: [g1, d.g2].filter(Boolean).join(' + '), pend: true });
    const p = M.porDni.get(dni);
    if (p) Object.assign(p, datos); else { M.personas.push(datos); M.porDni.set(dni, datos); }
    M.personas.sort((a, b) => a.nombre.localeCompare(b.nombre));
    if (!M.listas.sector.includes(d.sector)) M.listas.sector.push(d.sector);
    if (!M.listas.puesto.includes(d.puesto)) M.listas.puesto.push(d.puesto);
  },
  controlGuardar(M, d, it) {
    const p = M.porDni.get(d.dni);
    if (!p) return;
    const id = d.id || 'C-' + d.fecha.replace(/-/g, '') + '-' + d.turno + '-' + d.dni;
    M.controles = M.controles.filter(c => c.id !== id && !(c.dni === d.dni && c.iso === d.fecha && c.turno === d.turno));
    const items = (d.items || []).map(x => ({ epp: x.epp, est: x.estado === 'NO CORRESPONDE' ? 'NC' : x.estado, motivo: x.motivo || '', entrega: null, entrego: '', oblig: p.req.includes(x.epp) || !!x.asignado, asig: !p.req.includes(x.epp) && !!x.asignado, obs: x.obs || '' }));
    const ob = items.filter(x => x.oblig && x.est !== 'NC');
    const ok = ob.filter(x => x.est === 'SI').length;
    M.controles.push({
      id, fecha: Datos.fecha(d.fecha), iso: d.fecha, turno: d.turno, insp: d.fecha + '|' + d.turno, dni: d.dni, persona: p.nombre, sector: p.sector, puesto: p.puesto,
      grupos: p.grupoTxt, g1: p.g1 || 'Sin grupo', asistencia: d.asistencia, obs: d.obs || '', controlador: Sesion.p.usuario, registrado: new Date(it.creado),
      origen: 'App', migrado: false, revisar: '', items, ex: ob.length, ok, pct: ob.length ? ok / ob.length : null, pend: true
    });
    M.controles.sort((a, b) => a.fecha - b.fecha || a.turno.localeCompare(b.turno) || a.persona.localeCompare(b.persona));
    this.entregas(M, d.dni, d.entregas, id, it);
  },
  entregaRegistrar(M, d, it) { this.entregas(M, d.dni, d.entregas, '', it); },
  controlEliminar(M, d) { M.controles = M.controles.filter(c => c.id !== d.id); },
  controlReasignar(M, d) {
    const c = M.controles.find(x => x.id === d.id);
    if (!c) return;
    const p = d.dni ? M.porDni.get(d.dni) : null;
    if (p) Object.assign(c, { dni: p.dni, persona: p.nombre, sector: p.sector, puesto: p.puesto, grupos: p.grupoTxt, g1: p.g1 });
    c.revisar = '';
  },
  articuloGuardar(M, d) {
    if (d.id) {
      const a = this.art(M, d.id);
      if (a) Object.assign(a, { marca: d.marca, modelo: d.modelo, talle: d.talle, carac: d.carac, min: d.min, activo: d.activo !== false, obs: d.obs, dep: d.dep || a.dep, desc: [d.marca, d.modelo].filter(Boolean).join(' ') || a.epp });
      return;
    }
    const talles = d.talles && d.talles.length ? d.talles : [''];
    talles.forEach((t, i) => {
      const id = (d.ids || [])[i];
      if (!id || this.art(M, id)) return;
      M.articulos.push({ id, epp: d.epp, marca: d.marca, modelo: d.modelo, talle: t, carac: d.carac, min: d.min, activo: true, obs: d.obs, stock: 0, dep: d.dep, desc: [d.marca, d.modelo].filter(Boolean).join(' ') || d.epp, pend: true });
    });
  },
  stockIngreso(M, d, it) {
    (d.lineas || []).forEach(l => { const a = this.art(M, l.articulo); if (a) { a.stock += l.cantidad; this.mov(M, 'Ingreso', a.id, l.cantidad, d, it); } });
  },
  stockAjuste(M, d, it) {
    const a = this.art(M, d.articulo);
    if (a) { a.stock += d.cantidad; this.mov(M, 'Ajuste', a.id, d.cantidad, { fecha: isoDia(hoy0()), obs: d.obs }, it); }
  },
  configEppGuardar(M, d) {
    (d.items || []).forEach(x => {
      const e = String(x.epp || '').trim().toUpperCase();
      if (!e) return;
      if (!M.epps.includes(e)) { M.epps.push(e); M.listas.epp.push(e); }
      M.cfgEpp[e] = { vida: x.vida, talle: x.talle, talles: String(x.talles || '').split(',').map(t => t.trim()).filter(Boolean), min: x.min || 0, obs: x.obs || '', grupo: M.eppsGrupo.includes(e) };
    });
  }
};

function guardarEnCola(accion, datos, resumen) {
  const it = Cola.agregar(accion, datos, resumen);
  if (App.M) {
    Optimista.aplicar(App.M, it);
    refrescarLocal();
  }
  return it;
}

function refrescarLocal() {
  if (!App.M) return;
  Reloj.tic();
  const v = VISTAS[App.vista];
  if (!v) return;
  if (App.vista === 'admin') return;
  if (SIN_FILTROS.includes(App.vista)) v.v.actualizar(); else refrescarTodo();
}
