'use strict';

const Turno = {
  actual() {
    const h = new Date().getHours();
    return h >= 6 && h < 14 ? 'Mañana' : h >= 14 && h < 22 ? 'Tarde' : 'Noche';
  }
};

const VControl = {
  fecha: null,
  turno: null,
  sector: '*',
  q: '',
  soloPend: false,
  montar() {
    if (!this.fecha) this.fecha = isoDia(hoy0());
    if (!this.turno) this.turno = almacen.get('epp-turno', Turno.actual());
    const M = App.M;
    const min = puede('control.editar') ? '' : isoDia(new Date(hoy0().getTime() - M.config.diasCarga * DIA));
    $('#app').innerHTML = '<section class="card ctrl-top" style="--i:0"><div class="ctrl-barra">' +
      '<label class="campo-f"><span>Fecha</span><input type="date" id="cFecha" value="' + this.fecha + '" max="' + isoDia(hoy0()) + '"' + (min ? ' min="' + min + '"' : '') + '></label>' +
      '<div class="campo-f"><span>Turno</span><div class="seg" id="cTurno"><span class="seg-pill"></span>' + M.config.turnos.map(t => '<button data-t="' + t + '" class="' + (t === this.turno ? 'on' : '') + '">' + t + '</button>').join('') + '</div></div>' +
      '<div class="ctrl-prog"><div class="ctrl-prog-h"><b id="cProgTxt"></b><span id="cProgPct" class="num"></span></div><div class="est-barra"><i id="cProgBar"></i></div></div></div>' +
      '<div class="ctrl-barra ctrl-b2"><div class="chips mini" id="cSect"></div><label class="buscar">' + ICON.buscar + '<input type="search" id="cBuscar" placeholder="Buscar persona…" value="' + esc(this.q) + '"></label><label class="chk"><input type="checkbox" id="cPend"' + (this.soloPend ? ' checked' : '') + '>Solo pendientes</label></div></section>' +
      '<div id="cLista" class="ctrl-lista"></div>';
    $('#cFecha').onchange = e => { this.fecha = e.target.value || isoDia(hoy0()); this.lista(); };
    $$('#cTurno button').forEach(b => b.onclick = () => { this.turno = b.dataset.t; almacen.set('epp-turno', this.turno); $$('#cTurno button').forEach(x => x.classList.toggle('on', x === b)); BarraFiltros.pildoras(); this.lista(); });
    $('#cBuscar').oninput = e => { this.q = e.target.value; this.lista(); };
    $('#cPend').onchange = e => { this.soloPend = e.target.checked; this.lista(); };
    setTimeout(() => BarraFiltros.pildoras(), 0);
  },
  actualizar() { this.lista(); },
  registro(dni) {
    const pend = Cola.mios().filter(x => x.accion === 'controlGuardar' && x.datos.dni === dni && x.datos.fecha === this.fecha && x.datos.turno === this.turno).pop();
    if (pend) return { pend: true, asistencia: pend.datos.asistencia, items: pend.datos.items || [], error: pend.estado === 'error' };
    return App.M.controles.find(c => c.dni === dni && c.iso === this.fecha && c.turno === this.turno) || null;
  },
  personas() {
    return App.M.personas.filter(p => p.activo).sort((a, b) => a.sector.localeCompare(b.sector) || a.nombre.localeCompare(b.nombre));
  },
  lista() {
    if (!$('#cLista')) return;
    const todas = this.personas();
    const sectores = Array.from(new Set(todas.map(p => p.sector)));
    const reg = new Map(todas.map(p => [p.dni, this.registro(p.dni)]));
    const hechos = todas.filter(p => reg.get(p.dni)).length;
    $('#cProgTxt').textContent = hechos + ' de ' + todas.length + ' personas registradas';
    $('#cProgPct').textContent = fmtPct(todas.length ? hechos / todas.length : 0);
    $('#cProgBar').style.width = (todas.length ? hechos / todas.length * 100 : 0).toFixed(1) + '%';
    $('#cSect').innerHTML = [['*', 'Todos']].concat(sectores.map(s => [s, s])).map(([k, t]) => {
      const de = todas.filter(p => k === '*' || p.sector === k);
      return '<button data-s="' + esc(k) + '" class="' + (this.sector === k ? 'on' : '') + '">' + esc(t) + ' <small class="num">' + de.filter(p => reg.get(p.dni)).length + '/' + de.length + '</small></button>';
    }).join('');
    $$('#cSect button').forEach(b => b.onclick = () => { this.sector = b.dataset.s; this.lista(); });
    const q = norm(this.q);
    const vis = todas.filter(p => (this.sector === '*' || p.sector === this.sector) && (!q || norm(p.nombre + ' ' + p.puesto + ' ' + p.dni).includes(q)) && (!this.soloPend || !reg.get(p.dni)));
    const fila = (p, i) => {
      const r = reg.get(p.dni);
      let estado = '<span class="cst pend">Pendiente</span>';
      if (r && r.pend) estado = '<span class="cst ' + (r.error ? 'mal' : 'cola') + '">' + (r.error ? 'Rechazado' : 'Por enviar') + '</span>';
      else if (r && r.asistencia !== 'Controlado') estado = '<span class="cst gris">' + esc(r.asistencia) + '</span>';
      else if (r) estado = '<span class="cst ' + (r.pct === 1 ? 'ok' : 'mal') + '">' + pctTxt(r.pct) + '</span>';
      return '<button class="ctrl-p' + (r ? ' hecho' : '') + '" data-dni="' + esc(p.dni) + '" style="--i:' + Math.min(i, 30) + '"><span class="avatar">' + esc(p.nombre.split(/\s+/).slice(0, 2).map(x => x[0]).join('')) + '</span><span class="fb-txt"><b>' + esc(p.nombre) + '</b><small>' + esc(p.puesto + ' · ' + p.grupoTxt + ' · ' + p.req.length + ' EPP') + '</small></span>' + estado + '</button>';
    };
    let html = '';
    let i = 0;
    const grupos = this.sector === '*' ? sectores : [this.sector];
    grupos.forEach(s => {
      const de = vis.filter(p => p.sector === s);
      if (!de.length) return;
      html += '<h4 class="sec-h"><span>' + esc(s) + '</span><span>' + de.length + '</span></h4><div class="ctrl-g">' + de.map(p => fila(p, i++)).join('') + '</div>';
    });
    $('#cLista').innerHTML = html || vacio(this.soloPend ? 'Todos registrados en este turno' : 'Sin personas');
    $$('#cLista [data-dni]').forEach(b => b.onclick = () => Ficha.abrir(b.dataset.dni));
  },
  siguiente(dni) {
    const l = this.personas().filter(p => (this.sector === '*' || p.sector === this.sector));
    const i = l.findIndex(p => p.dni === dni);
    return l.slice(i + 1).concat(l.slice(0, i)).find(p => !this.registro(p.dni));
  }
};

