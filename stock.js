'use strict';

const EntregaForm = {
  depPref() { return VStock.dep && VStock.dep !== '*' ? VStock.dep : (window.CONFIG && CONFIG.DEPOSITO) || 'CMP'; },
  artsDe(M, epp) {
    const pref = this.depPref();
    return M.articulos.filter(a => a.activo && a.epp === epp).sort((a, b) => (a.dep !== pref) - (b.dep !== pref) || a.dep.localeCompare(b.dep) || a.desc.localeCompare(b.desc) || String(a.talle).localeCompare(String(b.talle), 'es', { numeric: true }));
  },
  sugerirArt(M, dni, epp) {
    const arts = this.artsDe(M, epp);
    const ue = Datos.ultimaEntrega(M, dni, epp);
    const conStock = arts.filter(a => a.stock > 0);
    const pref = this.depPref();
    const mismo = ue && ue.talle ? conStock.find(a => a.talle === ue.talle && a.dep === pref) || conStock.find(a => a.talle === ue.talle) : null;
    return mismo || (arts.length && !arts.some(a => a.talle) ? conStock[0] : null) || (ue && ue.talle ? null : conStock[0]) || null;
  },
  agregar(lista, M, dni, epp, motivoItem, fecha) {
    const p = M.porDni.get(dni);
    const req = p ? p.req : M.epps;
    const e = epp || req.find(x => { const v = Datos.estadoVida(Datos.ultimaEntrega(M, dni, x)); return !v || v.estado !== 'ok'; }) || req[0] || M.epps[0];
    if (lista.some(x => x.epp === e) && epp) return;
    const ue = Datos.ultimaEntrega(M, dni, e);
    const v = Datos.estadoVida(ue);
    const motivo = motivoItem === 'Roto / dañado' ? 'Rotura / desgaste' : motivoItem === 'Talle inadecuado' ? 'Talle inadecuado' : !ue ? 'Primera entrega' : v && v.estado !== 'ok' ? 'Recambio por vida útil' : 'Rotura / desgaste';
    const art = this.sugerirArt(M, dni, e);
    lista.push({ epp: e, articulo: art ? art.id : '', talle: art ? art.talle : ue ? ue.talle : '', cantidad: 1, fecha: fecha || isoDia(hoy0()), vida: (M.cfgEpp[e] || {}).vida, motivo, obs: '' });
  },
  render(cont, lista, M, dni, repintar) {
    if (!lista.length) { cont.innerHTML = '<p class="muted f-vacio">Sin entregas en este registro.</p>'; return; }
    const ue = e => Datos.ultimaEntrega(M, dni, e);
    cont.innerHTML = lista.map((x, i) => {
      const cfg = M.cfgEpp[x.epp] || {};
      const arts = this.artsDe(M, x.epp);
      const art = arts.find(a => a.id === x.articulo);
      const prox = x.vida ? new Date(Datos.fecha(x.fecha).getTime() + Number(x.vida) * DIA) : null;
      const u = ue(x.epp);
      return '<div class="ent-fila" data-i="' + i + '">' +
        '<label class="campo-f"><span>Elemento</span><select data-k="epp">' + M.epps.map(e => '<option' + (e === x.epp ? ' selected' : '') + '>' + esc(e) + '</option>').join('') + '</select></label>' +
        '<label class="campo-f ent-art"><span>Artículo de stock</span><select data-k="articulo"><option value="">Sin descontar stock</option>' + arts.map(a => '<option value="' + esc(a.id) + '"' + (a.id === x.articulo ? ' selected' : '') + (a.stock <= 0 ? ' disabled' : '') + '>' + esc((M.depositos.length > 1 ? a.dep + ' · ' : '') + a.desc + (a.talle ? ' · T' + a.talle : '') + ' · stock ' + a.stock) + '</option>').join('') + '</select></label>' +
        (art ? '' : cfg.talle ? '<label class="campo-f"><span>Talle</span><select data-k="talle"><option value="">–</option>' + (cfg.talles || []).map(t => '<option' + (String(t) === String(x.talle) ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>' : '') +
        '<label class="campo-f ent-n"><span>Cant.</span><input type="number" min="1" max="50" data-k="cantidad" value="' + x.cantidad + '"></label>' +
        '<label class="campo-f"><span>Fecha</span><input type="date" data-k="fecha" value="' + x.fecha + '" max="' + isoDia(Datos.turnoActual().fecha) + '"></label>' +
        '<label class="campo-f ent-n"><span>Vida útil (días)</span><input type="number" min="0" max="3650" data-k="vida" value="' + esc(x.vida) + '"></label>' +
        '<label class="campo-f"><span>Motivo</span><select data-k="motivo">' + M.config.motivosEntrega.map(m => '<option' + (m === x.motivo ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select></label>' +
        '<button type="button" class="btn ghost icon sm" data-quitar="' + i + '" aria-label="Quitar entrega">' + ICON.cerrar + '</button>' +
        '<small class="ent-nota muted">' + (prox ? 'Próximo recambio: <b>' + fmtFC(prox) + '</b>' : 'Sin vencimiento') + (u ? ' · anterior ' + fmtFC(u.fecha) + (u.talle ? ' T' + esc(u.talle) : '') : ' · primera entrega registrada') + (!arts.length ? ' · <span class="txt-warn">no hay artículos de stock para este EPP</span>' : '') + '</small></div>';
    }).join('');
    $$('.ent-fila', cont).forEach(f => {
      const x = lista[Number(f.dataset.i)];
      $$('[data-k]', f).forEach(inp => inp.onchange = () => {
        const k = inp.dataset.k;
        x[k] = k === 'cantidad' ? Number(inp.value) || 1 : inp.value;
        if (k === 'epp') { const a = this.sugerirArt(M, dni, x.epp); x.articulo = a ? a.id : ''; x.talle = a ? a.talle : ''; x.vida = (M.cfgEpp[x.epp] || {}).vida; }
        if (k === 'articulo') { const a = M.articulos.find(z => z.id === x.articulo); x.talle = a ? a.talle : ''; }
        repintar();
      });
      $('[data-quitar]', f).onclick = () => { lista.splice(Number(f.dataset.i), 1); repintar(); };
    });
  },
  validar(lista, M) {
    const pedido = {};
    for (const x of lista) {
      if (!x.fecha) return 'Falta la fecha de entrega de ' + x.epp;
      if (!(x.cantidad >= 1)) return 'Cantidad inválida en ' + x.epp;
      if (x.vida === '' || x.vida == null || !(Number(x.vida) >= 0)) return 'Vida útil inválida en ' + x.epp;
      if (x.articulo) pedido[x.articulo] = (pedido[x.articulo] || 0) + Number(x.cantidad);
    }
    for (const id of Object.keys(pedido)) {
      const a = M.articulos.find(z => z.id === id);
      if (a && a.stock < pedido[id]) return 'Stock insuficiente de ' + a.epp + ' ' + a.desc + (a.talle ? ' T' + a.talle : '') + ': hay ' + a.stock;
    }
    return '';
  },
  datos(lista) {
    return lista.map(x => ({ epp: x.epp, articulo: x.articulo, talle: x.talle, cantidad: Number(x.cantidad), fecha: x.fecha, vida: Number(x.vida), motivo: x.motivo, obs: x.obs }));
  }
};

const Entrega = {
  abrir(dni, epp) {
    const M = App.M;
    if (!dni) return this.elegir(epp);
    const p = M.porDni.get(dni);
    if (!p) return;
    const lista = [];
    const pend = Datos.faltantes(M).find(f => f.dni === dni && f.epp === epp);
    EntregaForm.agregar(lista, M, dni, epp, pend ? pend.motivo : null);
    const panel = Modal.abrir('<h2>Registrar entrega</h2><p class="muted"><b>' + esc(p.nombre) + '</b> · ' + esc(p.sector + ' · ' + p.puesto + ' · ' + p.grupoTxt) + '</p><div id="eLista"></div><div class="acciones"><button type="button" class="btn sm ghost" id="eMas">' + ICON.mas + 'Otro elemento</button><button class="btn pri" id="eOk">' + ICON.ok + 'Registrar</button></div>', 'ancho');
    const pintar = () => EntregaForm.render($('#eLista', panel), lista, M, dni, pintar);
    pintar();
    $('#eMas', panel).onclick = () => { EntregaForm.agregar(lista, M, dni, null, null); pintar(); };
    $('#eOk', panel).onclick = () => {
      if (!lista.length) { toast('Agregá al menos un elemento', 'warn'); return; }
      const err = EntregaForm.validar(lista, App.M);
      if (err) { toast(err, 'warn', 5000); return; }
      Modal.cerrar();
      guardarEnCola('entregaRegistrar', { dni, entregas: EntregaForm.datos(lista) }, 'Entrega · ' + p.nombre + ' · ' + lista.map(x => Datos.corto(x.epp)).join(', '));
      toast('Entrega registrada · stock actualizado', 'ok', 1800);
    };
  },
  elegir(epp) {
    const panel = Modal.abrir('<h2>Registrar entrega</h2><p class="muted">Elegí la persona</p><label class="buscar grande">' + ICON.buscar + '<input type="search" id="eqBus" placeholder="Apellido, nombre o DNI…" autocomplete="off"></label><div id="eqRes" class="lista"></div>', 'ancho');
    const inp = $('#eqBus', panel);
    inp.oninput = () => {
      const l = Datos.buscar(App.M, inp.value, 8);
      $('#eqRes', panel).innerHTML = l.map(p => '<button class="fila-b" data-dni="' + esc(p.dni) + '"><span class="avatar">' + esc(p.nombre.split(/\s+/).slice(0, 2).map(x => x[0]).join('')) + '</span><span class="fb-txt"><b>' + esc(p.nombre) + '</b><small>' + esc(p.puesto + ' · ' + p.sector) + '</small></span><span></span></button>').join('');
      $$('#eqRes [data-dni]', panel).forEach(b => b.onclick = () => this.abrir(b.dataset.dni, epp));
    };
    setTimeout(() => inp.focus(), 80);
  }
};

const VStock = {
  tab: 'stock',
  dep: null,
  TABS: [['stock', 'Stock'], ['reponer', 'Reponer'], ['entregas', 'Entregas'], ['movimientos', 'Ingresos y movimientos'], ['config', 'Vida útil y talles']],
  montar() {
    if (this.dep == null) this.dep = almacen.get('epp-deposito', (window.CONFIG && CONFIG.DEPOSITO) || 'CMP');
    const deps = [['*', 'Todos']].concat(App.M.depositos.map(d => [d, d]));
    $('#app').innerHTML = '<div class="st-cab"><div class="seg tabs stock-tabs" id="tabsSt"><span class="seg-pill"></span>' + this.TABS.map(([k, t]) => '<button data-t="' + k + '" class="' + (this.tab === k ? 'on' : '') + '">' + t + '</button>').join('') + '</div>' +
      '<div class="seg st-dep" id="segDep" title="Depósito"><span class="seg-pill"></span>' + deps.map(([k, t]) => '<button data-d="' + esc(k) + '" class="' + (this.dep === k ? 'on' : '') + '">' + esc(t) + '</button>').join('') + '</div></div><div id="stCuerpo"></div>';
    $$('#tabsSt button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; $$('#tabsSt button').forEach(x => x.classList.toggle('on', x === b)); BarraFiltros.pildoras(); this.actualizar(); });
    $$('#segDep button').forEach(b => b.onclick = () => { this.dep = b.dataset.d; almacen.set('epp-deposito', this.dep); $$('#segDep button').forEach(x => x.classList.toggle('on', x === b)); BarraFiltros.pildoras(); this.actualizar(); });
    setTimeout(() => BarraFiltros.pildoras(), 0);
  },
  actualizar() {
    this[this.tab]();
  },
  barra(btns) {
    return '<div class="acciones st-acc">' + btns.filter(Boolean).join('') + '</div>';
  },
  stock() {
    const M = App.M;
    const gest = puede('stock.gestionar');
    const enDep = a => this.dep === '*' || a.dep === this.dep;
    const res = Datos.stockPorEpp(M, this.dep);
    $('#stCuerpo').innerHTML = this.barra([gest ? '<button class="btn pri sm" id="stIng">' + ICON.mas + 'Registrar ingreso</button>' : '', gest ? '<button class="btn sm" id="stArt">' + ICON.mas + 'Nuevo artículo</button>' : '', puede('faltantes.gestionar') ? '<button class="btn sm" id="stEnt">' + ICON.persona + 'Entregar a una persona</button>' : '']) +
      (res.length ? '<div class="entregar st-res">' + res.map(o => '<button data-epp="' + esc(o.epp) + '" class="' + (o.bajo ? 'bajo' : '') + '"><b class="num">' + o.stock + '</b><span>' + esc(o.epp) + '</span><small>' + o.arts + ' artículo(s)' + (o.bajo ? ' · ' + o.bajo + ' bajo mínimo' : '') + '</small></button>').join('') + '</div>' : '') +
      tarjeta(1, '', 'Artículos', 'Cada artículo es un EPP de una marca, modelo y talle · el stock se calcula con ingresos, entregas y ajustes', '<div id="tArt"></div>');
    const t = Tabla.crear({
      cont: '#tArt', unidad: 'artículos', placeholder: 'Buscar EPP, marca, modelo, talle…', orden: 'epp',
      filas: () => M.articulos.filter(enDep),
      texto: a => [a.id, a.epp, a.marca, a.modelo, a.talle, a.carac, a.obs, a.dep].join(' '),
      id: a => a.id,
      clic: id => this.articulo(id),
      vacio: gest ? 'Todavía no hay artículos. Creá el primero con «Nuevo artículo».' : 'Todavía no hay artículos',
      cols: [
        { k: 'epp', t: 'EPP', v: a => a.epp + String(a.talle).padStart(4, '0'), h: a => '<b>' + esc(a.epp) + '</b><br><small class="muted">' + esc(a.id) + (a.activo ? '' : ' · inactivo') + (a.pend ? ' · <span class="txt-warn">guardando…</span>' : '') + '</small>' },
        { k: 'dep', t: 'Depósito', v: a => a.dep, h: a => '<span class="ep">' + esc(a.dep) + '</span>' },
        { k: 'desc', t: 'Marca / modelo', v: a => a.desc, h: a => esc(a.desc) + (a.carac ? '<br><small class="muted">' + esc(a.carac) + '</small>' : '') },
        { k: 'talle', t: 'Talle', v: a => a.talle, h: a => esc(a.talle || '–') },
        { k: 'stock', t: 'Stock', r: 1, v: a => a.stock, h: a => '<b class="num ' + (a.stock <= 0 ? 'txt-mal' : a.min && a.stock <= a.min ? 'txt-warn' : '') + '">' + a.stock + '</b>' },
        { k: 'min', t: 'Mínimo', r: 1, v: a => a.min, h: a => '<span class="num">' + (a.min || '–') + '</span>' },
        { k: 'est', t: 'Estado', v: a => a.stock - a.min, h: a => !a.activo ? '<span class="ep">Inactivo</span>' : /^REVISAR/.test(a.obs) ? '<span class="ep ep-warn" title="' + esc(a.obs) + '">Revisar</span>' : a.stock <= 0 ? '<span class="ep ep-no">Sin stock</span>' : a.min && a.stock <= a.min ? '<span class="ep ep-warn">Reponer</span>' : '<span class="ep ep-si">OK</span>' }
      ]
    });
    t.render();
    $$('.st-res [data-epp]').forEach(b => b.onclick = () => { t.st.q = b.dataset.epp; t.render(); });
    const i = $('#stIng'); if (i) i.onclick = () => this.ingreso();
    const a = $('#stArt'); if (a) a.onclick = () => this.articulo(null);
    const e = $('#stEnt'); if (e) e.onclick = () => Entrega.abrir(null);
  },
  reponer() {
    const M = App.M;
    const venc = Datos.vencimientos(M);
    const falt = Datos.faltantes(M);
    const ent = puede('faltantes.gestionar');
    const fila = (o, i, badge, cls, txt) => '<div class="fila-b" style="--i:' + i + '"><span class="dias num ' + cls + '">' + badge + '</span><button class="fb-txt lnk" data-dni="' + esc(o.dni) + '"><b>' + esc(o.persona) + '</b><small>' + txt + '</small></button>' + (ent ? '<button class="btn sm pri" data-ent="' + esc(o.dni + '|' + o.epp) + '">' + ICON.ok + 'Entregar</button>' : '<span></span>') + '</div>';
    $('#stCuerpo').innerHTML = '<div class="grid g2">' +
      tarjeta(1, '', 'Vida útil vencida o por vencer', 'Según la última entrega de cada EPP y su vida útil · aviso ' + Datos.DIAS_AVISO + ' días antes', venc.length ? '<div class="lista">' + venc.map((v, i) => fila(v, i, v.dias < 0 ? '+' + (-v.dias) + 'd' : v.dias + 'd', v.estado === 'vencido' ? 'mal' : 'warn', esc(v.epp + (v.talle ? ' T' + v.talle : '')) + ' · ' + (v.estado === 'vencido' ? 'venció ' : 'vence ') + fmtFC(v.prox))).join('') + '</div>' : vacio('Nada vencido ni por vencer')) +
      tarjeta(2, '', 'Pendientes de entrega', 'Marcados «No usa» por rotura, sin stock, talle o no entregado, sin entrega posterior', falt.length ? '<div class="lista">' + falt.map((f, i) => fila(f, i, Math.round((hoy0() - f.desde) / DIA) + 'd', 'warn', esc(f.epp + ' · ' + f.motivo) + ' · desde ' + fmtFC(f.desde))).join('') + '</div>' : vacio('Sin pendientes')) +
      '</div>';
    $$('#stCuerpo [data-ent]').forEach(b => b.onclick = () => { const [d, e] = b.dataset.ent.split('|'); Entrega.abrir(d, e); });
    $$('#stCuerpo [data-dni]').forEach(b => b.onclick = () => Drawer.persona(b.dataset.dni));
  },
  entregas() {
    const M = App.M;
    $('#stCuerpo').innerHTML = this.barra([puede('faltantes.gestionar') ? '<button class="btn pri sm" id="stEnt2">' + ICON.persona + 'Entregar a una persona</button>' : '']) + tarjeta(1, '', 'Entregas registradas', 'Desde controles o registradas aparte', '<div id="tEnt"></div>');
    Tabla.crear({
      cont: '#tEnt', unidad: 'entregas', placeholder: 'Buscar persona, EPP, talle…', orden: 'fecha', dir: -1,
      filas: () => M.entregas,
      texto: e => [e.persona, e.epp, e.desc, e.talle, e.motivo, e.entrego, fmtFC(e.fecha)].join(' '),
      id: e => e.dni,
      clic: dni => Drawer.persona(dni),
      cols: [
        { k: 'fecha', t: 'Fecha', v: e => e.fecha.getTime(), h: e => '<span class="num nw">' + fmtFC(e.fecha) + '</span>' },
        { k: 'persona', t: 'Persona', v: e => e.persona, h: e => '<b>' + esc(e.persona) + '</b>' },
        { k: 'epp', t: 'EPP', v: e => e.epp, h: e => esc(e.epp) + '<br><small class="muted">' + esc(e.desc || 'sin artículo de stock') + '</small>' },
        { k: 'talle', t: 'Talle', v: e => e.talle, h: e => esc(e.talle || '–') + (e.cant > 1 ? ' ×' + e.cant : '') },
        { k: 'motivo', t: 'Motivo', v: e => e.motivo, h: e => esc(e.motivo) },
        { k: 'prox', t: 'Recambio', v: e => e.prox ? e.prox.getTime() : null, h: e => { const v = Datos.estadoVida(e); return e.prox ? '<span class="num nw ' + (v.estado === 'vencido' ? 'txt-mal' : v.estado === 'proximo' ? 'txt-warn' : '') + '">' + fmtFC(e.prox) + '</span>' : '–'; } },
        { k: 'entrego', t: 'Entregó', v: e => e.entrego, h: e => esc(e.entrego) + (e.idCtrl ? '<br><small class="muted">en control</small>' : '') }
      ]
    }).render();
    const b = $('#stEnt2'); if (b) b.onclick = () => Entrega.abrir(null);
  },
  movimientos() {
    const M = App.M;
    const art = id => M.articulos.find(a => a.id === id);
    $('#stCuerpo').innerHTML = this.barra([puede('stock.gestionar') ? '<button class="btn pri sm" id="stIng2">' + ICON.mas + 'Registrar ingreso</button>' : '']) + tarjeta(1, '', 'Movimientos de stock', 'Ingresos, entregas y ajustes · últimos 800', '<div id="tMov"></div>');
    Tabla.crear({
      cont: '#tMov', unidad: 'movimientos', placeholder: 'Buscar artículo, proveedor, remito, persona…', orden: 'fecha', dir: -1,
      filas: () => M.movimientos.filter(m => { const a = art(m.art); return this.dep === '*' || !a || a.dep === this.dep; }),
      texto: m => { const a = art(m.art) || {}; return [m.tipo, m.art, a.epp, a.desc, a.talle, m.prov, m.remito, m.persona, m.usuario, m.obs].join(' '); },
      id: m => m.art,
      clic: id => { if (puede('stock.gestionar')) this.articulo(id); },
      cols: [
        { k: 'fecha', t: 'Fecha', v: m => m.fecha.getTime(), h: m => '<span class="num nw">' + fmtFC(m.fecha) + '</span>' },
        { k: 'tipo', t: 'Tipo', v: m => m.tipo, h: m => '<span class="ep ' + (m.tipo === 'Ingreso' ? 'ep-si' : m.tipo === 'Entrega' ? '' : 'ep-warn') + '">' + esc(m.tipo) + '</span>' },
        { k: 'art', t: 'Artículo', v: m => m.art, h: m => { const a = art(m.art); return a ? '<b>' + esc(a.epp) + '</b><br><small class="muted">' + esc(a.dep + ' · ' + a.desc + (a.talle ? ' · T' + a.talle : '')) + (m.pend ? ' · guardando…' : '') + '</small>' : esc(m.art); } },
        { k: 'cant', t: 'Cantidad', r: 1, v: m => m.cant, h: m => '<b class="num ' + (m.cant < 0 ? 'txt-mal' : 'txt-ok') + '">' + (m.cant > 0 ? '+' : '') + m.cant + '</b>' },
        { k: 'ref', t: 'Referencia', v: m => m.prov + m.persona, h: m => esc([m.prov, m.remito, m.persona].filter(Boolean).join(' · ') || '–') + (m.obs ? '<br><small class="muted">' + esc(m.obs) + '</small>' : '') },
        { k: 'usuario', t: 'Usuario', v: m => m.usuario, h: m => esc(m.usuario) }
      ]
    }).render();
    const b = $('#stIng2'); if (b) b.onclick = () => this.ingreso();
  },
  config() {
    const M = App.M;
    const gest = puede('stock.gestionar');
    const fila = (e, c, nueva) => '<tr data-e="' + esc(e) + '"' + (nueva ? ' data-nueva="1"' : '') + '><td>' + (nueva ? '<input data-k="nombre" placeholder="NOMBRE DE LA CATEGORÍA" maxlength="40">' : '<b>' + esc(e) + '</b>') + '<br><small class="muted">' + (nueva || !M.eppsGrupo.includes(e) ? 'solo stock y asignación' : 'en la matriz de Grupos') + '</small></td><td><input type="number" min="0" max="3650" data-k="vida" value="' + (c.vida == null ? '' : c.vida) + '"' + (gest ? '' : ' disabled') + '></td><td><label class="sw"><input type="checkbox" data-k="talle"' + (c.talle ? ' checked' : '') + (gest ? '' : ' disabled') + '><i></i></label></td><td><input data-k="talles" value="' + esc((c.talles || []).join(',')) + '"' + (gest ? '' : ' disabled') + '></td><td><input type="number" min="0" data-k="min" value="' + (c.min || 0) + '"' + (gest ? '' : ' disabled') + '></td><td><input data-k="obs" value="' + esc(c.obs || '') + '"' + (gest ? '' : ' disabled') + '></td></tr>';
    $('#stCuerpo').innerHTML = tarjeta(1, '', 'Categorías, vida útil y talles', 'La vida útil se propone al entregar (se puede cambiar en cada entrega) y define el próximo recambio. Las categorías que no están en la hoja Grupos sirven para stock, entregas y asignación en un control.', '<div class="tb-cuerpo"><table class="tabla cfg-t"><thead><tr><th>Categoría</th><th>Vida útil (días)</th><th>Usa talle</th><th>Talles (separados por coma)</th><th>Mínimo por talle</th><th>Observaciones</th></tr></thead><tbody>' +
      M.epps.map(e => fila(e, M.cfgEpp[e] || {})).join('') + '</tbody></table></div>' + (gest ? '<div class="acciones"><button class="btn sm" id="cfgNueva">' + ICON.mas + 'Nueva categoría</button><button class="btn pri" id="cfgOk">' + ICON.ok + 'Guardar</button></div>' : '') + '<p class="nota">Valores iniciales de referencia: ajustalos al criterio de HyS y a lo que indica cada fabricante.</p>');
    const n = $('#cfgNueva');
    if (n) n.onclick = () => { $('.cfg-t tbody').insertAdjacentHTML('beforeend', fila('', { vida: 180 }, true)); $('.cfg-t tbody tr:last-child [data-k=nombre]').focus(); };
    const b = $('#cfgOk');
    if (b) b.onclick = () => {
      const items = [];
      for (const tr of $$('.cfg-t tbody tr')) {
        const nueva = !!tr.dataset.nueva;
        const epp = nueva ? $('[data-k=nombre]', tr).value.trim().toUpperCase() : tr.dataset.e;
        if (nueva && !epp) continue;
        if (nueva && M.epps.includes(epp)) { toast('La categoría ' + epp + ' ya existe', 'warn'); return; }
        const vida = Number($('[data-k=vida]', tr).value);
        if (!Number.isInteger(vida) || vida < 0) { toast('Vida útil inválida en ' + (epp || 'la nueva categoría'), 'warn'); return; }
        items.push({ epp, nueva, vida, talle: $('[data-k=talle]', tr).checked, talles: $('[data-k=talles]', tr).value, min: Number($('[data-k=min]', tr).value) || 0, obs: $('[data-k=obs]', tr).value });
      }
      guardarEnCola('configEppGuardar', { items }, 'Categorías, vida útil y talles');
      toast('Configuración guardada', 'ok', 1800);
    };
  },
  enviar(accion, datos, resumen, ok, cerrar) {
    if (cerrar !== false) Modal.cerrar();
    guardarEnCola(accion, datos, resumen);
    if (ok) toast(ok, 'ok', 1800);
  },
  articulo(id) {
    const M = App.M;
    if (!puede('stock.gestionar')) return;
    const a = id ? M.articulos.find(x => x.id === id) : null;
    if (id && !a) return;
    const sel = new Set();
    const panel = Modal.abrir('<h2>' + (a ? 'Artículo ' + esc(a.id) : 'Nuevo artículo') + '</h2><form class="form" id="fArt" novalidate>' +
      '<label class="campo-f"><span>EPP</span><select id="aEpp"' + (a ? ' disabled' : '') + '>' + M.epps.map(e => '<option' + (a && a.epp === e ? ' selected' : '') + '>' + esc(e) + '</option>').join('') + '</select></label>' +
      '<label class="campo-f"><span>Marca</span><input id="aMarca" maxlength="60" value="' + esc(a ? a.marca : '') + '"></label>' +
      '<label class="campo-f"><span>Modelo</span><input id="aModelo" maxlength="80" value="' + esc(a ? a.modelo : '') + '"></label>' +
      '<label class="campo-f"><span>Stock mínimo' + (a ? '' : ' por talle') + '</span><input type="number" min="0" id="aMin" value="' + (a ? a.min : 0) + '"></label>' +
      '<label class="campo-f"><span>Depósito</span><select id="aDep">' + M.depositos.map(d => '<option' + ((a ? a.dep : EntregaForm.depPref()) === d ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></label>' +
      (a ? '<label class="campo-f"><span>Talle</span><input id="aTalle" maxlength="20" value="' + esc(a.talle) + '"></label><label class="campo-f"><span>Estado</span><select id="aAct"><option value="1">Activo</option><option value="0"' + (a.activo ? '' : ' selected') + '>Inactivo</option></select></label>' : '<div class="campo-f ancho" id="aTallesW"><span>Talles (uno o más) y cantidad inicial opcional</span><div id="aTalles"></div></div>') +
      '<label class="campo-f ancho"><span>Características</span><input id="aCar" maxlength="300" placeholder="Ej.: puntera de acero, dieléctrico, clase E, norma IRAM…" value="' + esc(a ? a.carac : '') + '"></label>' +
      '<label class="campo-f ancho"><span>Observaciones</span><input id="aObs" maxlength="300" value="' + esc(a ? a.obs : '') + '"></label>' +
      (a ? '<div class="campo-f ancho ajuste"><span>Ajuste de stock (actual: <b>' + a.stock + '</b>)</span><div class="aj-fila"><input type="number" id="ajCant" placeholder="+/− cantidad"><input id="ajObs" maxlength="300" placeholder="Motivo (conteo físico, baja por rotura…)"><button type="button" class="btn sm" id="ajOk">Ajustar</button></div></div>' : '') +
      '<div class="acciones ancho"><button class="btn pri" id="aOk">' + ICON.ok + 'Guardar</button></div></form>', 'ancho');
    const pintarTalles = () => {
      const w = $('#aTalles', panel);
      if (!w) return;
      const e = $('#aEpp', panel).value;
      const cfg = M.cfgEpp[e] || {};
      if (!cfg.talle) { $('#aTallesW', panel).innerHTML = '<span>Cantidad inicial (opcional)</span><input type="number" min="0" id="aIni0" placeholder="0">'; return; }
      const cant = {};
      $$('[data-ini]', w).forEach(i => { cant[i.dataset.ini] = i.value; });
      w.innerHTML = '<div class="talles-g">' + (cfg.talles || []).map(t => '<div class="talle-c' + (sel.has(t) ? ' on' : '') + '"><button type="button" class="talle-b" data-t="' + esc(t) + '" aria-pressed="' + sel.has(t) + '">' + esc(t) + '</button>' + (sel.has(t) ? '<input type="number" min="0" placeholder="cant. inicial" data-ini="' + esc(t) + '" value="' + esc(cant[t] || '') + '">' : '<small>tocá para agregar</small>') + '</div>').join('') + '</div>';
      $$('.talle-b', w).forEach(c => c.onclick = () => { const t = c.dataset.t; if (sel.has(t)) sel.delete(t); else sel.add(t); pintarTalles(); });
    };
    if (!a) { $('#aEpp', panel).onchange = () => { sel.clear(); const w = $('#aTallesW', panel); w.innerHTML = '<span>Talles (uno o más) y cantidad inicial opcional</span><div id="aTalles"></div>'; pintarTalles(); }; pintarTalles(); }
    const aj = $('#ajOk', panel);
    if (aj) aj.onclick = () => {
      const c = Number($('#ajCant', panel).value);
      if (!Number.isInteger(c) || !c) { toast('Cantidad de ajuste inválida', 'warn'); return; }
      if (!$('#ajObs', panel).value.trim()) { toast('Indicá el motivo del ajuste', 'warn'); return; }
      if (a.stock + c < 0) { toast('El ajuste deja el stock negativo (actual ' + a.stock + ')', 'warn'); return; }
      this.enviar('stockAjuste', { articulo: a.id, cantidad: c, obs: $('#ajObs', panel).value.trim() }, 'Ajuste · ' + a.epp + ' ' + a.desc + (a.talle ? ' T' + a.talle : '') + ' ' + (c > 0 ? '+' : '') + c, 'Stock ajustado');
    };
    $('#fArt', panel).onsubmit = e => {
      e.preventDefault();
      const base = { epp: $('#aEpp', panel).value, marca: $('#aMarca', panel).value.trim(), modelo: $('#aModelo', panel).value.trim(), min: Number($('#aMin', panel).value) || 0, carac: $('#aCar', panel).value.trim(), obs: $('#aObs', panel).value.trim(), dep: $('#aDep', panel).value };
      if (!base.marca && !base.modelo) { toast('Completá la marca o el modelo', 'warn'); return; }
      if (a) { this.enviar('articuloGuardar', Object.assign(base, { id: a.id, talle: $('#aTalle', panel).value.trim(), activo: $('#aAct', panel).value === '1' }), 'Artículo ' + a.id, 'Artículo actualizado'); return; }
      const cfg = M.cfgEpp[base.epp] || {};
      const talles = cfg.talle ? Array.from(sel) : [];
      if (cfg.talle && !talles.length) { toast('Elegí al menos un talle', 'warn'); return; }
      const dup = M.articulos.find(x => x.epp === base.epp && x.dep === base.dep && norm(x.marca) === norm(base.marca) && norm(x.modelo) === norm(base.modelo) && (talles.length ? talles : ['']).some(t => norm(x.talle) === norm(t)));
      if (dup) { toast('Ya existe ' + dup.epp + ' ' + dup.desc + (dup.talle ? ' T' + dup.talle : '') + ' en ' + dup.dep, 'warn', 5000); return; }
      const ids = (talles.length ? talles : ['']).map(() => Optimista.idArticulo());
      const ini = cfg.talle ? talles.map((t, i) => ({ articulo: ids[i], cantidad: Number(($('[data-ini="' + CSS.escape(t) + '"]', panel) || {}).value) || 0 })) : [{ articulo: ids[0], cantidad: Number(($('#aIni0', panel) || {}).value) || 0 }];
      const lineas = ini.filter(l => l.cantidad > 0);
      const desc = base.epp + ' ' + [base.marca, base.modelo].filter(Boolean).join(' ');
      Modal.cerrar();
      guardarEnCola('articuloGuardar', Object.assign(base, { talles, ids }), 'Nuevo artículo · ' + desc);
      if (lineas.length) guardarEnCola('stockIngreso', { fecha: isoDia(hoy0()), proveedor: '', remito: '', obs: 'Stock inicial', lineas }, 'Stock inicial · ' + desc);
      toast(ids.length + ' artículo(s) creado(s)' + (lineas.length ? ' con stock inicial' : ''), 'ok', 2200);
    };
  },
  ingreso() {
    const M = App.M;
    const grupos = new Map();
    M.articulos.filter(a => a.activo && (this.dep === '*' || a.dep === this.dep)).forEach(a => { const k = a.epp + '|' + a.desc + '|' + a.dep; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(a); });
    if (!grupos.size) { toast('Primero creá los artículos (EPP, marca, modelo y talles)', 'warn', 4500); this.articulo(null); return; }
    const claves = Array.from(grupos.keys()).sort();
    if (!claves.length) { toast('No hay artículos en ' + this.dep + '. Creá uno o elegí otro depósito.', 'warn', 4500); return; }
    const panel = Modal.abrir('<h2>Registrar ingreso</h2><form class="form" id="fIng" novalidate>' +
      '<label class="campo-f ancho"><span>Artículo</span><select id="iArt">' + claves.map(k => '<option value="' + esc(k) + '">' + esc(k.split('|').reverse().join(' · ').replace(/^([^·]+) · (.+) · (.+)$/, '$1 · $3 · $2')) + '</option>').join('') + '</select></label>' +
      '<div class="campo-f ancho"><span>Cantidad por talle</span><div id="iCant"></div></div>' +
      '<label class="campo-f"><span>Fecha</span><input type="date" id="iFec" value="' + isoDia(hoy0()) + '" max="' + isoDia(hoy0()) + '"></label>' +
      '<label class="campo-f"><span>Proveedor</span><input id="iProv" maxlength="80"></label>' +
      '<label class="campo-f"><span>Remito / factura</span><input id="iRem" maxlength="60"></label>' +
      '<label class="campo-f"><span>Observaciones</span><input id="iObs" maxlength="300"></label>' +
      '<div class="acciones ancho"><button type="button" class="btn" id="iOtro">Guardar y cargar otro</button><button class="btn pri" id="iOk">' + ICON.ok + 'Guardar</button></div></form>', 'ancho');
    const pintar = () => {
      const l = grupos.get($('#iArt', panel).value).slice().sort((a, b) => String(a.talle).localeCompare(String(b.talle), 'es', { numeric: true }));
      $('#iCant', panel).innerHTML = '<div class="talles-g">' + l.map(a => '<label class="talle-c on"><b>' + esc(a.talle || 'Único') + '</b><small>stock ' + a.stock + '</small><input type="number" min="0" data-art="' + esc(a.id) + '" placeholder="0"></label>').join('') + '</div>';
    };
    $('#iArt', panel).onchange = pintar;
    pintar();
    const guardar = (b, otro) => {
      const lineas = $$('[data-art]', panel).map(i => ({ articulo: i.dataset.art, cantidad: Number(i.value) || 0 })).filter(l => l.cantidad > 0);
      if (!lineas.length) { toast('Cargá al menos una cantidad', 'warn'); return; }
      const k = $('#iArt', panel).value;
      this.enviar('stockIngreso', { fecha: $('#iFec', panel).value, proveedor: $('#iProv', panel).value.trim(), remito: $('#iRem', panel).value.trim(), obs: $('#iObs', panel).value.trim(), lineas }, 'Ingreso · ' + k.split('|').slice(0, 2).join(' ') + ' · ' + lineas.reduce((s2, l) => s2 + l.cantidad, 0) + ' u.', 'Ingreso registrado', !otro);
      if (otro) { $$('[data-art]', panel).forEach(i => { i.value = ''; }); pintar(); }
    };
    $('#fIng', panel).onsubmit = e => { e.preventDefault(); guardar($('#iOk', panel), false); };
    $('#iOtro', panel).onclick = () => guardar($('#iOtro', panel), true);
  }
};
