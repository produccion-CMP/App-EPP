'use strict';

const VInspeccion = {
  fecha: null,
  turno: null,
  q: '',
  sorteados: [],
  sector: '*',
  nSorteo: 3,
  iniciar() {
    const t = Datos.turnoActual();
    this.fecha = isoDia(t.fecha);
    this.turno = t.turno;
    this.sorteados = [];
    this.q = '';
    if (location.hash === '#/inspeccion') irA('inspeccion'); else location.hash = '#/inspeccion';
  },
  montar() {
    if (!this.fecha) { const t = Datos.turnoActual(); this.fecha = isoDia(t.fecha); this.turno = t.turno; }
    const M = App.M;
    const min = puede('control.editar') ? '' : isoDia(new Date(hoy0().getTime() - M.config.diasCarga * DIA));
    const sectores = Array.from(new Set(M.personas.filter(p => p.activo).map(p => p.sector))).sort();
    $('#app').innerHTML = '<section class="card insp-top" style="--i:0"><div class="insp-h"><div><span class="dr-grupo">Control de EPP en curso</span><h2 id="iTit"></h2><p class="muted" id="iSub"></p></div>' +
      '<div class="insp-stats" id="iStats"></div><div class="insp-acc"><button class="btn sm ghost" id="iCambiar">' + ICON.editar + 'Cambiar fecha o turno</button><button class="btn sm" id="iFin">' + ICON.ok + 'Finalizar</button></div></div>' +
      '<div class="insp-cambio" id="iCambio" hidden><label class="campo-f"><span>Fecha</span><input type="date" id="iFecha" value="' + this.fecha + '" max="' + isoDia(Datos.turnoActual().fecha) + '"' + (min ? ' min="' + min + '"' : '') + '></label><div class="campo-f"><span>Turno</span><div class="seg" id="iTurno"><span class="seg-pill"></span>' + M.config.turnos.map(t => '<button data-t="' + t + '" class="' + (t === this.turno ? 'on' : '') + '">' + t + ' <small>' + esc(M.config.turnoHorario[t] || '') + '</small></button>').join('') + '</div></div></div>' +
      '<label class="buscar grande insp-buscar">' + ICON.buscar + '<input type="search" id="iBuscar" placeholder="Buscar operario por apellido, nombre, DNI o puesto…" autocomplete="off" value="' + esc(this.q) + '"></label>' +
      '<div class="insp-res" id="iRes"></div>' +
      '<div class="insp-sorteo"><span class="muted">o sorteá al azar</span><select id="iSector"><option value="*">Todos los sectores</option>' + sectores.map(x => '<option' + (x === this.sector ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select><select id="iN">' + [1, 2, 3, 4, 5].map(n => '<option' + (n === this.nSorteo ? ' selected' : '') + '>' + n + '</option>').join('') + '</select><button class="btn sm pri" id="iSortear">' + ICON.dado + 'Sortear</button><small class="muted">Prioriza a quienes hace más tiempo no se controlan</small></div>' +
      '<div class="insp-res" id="iSort"></div></section>' +
      tarjeta(1, '', 'Controlados en esta inspección', 'Tocá para revisar o editar', '<div id="iHechos" class="lista"></div>');
    $('#iCambiar').onclick = () => { const c = $('#iCambio'); c.hidden = !c.hidden; BarraFiltros.pildoras(); };
    $('#iFin').onclick = () => { location.hash = '#/resumen'; };
    $('#iFecha').onchange = e => { if (e.target.value) { this.fecha = e.target.value; this.actualizar(); } };
    $$('#iTurno button').forEach(b => b.onclick = () => { this.turno = b.dataset.t; $$('#iTurno button').forEach(x => x.classList.toggle('on', x === b)); BarraFiltros.pildoras(); this.actualizar(); });
    const inp = $('#iBuscar');
    inp.oninput = () => { this.q = inp.value; this.resultados(); };
    inp.onkeydown = e => {
      if (e.key === 'Enter') { const f = $('#iRes [data-dni]'); if (f) Ficha.abrir(f.dataset.dni); }
      if (e.key === 'Escape') { inp.value = ''; this.q = ''; this.resultados(); }
    };
    $('#iSector').onchange = e => { this.sector = e.target.value; };
    $('#iN').onchange = e => { this.nSorteo = Number(e.target.value); };
    $('#iSortear').onclick = () => this.sortear();
    setTimeout(() => { if (matchMedia('(pointer:fine)').matches) inp.focus(); }, 100);
  },
  hechos() {
    const M = App.M;
    const enCola = Cola.mios().filter(x => x.accion === 'controlGuardar' && x.datos.fecha === this.fecha && x.datos.turno === this.turno);
    const ya = M.controles.filter(c => c.iso === this.fecha && c.turno === this.turno);
    const set = new Set(ya.map(c => c.dni));
    return { ya, cola: enCola.filter(x => !set.has(x.datos.dni)), dnis: new Set(ya.map(c => c.dni).concat(enCola.map(x => x.datos.dni))) };
  },
  actualizar() {
    if (!$('#iTit')) return;
    const M = App.M;
    const d = Datos.fecha(this.fecha);
    const fd = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    $('#iTit').textContent = this.turno + ' · ' + fd.charAt(0).toUpperCase() + fd.slice(1);
    $('#iSub').textContent = 'Turno ' + this.turno + ' de ' + (M.config.turnoHorario[this.turno] || '') + (this.turno === 'T1' ? ' (empieza el día anterior)' : '') + ' · los controles se guardan en esta fecha y turno';
    const h = this.hechos();
    const ev = h.ya.filter(c => c.asistencia === 'Controlado');
    const its = Datos.items(ev, Filtros.inicial());
    const si = its.filter(x => x.it.est === 'SI').length;
    $('#iStats').innerHTML = '<div><b class="num">' + (h.ya.length + h.cola.length) + '</b><span>registrados</span></div><div><b class="num ' + clsPct(its.length ? si / its.length : null) + '-t">' + pctTxt(its.length ? si / its.length : null) + '</b><span>cumplimiento</span></div><div><b class="num">' + ev.filter(c => c.pct < 1).length + '</b><span>con faltas</span></div>';
    $('#iHechos').innerHTML = h.ya.length || h.cola.length ? h.cola.map(x => '<div class="fila-b"><span class="dias num warn">…</span><span class="fb-txt"><b>' + esc(String(x.resumen || '').split(' · ')[0]) + '</b><small>' + (x.estado === 'error' ? '<b class="txt-mal">Rechazado: ' + esc(x.error) + '</b>' : 'Pendiente de envío') + '</small></span><span></span></div>').join('') +
      h.ya.slice().reverse().map((c, i) => '<button class="fila-b' + (c.pend ? ' pend' : '') + '" data-id="' + esc(c.id) + '" style="--i:' + i + '"><span class="dias num ' + (c.asistencia === 'Controlado' ? clsPct(c.pct) : '') + '">' + (c.asistencia === 'Controlado' ? Math.round(c.pct * 100) : '–') + '</span><span class="fb-txt"><b>' + esc(c.persona) + '</b><small>' + (c.pend ? '<span class="txt-warn">guardando… · </span>' : '') + (c.asistencia === 'Controlado' ? '' : esc(c.asistencia) + ' · ') + esc(c.puesto + ' · ' + c.controlador) + '</small></span><span class="eps">' + c.items.filter(x => x.est !== 'NC').map(estChip).join('') + '</span></button>').join('') : vacio('Todavía no hay controles en esta inspección');
    $$('#iHechos [data-id]').forEach(b => b.onclick = () => Drawer.control(b.dataset.id));
    this.resultados();
    this.pintarSorteo();
  },
  tarjetaPersona(p, sorteo) {
    const M = App.M;
    const h = this.hechos();
    const u = Datos.ultimoControl(M, p.dni);
    const venc = p.req.map(e => Datos.estadoVida(Datos.ultimaEntrega(M, p.dni, e))).filter(v => v && v.estado === 'vencido').length;
    const hecho = h.dnis.has(p.dni);
    return '<div class="insp-p' + (hecho ? ' hecho' : '') + '"><button class="insp-p-main" data-dni="' + esc(p.dni) + '"><span class="avatar">' + esc(p.nombre.split(/\s+/).slice(0, 2).map(x => x[0]).join('')) + '</span><span class="fb-txt"><b>' + esc(p.nombre) + '</b><small>' + esc(p.puesto + ' · ' + p.sector + ' · ' + p.grupoTxt) + '</small><small class="' + (!u || (hoy0() - u.fecha) / DIA > 30 ? 'txt-warn' : 'muted') + '">' + (u ? 'Último control ' + fmtF(u.fecha) + ' (' + pctTxt(u.pct) + ')' : 'Nunca controlado') + (venc ? ' · <b class="txt-mal">' + venc + ' EPP vencido(s)</b>' : '') + (hecho ? ' · <b class="txt-ok">ya registrado en este turno</b>' : '') + '</small><span class="eps">' + p.req.map(e => '<span class="ep">' + esc(Datos.corto(e)) + '</span>').join('') + '</span></span>' + ICON.flecha + '</button>' +
      (sorteo ? '<button class="btn sm ghost" data-otro="' + esc(p.dni) + '" title="No está en el turno: sortear otro">No está · otro</button>' : '') + '</div>';
  },
  resultados() {
    const el = $('#iRes');
    if (!el) return;
    const l = this.q.trim() ? Datos.buscar(App.M, this.q, 8) : [];
    el.innerHTML = this.q.trim() ? (l.length ? l.map(p => this.tarjetaPersona(p)).join('') : vacio('Sin coincidencias entre las personas activas')) : '';
    $$('#iRes [data-dni]').forEach(b => b.onclick = () => Ficha.abrir(b.dataset.dni));
  },
  sortear() {
    const h = this.hechos();
    const excluir = Array.from(h.dnis).concat(this.sorteados);
    const nuevos = Datos.sorteo(App.M, { n: this.nSorteo, sector: this.sector, excluir });
    if (!nuevos.length) { toast('No quedan personas para sortear con ese filtro', 'warn'); return; }
    this.sorteados = this.sorteados.filter(d => !h.dnis.has(d)).concat(nuevos.map(p => p.dni));
    this.pintarSorteo();
  },
  pintarSorteo() {
    const el = $('#iSort');
    if (!el) return;
    const h = this.hechos();
    const l = this.sorteados.map(d => App.M.porDni.get(d)).filter(Boolean);
    el.innerHTML = l.length ? '<h4 class="sec-h"><span>Sorteados</span><span>' + l.filter(p => h.dnis.has(p.dni)).length + '/' + l.length + ' controlados</span></h4>' + l.map(p => this.tarjetaPersona(p, !h.dnis.has(p.dni))).join('') : '';
    $$('#iSort [data-dni]').forEach(b => b.onclick = () => Ficha.abrir(b.dataset.dni));
    $$('#iSort [data-otro]').forEach(b => b.onclick = () => {
      const dni = b.dataset.otro;
      const otro = Datos.sorteo(App.M, { n: 1, sector: this.sector, excluir: Array.from(h.dnis).concat(this.sorteados) })[0];
      this.sorteados = this.sorteados.map(d => d === dni ? (otro ? otro.dni : null) : d).filter(Boolean);
      if (!otro) toast('No quedan personas para sortear', 'warn');
      this.pintarSorteo();
    });
  }
};

const Ficha = {
  abrir(dni, existente) {
    const M = App.M;
    const p = M.porDni.get(dni);
    if (!p) return;
    const enInsp = App.vista === 'inspeccion';
    const ta = Datos.turnoActual();
    const fecha = existente ? existente.iso : enInsp ? VInspeccion.fecha : isoDia(ta.fecha);
    let turno = existente ? existente.turno : enInsp ? VInspeccion.turno : ta.turno;
    if (!M.config.turnos.includes(turno)) turno = ta.turno;
    const previo = existente || M.controles.find(c => c.dni === dni && c.iso === fecha && c.turno === turno);
    const val = {};
    const mot = {};
    const asig = {};
    let asis = previo ? previo.asistencia : 'Controlado';
    if (previo) previo.items.forEach(it => {
      val[it.epp] = it.est === 'NC' ? 'NO CORRESPONDE' : it.est;
      if (it.motivo) mot[it.epp] = it.motivo;
      if (!p.req.includes(it.epp)) asig[it.epp] = { asignado: it.asig, obs: it.obs };
    });
    const entregas = [];
    const puedeEnt = puede('faltantes.gestionar');
    const ultimo = Datos.ultimoControl(M, dni);
    const html = '<div class="ficha"><header class="dr-h"><span class="dr-grupo">' + esc(p.grupoTxt) + '</span><h2>' + esc(p.nombre) + '</h2><p>' + esc(p.sector + ' · ' + p.puesto + ' · DNI ' + p.dni) + '</p><p><b>' + fmtFC(Datos.fecha(fecha)) + ' · ' + esc(turno) + ' (' + esc(M.config.turnoHorario[turno] || '') + ')</b>' + (previo ? ' · <span class="txt-warn">editando</span>' : '') + '</p>' +
      (ultimo && ultimo !== previo ? '<p class="faint">Último control ' + fmtF(ultimo.fecha) + ': ' + pctTxt(ultimo.pct) + (ultimo.items.some(x => x.oblig && x.est === 'NO') ? ' · faltó ' + ultimo.items.filter(x => x.oblig && x.est === 'NO').map(x => Datos.corto(x.epp)).join(', ') : '') + '</p>' : '') + '</header>' +
      '<div class="seg asis" id="fAsis"><span class="seg-pill"></span>' + M.config.asistencias.map(a => '<button type="button" data-a="' + a + '" class="' + (a === asis ? 'on' : '') + '">' + a + '</button>').join('') + '</div>' +
      '<div id="fItems"></div>' +
      (puedeEnt ? '<div class="f-sec"><div class="f-sec-h"><h4>Entregas de EPP</h4><button type="button" class="btn sm" id="fEntMas">' + ICON.mas + 'Registrar entrega</button></div><div id="fEnt"></div></div>' : '') +
      '<label class="campo-f"><span>Observaciones del control</span><textarea id="fObs" rows="2" maxlength="500" placeholder="Opcional">' + esc(previo && previo.obs || '') + '</textarea></label>' +
      '<div class="acciones"><button class="btn" id="fGuardar">' + ICON.ok + 'Guardar</button>' + (enInsp && !existente ? '<button class="btn pri grande" id="fSig">' + ICON.flecha + 'Guardar y buscar otro</button>' : '') + '</div></div>';
    const panel = Modal.abrir(html, 'ancho ficha-m');
    const vidaTxt = e => {
      const ue = Datos.ultimaEntrega(M, dni, e);
      const v = Datos.estadoVida(ue);
      if (!ue) return '<small class="muted">Sin entregas registradas</small>';
      return '<small class="' + (v && v.estado === 'vencido' ? 'txt-mal' : v && v.estado === 'proximo' ? 'txt-warn' : 'muted') + '">Entregado ' + fmtFC(ue.fecha) + (ue.talle ? ' · T' + esc(ue.talle) : '') + (v ? ' · ' + (v.dias < 0 ? 'vida útil vencida hace ' + (-v.dias) + ' d' : 'recambio en ' + v.dias + ' d') : '') + '</small>';
    };
    const lista = () => p.req.concat(Object.keys(asig));
    const pintar = () => {
      const cont = $('#fItems', panel);
      if (asis !== 'Controlado') { cont.innerHTML = '<p class="nota">No se evalúan EPP: queda constancia de «' + esc(asis) + '» y no cuenta en el cumplimiento.</p>'; return; }
      const l = lista();
      const disp = M.epps.filter(e => !l.includes(e));
      cont.innerHTML = '<div class="f-acc"><button type="button" class="btn sm" id="fTodo">' + ICON.ok + 'Todo OK</button><span class="muted">' + l.filter(e => val[e]).length + ' de ' + l.length + ' marcados</span></div>' +
        l.map(e => {
          const v = val[e];
          const extra = asig[e];
          const etq = extra ? (extra.asignado ? '<small class="txt-warn">asignado · obligatorio</small>' : '<small class="muted">no obligatorio</small>') : '';
          return '<div class="f-item' + (v === 'NO' ? ' no' : v === 'SI' ? ' si' : '') + '" data-e="' + esc(e) + '"><div class="f-item-h"><div class="f-item-t"><b>' + esc(e) + '</b> ' + etq + vidaTxt(e) + '</div><div class="tri3">' +
            '<button type="button" data-v="SI" class="' + (v === 'SI' ? 'on' : '') + '">' + ICON.ok + '<span>Usa</span></button>' +
            '<button type="button" data-v="NO" class="' + (v === 'NO' ? 'on' : '') + '">' + ICON.cerrar + '<span>No usa</span></button>' +
            '<button type="button" data-v="NO CORRESPONDE" class="' + (v === 'NO CORRESPONDE' ? 'on' : '') + '" title="La tarea de hoy no lo requiere">N/A</button></div></div>' +
            (v === 'NO' ? '<div class="chips mini f-mot">' + M.config.motivos.map(m => '<button type="button" data-m="' + esc(m) + '" class="' + (mot[e] === m ? 'on' : '') + '">' + esc(m) + '</button>').join('') + (puedeEnt ? '<button type="button" class="ent-rapida" data-ent="' + esc(e) + '">' + ICON.mas + 'Entregar</button>' : '') + '</div>' : '') +
            (extra ? '<div class="f-asig"><label class="chk"><input type="checkbox" data-asig="' + esc(e) + '"' + (extra.asignado ? ' checked' : '') + '>Asignado por cubrir puesto (obligatorio)</label><input type="text" data-obs="' + esc(e) + '" maxlength="200" placeholder="Observación: puesto que cubre o motivo" value="' + esc(extra.obs || '') + '"><button type="button" class="btn ghost sm" data-quitar="' + esc(e) + '">Quitar</button></div>' : '') + '</div>';
        }).join('') +
        (disp.length ? '<div class="f-agregar"><button type="button" class="btn sm" id="fAgr">' + ICON.mas + 'Agregar elemento</button><select id="fExtra" hidden><option value="">Elegí el elemento…</option>' + disp.map(e => '<option>' + esc(e) + '</option>').join('') + '</select></div>' : '');
      $('#fTodo', cont).onclick = () => { lista().forEach(e => { if (val[e] !== 'NO CORRESPONDE') val[e] = 'SI'; }); pintar(); };
      $$('.f-item', cont).forEach(it => {
        const e = it.dataset.e;
        $$('[data-v]', it).forEach(b => b.onclick = () => { val[e] = val[e] === b.dataset.v ? undefined : b.dataset.v; pintar(); });
        $$('[data-m]', it).forEach(b => b.onclick = () => { mot[e] = b.dataset.m; pintar(); });
      });
      $$('[data-asig]', cont).forEach(c => c.onchange = () => { asig[c.dataset.asig].asignado = c.checked; pintar(); });
      $$('[data-obs]', cont).forEach(i => i.oninput = () => { asig[i.dataset.obs].obs = i.value; });
      $$('[data-quitar]', cont).forEach(b => b.onclick = () => { delete asig[b.dataset.quitar]; delete val[b.dataset.quitar]; pintar(); });
      $$('[data-ent]', cont).forEach(b => b.onclick = () => { EntregaForm.agregar(entregas, M, dni, b.dataset.ent, mot[b.dataset.ent], fecha); pintarEnt(); });
      const agr = $('#fAgr', cont);
      if (agr) agr.onclick = () => { const sel = $('#fExtra', cont); sel.hidden = false; agr.hidden = true; sel.focus(); };
      const ex = $('#fExtra', cont);
      if (ex) ex.onchange = () => { if (ex.value) { asig[ex.value] = { asignado: true, obs: '' }; pintar(); const o = $('[data-obs="' + CSS.escape(ex.value) + '"]', panel); if (o) o.focus(); } };
    };
    const pintarEnt = () => { const c = $('#fEnt', panel); if (c) EntregaForm.render(c, entregas, M, dni, pintarEnt); };
    $$('#fAsis button', panel).forEach(b => b.onclick = () => { asis = b.dataset.a; $$('#fAsis button', panel).forEach(x => x.classList.toggle('on', x === b)); BarraFiltros.pildoras(); pintar(); });
    const em = $('#fEntMas', panel);
    if (em) em.onclick = () => { EntregaForm.agregar(entregas, M, dni, null, null, fecha); pintarEnt(); };
    setTimeout(() => BarraFiltros.pildoras(), 0);
    pintar();
    pintarEnt();
    const guardar = sig => {
      const datos = { fecha, turno, dni, asistencia: asis, obs: $('#fObs', panel).value.trim() };
      if (existente) datos.id = existente.id;
      if (asis === 'Controlado') {
        const l = lista();
        const falta = p.req.filter(e => !val[e]);
        if (falta.length) { toast('Falta marcar: ' + falta.map(Datos.corto).join(', '), 'warn', 4500); return; }
        const sinMarca = l.filter(e => !val[e]);
        if (sinMarca.length) { toast('Marcá o quitá: ' + sinMarca.map(Datos.corto).join(', '), 'warn', 4500); return; }
        const sinMot = l.filter(e => val[e] === 'NO' && !mot[e]);
        if (sinMot.length) { toast('Elegí el motivo de: ' + sinMot.map(Datos.corto).join(', '), 'warn', 4500); return; }
        const sinObs = Object.keys(asig).filter(e => asig[e].asignado && !String(asig[e].obs || '').trim());
        if (sinObs.length) { toast('Escribí la observación de lo asignado: ' + sinObs.map(Datos.corto).join(', '), 'warn', 4500); return; }
        if (!l.some(e => val[e] === 'SI' || val[e] === 'NO')) { toast('No hay EPP controlados. Si no se pudo controlar, elegí otra asistencia.', 'warn', 5000); return; }
        datos.items = l.map(e => ({ epp: e, estado: val[e], motivo: val[e] === 'NO' ? mot[e] : '', asignado: !!(asig[e] && asig[e].asignado), obs: asig[e] ? String(asig[e].obs || '').trim() : '' }));
      }
      const errEnt = EntregaForm.validar(entregas, M);
      if (errEnt) { toast(errEnt, 'warn', 5000); return; }
      if (entregas.length) datos.entregas = EntregaForm.datos(entregas);
      Modal.cerrar();
      guardarEnCola('controlGuardar', datos, p.nombre + ' · ' + fmtFC(Datos.fecha(fecha)) + ' ' + turno);
      const ob = (datos.items || []).filter(x => (p.req.includes(x.epp) || x.asignado) && x.estado !== 'NO CORRESPONDE');
      const resumen = asis === 'Controlado' ? ob.filter(x => x.estado === 'SI').length + '/' + ob.length + ' EPP' : asis;
      if (App.vista === 'inspeccion') {
        VInspeccion.q = '';
        const b = $('#iBuscar');
        if (b) { b.value = ''; VInspeccion.resultados(); }
        if (sig && b) setTimeout(() => b.focus(), 120);
      }
      toast(p.nombre.split(' ')[0] + ' · ' + resumen + (entregas.length ? ' · ' + entregas.length + ' entrega(s)' : '') + (navigator.onLine === false ? ' · sin conexión, queda en cola' : ' · guardando en segundo plano'), navigator.onLine === false ? 'warn' : 'ok', 1800);
    };
    $('#fGuardar', panel).onclick = () => guardar(false);
    const s = $('#fSig', panel);
    if (s) s.onclick = () => guardar(true);
  }
};