const Ficha = {
  abrir(dni, existente) {
    const M = App.M;
    const p = M.porDni.get(dni);
    if (!p) return;
    const fecha = existente ? existente.iso : (App.vista === 'control' ? VControl.fecha : isoDia(hoy0()));
    let turno = existente ? existente.turno : (App.vista === 'control' ? VControl.turno : Turno.actual());
    if (!M.config.turnos.includes(turno)) turno = Turno.actual();
    const previo = existente || (App.vista === 'control' ? VControl.registro(dni) : M.controles.find(c => c.dni === dni && c.iso === fecha && c.turno === turno));
    const val = {};
    const mot = {};
    let asis = previo ? previo.asistencia : 'Controlado';
    if (previo) (previo.items || []).forEach(it => { const e = it.est === 'NC' ? 'NO CORRESPONDE' : it.est || it.estado; val[it.epp] = e; if (it.motivo) mot[it.epp] = it.motivo; });
    const extras = Object.keys(val).filter(e => !p.req.includes(e));
    let lista = p.req.concat(extras);
    const ultimo = M.controles.filter(c => c.dni === dni && c.asistencia === 'Controlado' && c.id !== (previo && previo.id)).pop();
    const html = '<div class="ficha"><header class="dr-h"><span class="dr-grupo">' + esc(p.grupoTxt) + '</span><h2>' + esc(p.nombre) + '</h2><p>' + esc(p.sector + ' · ' + p.puesto) + ' · <b>' + fmtFC(Datos.fecha(fecha)) + ' · ' + esc(turno) + '</b>' + (previo ? ' · <span class="txt-warn">editando</span>' : '') + '</p>' +
      (ultimo ? '<p class="faint">Último control ' + fmtF(ultimo.fecha) + ': ' + pctTxt(ultimo.pct) + (ultimo.items.some(x => x.est === 'NO') ? ' · faltó ' + ultimo.items.filter(x => x.est === 'NO').map(x => Datos.corto(x.epp)).join(', ') : '') + '</p>' : '') + '</header>' +
      '<div class="seg asis" id="fAsis"><span class="seg-pill"></span>' + M.config.asistencias.map(a => '<button type="button" data-a="' + a + '" class="' + (a === asis ? 'on' : '') + '">' + a + '</button>').join('') + '</div>' +
      '<div id="fItems"></div>' +
      '<label class="campo-f"><span>Observaciones</span><textarea id="fObs" rows="2" maxlength="500" placeholder="Opcional">' + esc(previo && previo.obs || '') + '</textarea></label>' +
      '<div class="acciones"><button class="btn" id="fGuardar">' + ICON.ok + 'Guardar</button>' + (App.vista === 'control' && !existente ? '<button class="btn pri grande" id="fSig">' + ICON.flecha + 'Guardar y siguiente</button>' : '') + '</div></div>';
    const panel = Modal.abrir(html, 'ancho ficha-m');
    const pintar = () => {
      const cont = $('#fItems', panel);
      if (asis !== 'Controlado') { cont.innerHTML = '<p class="nota">No se evalúan EPP: el registro deja constancia de «' + esc(asis) + '» y no cuenta en el cumplimiento.</p>'; return; }
      const disponibles = M.epps.filter(e => !lista.includes(e));
      cont.innerHTML = '<div class="f-acc"><button type="button" class="btn sm" id="fTodo">' + ICON.ok + 'Todo OK</button><span class="muted">' + lista.filter(e => val[e]).length + ' de ' + lista.length + ' marcados</span></div>' +
        lista.map(e => {
          const v = val[e];
          const req = p.req.includes(e);
          return '<div class="f-item' + (v === 'NO' ? ' no' : v === 'SI' ? ' si' : '') + '" data-e="' + esc(e) + '"><div class="f-item-h"><b>' + esc(e) + (req ? '' : ' <small class="muted">(no exigido)</small>') + '</b><div class="tri3">' +
            '<button type="button" data-v="SI" class="' + (v === 'SI' ? 'on' : '') + '" aria-label="Usa">' + ICON.ok + '<span>Usa</span></button>' +
            '<button type="button" data-v="NO" class="' + (v === 'NO' ? 'on' : '') + '" aria-label="No usa">' + ICON.cerrar + '<span>No usa</span></button>' +
            '<button type="button" data-v="NO CORRESPONDE" class="' + (v === 'NO CORRESPONDE' ? 'on' : '') + '" title="No corresponde hoy (tarea que no lo requiere)">N/C</button></div></div>' +
            (v === 'NO' ? '<div class="chips mini f-mot">' + M.config.motivos.map(m => '<button type="button" data-m="' + esc(m) + '" class="' + (mot[e] === m ? 'on' : '') + '">' + esc(m) + '</button>').join('') + '</div>' : '') + '</div>';
        }).join('') +
        (disponibles.length ? '<label class="campo-f"><span>Controlar otro EPP</span><select id="fExtra"><option value="">Agregar…</option>' + disponibles.map(e => '<option>' + esc(e) + '</option>').join('') + '</select></label>' : '');
      $('#fTodo', cont).onclick = () => { lista.forEach(e => { if (val[e] !== 'NO CORRESPONDE') val[e] = 'SI'; }); pintar(); };
      $$('.f-item', cont).forEach(it => {
        const e = it.dataset.e;
        $$('[data-v]', it).forEach(b => b.onclick = () => { val[e] = val[e] === b.dataset.v ? undefined : b.dataset.v; pintar(); });
        $$('[data-m]', it).forEach(b => b.onclick = () => { mot[e] = b.dataset.m; pintar(); });
      });
      const ex = $('#fExtra', cont);
      if (ex) ex.onchange = () => { if (ex.value) { lista = lista.concat(ex.value); pintar(); } };
    };
    $$('#fAsis button', panel).forEach(b => b.onclick = () => { asis = b.dataset.a; $$('#fAsis button', panel).forEach(x => x.classList.toggle('on', x === b)); BarraFiltros.pildoras(); pintar(); });
    setTimeout(() => BarraFiltros.pildoras(), 0);
    pintar();
    const guardar = async sig => {
      const datos = { fecha, turno, dni, asistencia: asis, obs: $('#fObs', panel).value.trim() };
      if (existente) datos.id = existente.id;
      if (asis === 'Controlado') {
        const falta = p.req.filter(e => !val[e]);
        if (falta.length) { toast('Falta marcar: ' + falta.map(Datos.corto).join(', '), 'warn', 4500); return; }
        const sinMot = lista.filter(e => val[e] === 'NO' && !mot[e]);
        if (sinMot.length) { toast('Elegí el motivo de: ' + sinMot.map(Datos.corto).join(', '), 'warn', 4500); return; }
        if (!lista.some(e => val[e] === 'SI' || val[e] === 'NO')) { toast('No hay EPP controlados. Si no se pudo controlar, elegí otra asistencia.', 'warn', 5000); return; }
        datos.items = lista.filter(e => val[e]).map(e => ({ epp: e, estado: val[e], motivo: val[e] === 'NO' ? mot[e] : '' }));
      }
      const btns = $$('.acciones .btn', panel);
      btns.forEach(b => { b.disabled = true; });
      const it = Cola.agregar('controlGuardar', datos, p.nombre + ' · ' + fmtFC(Datos.fecha(fecha)) + ' ' + turno);
      const resumen = asis === 'Controlado' ? datos.items.filter(x => x.estado === 'SI').length + '/' + datos.items.filter(x => x.estado !== 'NO CORRESPONDE').length + ' EPP' : asis;
      Modal.cerrar();
      if (App.vista === 'control') VControl.lista();
      const siguiente = sig ? VControl.siguiente(dni) : null;
      if (siguiente) setTimeout(() => Ficha.abrir(siguiente.dni), 120);
      if (navigator.onLine === false) { toast('Guardado sin conexión: ' + p.nombre + ' (' + resumen + ')', 'warn', 3000); return; }
      toast(p.nombre.split(' ')[0] + ' · ' + resumen + ' · enviando…', 'info', 1800);
      Cola.procesar().then(r => { if (r && r.errores && Cola.items().some(x => x.id === it.id && x.estado === 'error')) toast('Rechazado: ' + Cola.items().find(x => x.id === it.id).error, 'bad', 7000); });
    };
    $('#fGuardar', panel).onclick = () => guardar(false);
    const s = $('#fSig', panel);
    if (s) s.onclick = () => guardar(true);
  }
};
