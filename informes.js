'use strict';

const Exportar = {
  TIPOS: [
    { k: 'detalle', t: 'Detalle por EPP', d: 'Una fila por EPP controlado. Ideal para tablas dinámicas y Power BI.' },
    { k: 'controles', t: 'Controles', d: 'Una fila por persona, día y turno, con su % de cumplimiento.' },
    { k: 'planilla', t: 'Formato planilla', d: 'Una columna por EPP, como las hojas diarias anteriores.' },
    { k: 'personas', t: 'Resumen por persona', d: 'Cumplimiento, faltas y alertas de cada persona.' },
    { k: 'faltantes', t: 'EPP a entregar', d: 'Pendientes de entrega actuales.' },
    { k: 'entregas', t: 'Entregas', d: 'Todas las entregas con talle, artículo y próximo recambio.' },
    { k: 'stock', t: 'Stock', d: 'Artículos con stock actual y mínimo.' },
    { k: 'movimientos', t: 'Movimientos de stock', d: 'Ingresos, entregas y ajustes.' }
  ],
  abrir() {
    if (!puede('exportar')) return;
    const p = Modal.abrir('<h2>Exportar datos</h2><p class="muted">Archivo CSV que abre directo en Excel (separador «;»).</p><form class="form" id="fExp">' +
      '<div class="campo-f ancho"><span>Qué exportar</span><div class="exp-tipos">' + this.TIPOS.map((x, i) => '<label class="chk"><input type="radio" name="eTipo" value="' + x.k + '"' + (i ? '' : ' checked') + '><span><b>' + x.t + '</b><small>' + x.d + '</small></span></label>').join('') + '</div></div>' +
      '<div class="campo-f ancho"><span>Alcance</span><div class="exp-tipos"><label class="chk"><input type="radio" name="eAlc" value="f" checked><span><b>Período y filtros actuales</b><small>' + esc(Filtros.etiquetaPeriodo()) + (Filtros.activos() ? ' · ' + Filtros.activos() + ' filtro(s)' : '') + '</small></span></label><label class="chk"><input type="radio" name="eAlc" value="t"><span><b>Todo el historial</b><small>Sin filtros</small></span></label></div></div>' +
      '<div class="acciones ancho"><button class="btn pri" id="eOk">' + ICON.descargar + 'Descargar CSV</button></div></form>', 'ancho');
    $('#fExp', p).onsubmit = e => {
      e.preventDefault();
      const tipo = $('input[name=eTipo]:checked', p).value;
      const todo = $('input[name=eAlc]:checked', p).value === 't';
      const F = todo ? Filtros.inicial() : Filtros.estado;
      const r = todo ? null : rangoActual();
      const filas = this[tipo](F, r);
      if (filas.length < 2) { toast('No hay datos para exportar con esos filtros', 'warn'); return; }
      this.descargar(filas, 'EPP_' + tipo + '_' + (todo ? 'historial' : (r && r.desde ? isoDia(r.desde) : 'inicio') + '_' + (r && r.hasta ? isoDia(r.hasta) : 'hoy')) + '.csv');
      Modal.cerrar();
      toast('Exportadas ' + fmt0(filas.length - 1) + ' filas', 'ok', 2500);
    };
  },
  ctrls(F, r) {
    return Datos.filtrar(App.M, F, r);
  },
  num(v) { return v == null ? '' : String(Math.round(v * 10000) / 10000).replace('.', ','); },
  detalle(F, r) {
    const out = [['Fecha', 'Turno', 'DNI', 'Persona', 'Sector', 'Puesto', 'Grupo', 'EPP', 'Obligatorio', 'Asignado', 'Estado', 'Cumple', 'Motivo', 'Observación', 'Fecha entrega', 'Entregó', 'Controlador', 'Origen', 'ID control']];
    this.ctrls(F, r).forEach(c => c.items.forEach(it => {
      if (F.epp.length && !F.epp.includes(it.epp)) return;
      out.push([fmtFC(c.fecha), c.turno, c.dni, c.persona, c.sector, c.puesto, c.g1, it.epp, it.oblig ? 'SI' : 'NO', it.asig ? 'SI' : '', it.est === 'NC' ? 'NO APLICA' : it.est, it.oblig && it.est === 'SI' ? 1 : it.oblig && it.est === 'NO' ? 0 : '', it.motivo, it.obs, it.entrega ? fmtFC(it.entrega) : '', it.entrego, c.controlador, c.origen, c.id]);
    }));
    return out;
  },
  controles(F, r) {
    const out = [['Fecha', 'Turno', 'DNI', 'Persona', 'Sector', 'Puesto', 'Grupos', 'Asistencia', 'Exigidos', 'Usados', '% Cumplimiento', 'Observaciones', 'Controlador', 'Origen', 'Revisar', 'ID control']];
    this.ctrls(F, r).forEach(c => out.push([fmtFC(c.fecha), c.turno, c.dni, c.persona, c.sector, c.puesto, c.grupos, c.asistencia, c.ex, c.ok, this.num(c.pct), c.obs, c.controlador, c.origen, c.revisar, c.id]));
    return out;
  },
  planilla(F, r) {
    const epps = App.M.epps;
    const out = [['Fecha', 'Turno', 'DNI', 'Persona', 'Sector', 'Puesto', 'Grupos', 'Asistencia'].concat(epps, ['Observaciones'])];
    this.ctrls(F, r).forEach(c => {
      const m = {};
      c.items.forEach(it => { m[it.epp] = it.est === 'NC' ? 'NO CORRESPONDE' : it.est; });
      out.push([fmtFC(c.fecha), c.turno, c.dni, c.persona, c.sector, c.puesto, c.grupos, c.asistencia].concat(epps.map(e => m[e] || (c.asistencia === 'Controlado' ? 'NO CORRESPONDE' : '')), [c.obs]));
    });
    return out;
  },
  personas(F, r) {
    const out = [['DNI', 'Persona', 'Sector', 'Puesto', 'Grupo', 'Activo', 'Controles evaluados', '% Cumplimiento', 'EPP no usados', 'Último control', 'Reincidente', 'EPP a entregar']];
    Datos.personasResumen(App.M, F, r).sort((a, b) => a.persona.localeCompare(b.persona)).forEach(x => out.push([x.dni, x.persona, x.sector, x.puesto, x.grupo, x.activo ? 'Sí' : 'No', x.controles, this.num(x.pct), x.no, x.ultimo ? fmtFC(x.ultimo) : '', x.reincidente ? 'Sí' : 'No', x.faltantes]));
    return out;
  },
  faltantes() {
    const out = [['DNI', 'Persona', 'Sector', 'Grupo', 'EPP', 'Motivo', 'Desde', 'Último control', 'Controles con la falta']];
    Datos.faltantes(App.M).forEach(f => out.push([f.dni, f.persona, f.sector, f.g1, f.epp, f.motivo, fmtFC(f.desde), fmtFC(f.ultimo), f.veces]));
    return out;
  },
  entregas(F, r) {
    const out = [['Fecha', 'DNI', 'Persona', 'EPP', 'Artículo', 'Descripción', 'Talle', 'Cantidad', 'Vida útil (días)', 'Próximo recambio', 'Motivo', 'Entregó', 'ID control', 'Observaciones']];
    App.M.entregas.filter(e => !r || ((!r.desde || e.fecha >= r.desde) && (!r.hasta || e.fecha <= r.hasta))).filter(e => !F.epp.length || F.epp.includes(e.epp)).forEach(e => out.push([fmtFC(e.fecha), e.dni, e.persona, e.epp, e.art, e.desc, e.talle, e.cant, e.vida, e.prox ? fmtFC(e.prox) : '', e.motivo, e.entrego, e.idCtrl, e.obs]));
    return out;
  },
  stock() {
    const out = [['ID', 'EPP', 'Marca', 'Modelo', 'Talle', 'Características', 'Stock', 'Mínimo', 'Activo', 'Observaciones']];
    App.M.articulos.forEach(a => out.push([a.id, a.epp, a.marca, a.modelo, a.talle, a.carac, a.stock, a.min, a.activo ? 'Sí' : 'No', a.obs]));
    return out;
  },
  movimientos(F, r) {
    const out = [['Fecha', 'Tipo', 'Artículo', 'EPP', 'Descripción', 'Talle', 'Cantidad', 'Proveedor', 'Remito / factura', 'Persona', 'Usuario', 'Observaciones']];
    App.M.movimientos.filter(m => !r || ((!r.desde || m.fecha >= r.desde) && (!r.hasta || m.fecha <= r.hasta))).forEach(m => { const a = App.M.articulos.find(x => x.id === m.art) || {}; out.push([fmtFC(m.fecha), m.tipo, m.art, a.epp, a.desc, a.talle, m.cant, m.prov, m.remito, m.persona, m.usuario, m.obs]); });
    return out;
  },
  descargar(filas, nombre) {
    const celda = v => { const s = String(v == null ? '' : v); return /[";\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
    const csv = '﻿' + filas.map(f => f.map(celda).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
};

const Informes = {
  SECC: [
    { k: 'kpis', t: 'Indicadores principales' },
    { k: 'grupo', t: 'Cumplimiento por grupo' },
    { k: 'epp', t: 'Cumplimiento por EPP' },
    { k: 'sector', t: 'Cumplimiento por sector' },
    { k: 'motivos', t: 'Motivos de incumplimiento' },
    { k: 'reinc', t: 'Reincidencias' },
    { k: 'falt', t: 'EPP a entregar' }
  ],
  SECC_P: [
    { k: 'p_res', t: 'Resumen de personas' },
    { k: 'p_dist', t: 'Distribución del cumplimiento' },
    { k: 'p_crit', t: 'Personas críticas' },
    { k: 'p_sin', t: 'Sin control reciente' },
    { k: 'p_repo', t: 'Reposición por persona' },
    { k: 'p_tabla', t: 'Detalle de todas las personas' }
  ],
  tipo: 'general',
  async abrir(tipo) {
    if (tipo) this.tipo = tipo;
    const p = Modal.abrir('<h2>Informe de EPP</h2><p class="muted">' + esc(Filtros.etiquetaPeriodo()) + (Filtros.activos() ? ' · con los filtros actuales' : '') + '</p><form class="form" id="fInf"><div class="campo-f ancho"><span>Tipo de informe</span><div class="seg" id="iTipo"><span class="seg-pill"></span><button type="button" data-t="general" class="' + (this.tipo === 'general' ? 'on' : '') + '">General</button><button type="button" data-t="personas" class="' + (this.tipo === 'personas' ? 'on' : '') + '">Personas</button></div></div><div class="campo-f ancho"><span>Secciones</span><div class="secciones" id="iSecc"></div></div>' +
      '<div class="campo-f ancho"><span>Enviar por correo a</span><div class="secciones" id="iPara"><small class="muted">Cargando destinatarios…</small></div></div>' +
      '<div class="acciones ancho"><button type="button" class="btn" id="iPdf">' + ICON.imprimir + 'Imprimir / PDF</button><button class="btn pri" id="iMail" disabled>' + ICON.correo + 'Enviar</button></div></form>', 'ancho');
    const pintarSecc = () => { $('#iSecc', p).innerHTML = (this.tipo === 'personas' ? this.SECC_P : this.SECC).map(x => '<label class="chk"><input type="checkbox" value="' + x.k + '" checked>' + x.t + '</label>').join(''); };
    pintarSecc();
    $$('#iTipo button', p).forEach(b => b.onclick = () => { this.tipo = b.dataset.t; $$('#iTipo button', p).forEach(x => x.classList.toggle('on', x === b)); BarraFiltros.pildoras(); pintarSecc(); });
    setTimeout(() => BarraFiltros.pildoras(), 0);
    const secc = () => $$('#iSecc input:checked', p).map(i => i.value);
    const generar = () => this.tipo === 'personas' ? this.htmlPersonas(secc()) : this.html(secc());
    $('#iPdf', p).onclick = () => { if (!secc().length) { toast('Elegí al menos una sección', 'warn'); return; } $('#print-root').innerHTML = generar(); Modal.cerrar(); setTimeout(() => window.print(), 150); };
    try {
      const lista = await api('destinatarios');
      $('#iPara', p).innerHTML = lista.length ? lista.map(x => '<label class="chk"><input type="checkbox" data-para="' + esc(x) + '">' + esc(x) + '</label>').join('') : '<small class="muted">No hay destinatarios configurados en el script (DESTINATARIOS).</small>';
      $('#iMail', p).disabled = !lista.length;
    } catch (e) {
      if (e.auth === false) return salir(e.message);
      $('#iPara', p).innerHTML = '<small class="txt-mal">' + esc(e.message) + '</small>';
    }
    $('#fInf', p).onsubmit = async e => {
      e.preventDefault();
      const para = $$('[data-para]:checked', p).map(i => i.dataset.para);
      if (!para.length) { toast('Elegí al menos un destinatario', 'warn'); return; }
      const b = $('#iMail', p);
      b.disabled = true;
      b.classList.add('cargando');
      try {
        if (!secc().length) { toast('Elegí al menos una sección', 'warn'); b.disabled = false; b.classList.remove('cargando'); return; }
        await api('informeCorreo', { para, asunto: (this.tipo === 'personas' ? 'EPP por persona · ' : 'Control de EPP · ') + Filtros.etiquetaPeriodo(), html: generar() });
        Modal.cerrar();
        toast('Informe enviado', 'ok', 3000);
      } catch (er) {
        if (er.auth === false) return salir(er.message);
        toast(er.message, 'bad', 6000);
        b.disabled = false;
        b.classList.remove('cargando');
      }
    };
  },
  html(secc) {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const k = Datos.kpis(M, F, r);
    const meta = Graficos.META();
    const col = v => v == null ? '#8e8e93' : v >= meta ? '#0aac23' : v >= meta - 0.15 ? '#e09b00' : '#dc3c3d';
    const th = 'style="text-align:left;font-size:11px;color:#6e6e73;text-transform:uppercase;letter-spacing:.04em;padding:6px 8px;border-bottom:1px solid #d6d6dc"';
    const td = 'style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px"';
    const barra = v => '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;min-width:120px;height:10px;background:#f0f0f3;border-radius:5px;overflow:hidden"><div style="width:' + (v == null ? 0 : Math.round(v * 100)) + '%;height:10px;background:' + col(v) + '"></div></div><b style="font-family:monospace;color:' + col(v) + ';min-width:44px;text-align:right">' + pctTxt(v) + '</b></div>';
    const tabla = (cab, filas) => '<table style="width:100%;border-collapse:collapse;margin:6px 0 18px"><thead><tr>' + cab.map(c => '<th ' + th + '>' + c + '</th>').join('') + '</tr></thead><tbody>' + filas.map(f => '<tr>' + f.map(c => '<td ' + td + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    const h2 = t => '<h2 style="font-size:16px;margin:18px 0 4px;color:#1c1c1e">' + t + '</h2>';
    const dim = d => Datos.porDim(M, F, r, d).map(x => [esc(x.k), barra(x.pct), fmt0(x.si) + ' / ' + fmt0(x.n), fmt0(x.personas)]);
    const filtros = Filtros.DIMS.filter(d => F[d.k].length).map(d => d.t + ': ' + F[d.k].join(', ')).concat(F.grupo !== '*' ? ['Grupo: ' + F.grupo] : []);
    let h = '<div style="font-family:Arial,Helvetica,sans-serif;color:#1c1c1e;max-width:820px">' +
      '<div style="border-bottom:3px solid #d96b3a;padding-bottom:8px;margin-bottom:10px"><div style="font-size:12px;color:#6e6e73;font-weight:bold;letter-spacing:.08em">CERÁMICA MARCOS PAZ · PLANTA CEVIL</div><h1 style="font-size:22px;margin:4px 0">Control de uso de EPP</h1><div style="font-size:13px;color:#6e6e73">' + esc(Filtros.etiquetaPeriodo()) + (filtros.length ? ' · ' + esc(filtros.join(' · ')) : '') + ' · generado ' + fmtFC(new Date()) + ' por ' + esc(Sesion.p ? Sesion.p.nombre : '') + '</div></div>';
    if (secc.includes('kpis')) {
      const kp = [['Cumplimiento EPP', pctTxt(k.cumplimiento), fmt0(k.si) + ' de ' + fmt0(k.items) + ' EPP obligatorios'], ['Controles sin faltas', pctTxt(k.pctCompletos), fmt0(k.completos) + ' de ' + fmt0(k.evaluados) + ' controles'], ['Inspecciones', fmt0(k.inspecciones), fmt1(k.porSemana) + ' por semana'], ['Cobertura de plantilla', pctTxt(k.cobertura), k.controlados + ' de ' + k.base + ' activos']];
      h += '<table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:8px -8px 14px"><tr>' + kp.map(x => '<td style="background:#f6f6f8;border-radius:10px;padding:10px 12px;vertical-align:top"><div style="font-size:11px;color:#6e6e73;font-weight:bold;text-transform:uppercase">' + x[0] + '</div><div style="font-size:24px;font-weight:bold;font-family:monospace;margin:2px 0">' + x[1] + '</div><div style="font-size:12px;color:#6e6e73">' + x[2] + '</div></td>').join('') + '</tr></table><p style="font-size:12px;color:#6e6e73">Meta de cumplimiento: ' + Math.round(meta * 100) + ' %. Indicadores por control: solo EPP obligatorios (exigidos por grupo o asignados por cubrir puesto); no cuentan «No aplica hoy» ni personas en otro turno, ausentes o de franco.</p>';
    }
    if (secc.includes('grupo')) h += h2('Cumplimiento por grupo') + tabla(['Grupo', 'Cumplimiento', 'EPP usados', 'Personas'], dim('g1'));
    if (secc.includes('epp')) h += h2('Cumplimiento por EPP') + tabla(['EPP', 'Cumplimiento', 'EPP usados', 'Personas'], dim('epp'));
    if (secc.includes('sector')) h += h2('Cumplimiento por sector') + tabla(['Sector', 'Cumplimiento', 'EPP usados', 'Personas'], dim('sector'));
    if (secc.includes('motivos')) { const m = Datos.motivos(M, F, r); const t = m.reduce((s, x) => s + x[1], 0); h += h2('Motivos de incumplimiento') + (m.length ? tabla(['Motivo', 'Cantidad', '%'], m.map(x => [esc(x[0]), fmt0(x[1]), fmtPct(x[1] / t)])) : '<p>Sin incumplimientos.</p>'); }
    if (secc.includes('reinc')) { const re = Datos.reincidencias(M, F); h += h2('Reincidencias') + (re.length ? tabla(['Persona', 'Sector', 'Controles con faltas', 'EPP que más falta'], re.map(x => [esc(x.persona), esc(x.sector), x.malos + ' de ' + x.de, esc(x.epps.slice(0, 3).map(e => e.epp + ' ×' + e.n).join(', '))])) : '<p>Sin reincidencias.</p>'); }
    if (secc.includes('falt')) { const fa = Datos.faltantes(M); h += h2('EPP a entregar') + (fa.length ? tabla(['Persona', 'EPP', 'Motivo', 'Desde'], fa.map(x => [esc(x.persona), esc(x.epp), esc(x.motivo), fmtFC(x.desde)])) : '<p>No hay pendientes.</p>'); }
    return h + '</div>';
  },
  base() {
    const meta = Graficos.META();
    const col = v => v == null ? '#8e8e93' : v >= meta ? '#0aac23' : v >= meta - 0.15 ? '#e09b00' : '#dc3c3d';
    const th = 'style="text-align:left;font-size:11px;color:#6e6e73;text-transform:uppercase;letter-spacing:.04em;padding:6px 8px;border-bottom:1px solid #d6d6dc"';
    const td = 'style="padding:6px 8px;border-bottom:1px solid #eee;font-size:12.5px;vertical-align:top"';
    return {
      meta, col,
      barra: v => '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;min-width:90px;height:9px;background:#f0f0f3;border-radius:5px;overflow:hidden"><div style="width:' + (v == null ? 0 : Math.round(v * 100)) + '%;height:9px;background:' + col(v) + '"></div></div><b style="font-family:monospace;color:' + col(v) + ';min-width:42px;text-align:right">' + pctTxt(v) + '</b></div>',
      barraN: v => '<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;min-width:90px;height:9px;background:#f0f0f3;border-radius:5px;overflow:hidden"><div style="width:' + Math.round((v || 0) * 100) + '%;height:9px;background:#d96b3a"></div></div><b style="font-family:monospace;color:#1c1c1e;min-width:42px;text-align:right">' + pctTxt(v || 0) + '</b></div>',
      tabla: (cab, filas) => '<table style="width:100%;border-collapse:collapse;margin:6px 0 18px"><thead><tr>' + cab.map(c => '<th ' + th + '>' + c + '</th>').join('') + '</tr></thead><tbody>' + filas.map(f => '<tr>' + f.map(c => '<td ' + td + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>',
      h2: (t, sub) => '<h2 style="font-size:16px;margin:20px 0 2px;color:#1c1c1e">' + t + '</h2>' + (sub ? '<p style="font-size:12px;color:#6e6e73;margin:0 0 6px">' + sub + '</p>' : ''),
      tiles: kp => '<table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:8px -8px 10px"><tr>' + kp.map(x => '<td style="background:#f6f6f8;border-radius:10px;padding:10px 12px;vertical-align:top"><div style="font-size:11px;color:#6e6e73;font-weight:bold;text-transform:uppercase">' + x[0] + '</div><div style="font-size:22px;font-weight:bold;font-family:monospace;margin:2px 0">' + x[1] + '</div><div style="font-size:12px;color:#6e6e73">' + x[2] + '</div></td>').join('') + '</tr></table>',
      cabecera: titulo => {
        const F = Filtros.estado;
        const filtros = Filtros.DIMS.filter(d => F[d.k].length).map(d => d.t + ': ' + F[d.k].join(', ')).concat(F.grupo !== '*' ? ['Grupo: ' + F.grupo] : []);
        return '<div style="border-bottom:3px solid #d96b3a;padding-bottom:8px;margin-bottom:10px"><div style="font-size:12px;color:#6e6e73;font-weight:bold;letter-spacing:.08em">CERÁMICA MARCOS PAZ · PLANTA CEVIL</div><h1 style="font-size:22px;margin:4px 0">' + titulo + '</h1><div style="font-size:13px;color:#6e6e73">' + esc(Filtros.etiquetaPeriodo()) + (filtros.length ? ' · ' + esc(filtros.join(' · ')) : '') + ' · generado ' + fmtFC(new Date()) + ' por ' + esc(Sesion.p ? Sesion.p.nombre : '') + '</div></div>';
      }
    };
  },
  metricasPersonas() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const filas = Datos.personasResumen(M, F, r).filter(x => x.activo || x.controles);
    const ctrls = Datos.filtrar(M, F, r);
    const its = Datos.items(ctrls, F);
    const falta = new Map();
    its.forEach(({ c, it }) => { if (it.est !== 'NO') return; const m = falta.get(c.dni) || {}; m[it.epp] = (m[it.epp] || 0) + 1; falta.set(c.dni, m); });
    const venc = Datos.vencimientos(M);
    const falt = Datos.faltantes(M);
    filas.forEach(x => {
      const m = falta.get(x.dni) || {};
      x.peores = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 3).map(e => Datos.corto(e) + ' ×' + m[e]);
      x.venc = venc.filter(v => v.dni === x.dni);
      x.pend = falt.filter(f => f.dni === x.dni);
    });
    return { filas, r };
  },
  htmlPersonas(secc) {
    const B = this.base();
    const { filas } = this.metricasPersonas();
    const activos = filas.filter(x => x.activo);
    const conCtrl = filas.filter(x => x.controles > 0);
    const pcts = conCtrl.map(x => x.pct).filter(v => v != null).sort((a, b) => a - b);
    const prom = pcts.length ? pcts.reduce((s, v) => s + v, 0) / pcts.length : null;
    const med = pcts.length ? (pcts.length % 2 ? pcts[(pcts.length - 1) / 2] : (pcts[pcts.length / 2 - 1] + pcts[pcts.length / 2]) / 2) : null;
    const nunca = activos.filter(x => x.ultimo == null);
    const sin30 = activos.filter(x => x.diasSin != null && x.diasSin > 30);
    const nombre = x => '<b>' + esc(x.persona) + '</b><br><span style="color:#6e6e73;font-size:11px">' + esc(x.sector + ' · ' + x.grupo) + (x.activo ? '' : ' · inactivo') + '</span>';
    const ult = x => x.ultimo ? fmtFC(x.ultimo) + '<br><span style="color:' + (x.diasSin > 30 ? '#e09b00' : '#6e6e73') + ';font-size:11px">hace ' + x.diasSin + ' d</span>' : '<span style="color:#e09b00">nunca</span>';
    let h = '<div style="font-family:Arial,Helvetica,sans-serif;color:#1c1c1e;max-width:900px">' + B.cabecera('Control de EPP por persona');
    if (secc.includes('p_res')) {
      h += B.h2('Resumen de personas', 'Activos según los filtros. El cumplimiento de cada persona es sobre sus EPP obligatorios controlados en el período.') + B.tiles([
        ['Personas controladas', fmt0(activos.filter(x => x.controles > 0).length) + ' / ' + fmt0(activos.length), 'activos con al menos un control'],
        ['Cumplimiento promedio', pctTxt(prom), 'mediana ' + pctTxt(med)],
        ['Con EPP completo', fmt0(pcts.filter(v => v === 1).length), 'personas con 100 % en el período'],
        ['Sin control reciente', fmt0(sin30.length + nunca.length), nunca.length + ' nunca controladas · ' + sin30.length + ' hace más de 30 días']
      ]) + B.tiles([
        ['Reincidentes', fmt0(filas.filter(x => x.reincidente).length), 'faltas en sus últimos controles'],
        ['Con EPP vencido', fmt0(filas.filter(x => x.venc.some(v => v.estado === 'vencido')).length), 'según la vida útil'],
        ['Con entregas pendientes', fmt0(filas.filter(x => x.pend.length).length), 'por rotura, stock, talle o no entregado'],
        ['Controles por persona', fmt1(conCtrl.length ? conCtrl.reduce((s, x) => s + x.controles, 0) / conCtrl.length : 0), 'promedio entre las controladas']
      ]);
    }
    if (secc.includes('p_dist')) {
      const rangos = [['100 %', v => v === 1], ['90 a 99 %', v => v >= 0.9 && v < 1], ['75 a 89 %', v => v >= 0.75 && v < 0.9], ['50 a 74 %', v => v >= 0.5 && v < 0.75], ['Menos de 50 %', v => v < 0.5]];
      const tot = activos.length || 1;
      const filasD = rangos.map(([t, f]) => { const n = activos.filter(x => x.pct != null && f(x.pct)).length; return [t, fmt0(n), B.barraN(n / tot)]; });
      filasD.push(['Sin controles en el período', fmt0(activos.filter(x => x.pct == null).length), B.barraN(activos.filter(x => x.pct == null).length / tot)]);
      h += B.h2('Distribución del cumplimiento', 'Personas activas por rango de cumplimiento individual') + B.tabla(['Rango', 'Personas', '% de los activos'], filasD);
    }
    if (secc.includes('p_crit')) {
      const crit = conCtrl.filter(x => x.reincidente || (x.pct != null && x.pct < B.meta - 0.15)).sort((a, b) => (a.pct == null) - (b.pct == null) || a.pct - b.pct || b.no - a.no).slice(0, 25);
      h += B.h2('Personas críticas', 'Cumplimiento menor a ' + Math.round((B.meta - 0.15) * 100) + ' % o reincidentes · máx. 25') + (crit.length ? B.tabla(['Persona', 'Controles', 'Cumplimiento', 'No usados', 'EPP que más falta', 'Último control'], crit.map(x => [nombre(x) + (x.reincidente ? '<br><span style="color:#dc3c3d;font-size:11px;font-weight:bold">REINCIDENTE</span>' : ''), fmt0(x.controles), B.barra(x.pct), fmt0(x.no), esc(x.peores.join(', ') || '–'), ult(x)])) : '<p>Sin personas críticas en el período.</p>');
    }
    if (secc.includes('p_sin')) {
      const l = nunca.concat(sin30.sort((a, b) => b.diasSin - a.diasSin));
      h += B.h2('Sin control reciente', 'Activos nunca controlados o con más de 30 días desde su último control') + (l.length ? B.tabla(['Persona', 'Puesto', 'Último control', 'Último cumplimiento'], l.map(x => [nombre(x), esc(x.puesto), ult(x), x.ultimoPct == null ? '–' : B.barra(x.ultimoPct)])) : '<p>Todas las personas activas tienen un control en los últimos 30 días.</p>');
    }
    if (secc.includes('p_repo')) {
      const l = filas.filter(x => x.venc.length || x.pend.length);
      h += B.h2('Reposición por persona', 'EPP con vida útil vencida o por vencer en ' + Datos.DIAS_AVISO + ' días y entregas pendientes') + (l.length ? B.tabla(['Persona', 'Vida útil', 'Pendientes de entrega'], l.map(x => [nombre(x), esc(x.venc.map(v => v.epp + (v.estado === 'vencido' ? ' (venció ' : ' (vence ') + fmtFC(v.prox) + ')').join(' · ') || '–'), esc(x.pend.map(f => f.epp + ' · ' + f.motivo + ' desde ' + fmtFC(f.desde)).join(' · ') || '–')])) : '<p>Sin reposiciones pendientes.</p>');
    }
    if (secc.includes('p_tabla')) {
      const l = filas.slice().sort((a, b) => a.sector.localeCompare(b.sector) || a.persona.localeCompare(b.persona));
      h += B.h2('Detalle de todas las personas', fmt0(l.length) + ' personas · ordenadas por sector y nombre') + B.tabla(['Persona', 'Controles', 'Cumplimiento', 'No usados', 'EPP que más falta', 'Último control', 'Alertas'], l.map(x => [nombre(x), fmt0(x.controles), x.pct == null ? '<span style="color:#8e8e93">sin controles</span>' : B.barra(x.pct), fmt0(x.no), esc(x.peores.join(', ') || '–'), ult(x), [x.reincidente ? 'Reincidente' : '', x.vencidos ? x.vencidos + ' vencido(s)' : '', x.faltantes ? x.faltantes + ' a entregar' : ''].filter(Boolean).join('<br>') || '–']));
    }
    return h + '<p style="font-size:11px;color:#8e8e93;margin-top:16px">Cumplimiento = EPP obligatorios usados ÷ EPP obligatorios controlados. No cuentan «No aplica hoy» ni los controles en otro turno, ausentes o de franco. Meta: ' + Math.round(B.meta * 100) + ' %.</p></div>';
  }
};
