'use strict';

const App = { M: null, vista: 'resumen' };

const chip = (txt, col, cls) => '<span class="chip ' + (cls || '') + '"><i style="background:' + col + '"></i>' + esc(txt) + '</span>';
const tarjeta = (i, cls, titulo, sub, cuerpo, extra) =>
  '<section class="card ' + (cls || '') + '" style="--i:' + i + '"><header class="card-h"><div><h3>' + titulo + '</h3>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (extra || '') + '</header>' + cuerpo + '</section>';
const lienzo = (id, alto) => '<div class="lienzo" style="height:' + alto + 'px"><canvas id="' + id + '"></canvas></div>';
const vacio = txt => '<div class="vacio">' + esc(txt || 'Sin datos para estos filtros') + '</div>';
const pctTxt = v => v == null ? '–' : fmtPct(v);
const clsPct = v => v == null ? '' : v >= Graficos.META() ? 'bien' : v >= Graficos.META() - 0.15 ? 'warn' : 'mal';
const barraPct = v => '<span class="pbar ' + clsPct(v) + '"><i><s style="width:' + (v == null ? 0 : Math.round(v * 100)) + '%"></s></i><b class="num">' + pctTxt(v) + '</b></span>';
const estChip = it => '<span class="ep ep-' + it.est.toLowerCase() + (it.oblig ? '' : ' ep-opc') + (it.asig ? ' ep-asig' : '') + '" title="' + esc(it.epp + ': ' + (it.est === 'SI' ? 'usa' : it.est === 'NO' ? 'no usa' + (it.motivo ? ' · ' + it.motivo : '') : 'no aplica hoy') + (it.asig ? ' · asignado: ' + it.obs : it.oblig ? '' : ' · no obligatorio') + (it.entrega ? ' · entregado ' + fmtFC(it.entrega) : '')) + '">' + (it.est === 'SI' ? ICON.ok : it.est === 'NO' ? ICON.cerrar : '–') + esc(Datos.corto(it.epp)) + '</span>';
const asisChip = a => chip(a, a === 'Controlado' ? 'var(--ok)' : a === 'Otro turno' ? 'var(--faint)' : 'var(--warn)');

Datos.corto = e => String(e || '').replace(/ DE SEG\.?$/i, '').replace('PROTECTOR ', 'PROT. ').replace('PROTECCION ', 'PROT. ').replace('GUANTES ', 'GUANTES ').replace('ROPA DE TRABAJO', 'ROPA').replace('DELANTAL DE DESCARNE', 'DELANTAL').replace('MASCARA PARA SOLDAR', 'MÁSCARA SOLD.').replace('MANGAS DE CUERO', 'MANGAS');

function rangoActual() { return Filtros.rango(); }

const BarraFiltros = {
  abierto: false,
  render() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const base = Datos.filtrar(M, F, r, true);
    const cuenta = g => base.filter(c => g === '*' || c.g1 === g).length;
    const T = Graficos.T();
    const grupos = [['*', 'Todos']].concat(M.nombresGrupo.map(g => [g, g]));
    const segG = grupos.map(([k, t], i) => '<button data-grupo="' + esc(k) + '" class="' + (F.grupo === k ? 'on' : '') + '">' + (k !== '*' ? '<i style="background:' + T.serie[(i - 1) % T.serie.length] + '"></i>' : '') + esc(t) + '<small>' + cuenta(k) + '</small></button>').join('');
    const segT = Filtros.PRESETS.map(p => '<button data-preset="' + p.k + '" class="' + (F.preset === p.k ? 'on' : '') + '">' + p.t + '</button>').join('');
    const pills = Filtros.DIMS.flatMap(d => F[d.k].map(v => '<button class="pill-f" data-dim="' + d.k + '" data-val="' + esc(v) + '" title="Quitar filtro"><span>' + esc(d.t) + ':</span> ' + esc(v) + ICON.cerrar + '</button>')).join('');
    const nDims = Filtros.DIMS.reduce((n, d) => n + F[d.k].length, 0);
    const panel = Filtros.DIMS.filter(d => d.k !== 'controlador' || puede('ver.personas')).map(d => {
      const lista = M.listas[d.k] || [];
      if (!lista.length) return '';
      return '<div class="fp-g"><h4>' + esc(d.t) + '</h4><div class="fp-ops">' + lista.map(v => '<button data-dim="' + d.k + '" data-val="' + esc(v) + '" class="' + (F[d.k].includes(v) ? 'on' : '') + '">' + esc(v) + '</button>').join('') + '</div></div>';
    }).join('');
    $('#filtros').innerHTML =
      '<div class="fb"><div class="seg" id="segGrupo" role="tablist" aria-label="Grupo de EPP"><span class="seg-pill"></span>' + segG + '</div>' +
      '<button class="btn sm ' + (nDims ? 'activo' : '') + '" id="btnMas" aria-expanded="' + this.abierto + '">' + ICON.filtro + 'Más filtros' + (nDims ? '<b>' + nDims + '</b>' : '') + '</button></div>' +
      '<div class="fb fb-2"><div class="seg seg-t" id="segTiempo" aria-label="Período"><span class="seg-pill"></span>' + segT + '</div>' +
      '<div class="rango ' + (F.preset === 'rango' ? 'on' : '') + '"><input type="date" id="fDesde" value="' + esc(F.desde) + '" aria-label="Desde"><span>–</span><input type="date" id="fHasta" value="' + esc(F.hasta) + '" aria-label="Hasta"></div>' +
      '<span class="periodo">' + esc(Filtros.etiquetaPeriodo()) + '</span></div>' +
      (pills ? '<div class="fb-pills">' + pills + '<button class="btn ghost sm" id="btnLimpiar">Limpiar</button></div>' : '') +
      '<div class="fpanel ' + (this.abierto ? 'on' : '') + '" id="fpanel">' + panel + '</div>';
    this.pildoras();
    this.enlazar();
  },
  pildoras() {
    $$('.seg').forEach(seg => {
      const on = $('button.on', seg);
      const p = $('.seg-pill', seg);
      if (!p) return;
      if (!on) { p.style.opacity = 0; return; }
      p.style.opacity = 1;
      p.style.left = on.offsetLeft + 'px';
      p.style.width = on.offsetWidth + 'px';
    });
  },
  enlazar() {
    const F = Filtros.estado;
    $$('#segGrupo button').forEach(b => b.onclick = () => { F.grupo = b.dataset.grupo; Filtros.cambio(); });
    $$('#segTiempo button').forEach(b => b.onclick = () => {
      F.preset = b.dataset.preset;
      if (F.preset === 'rango' && !F.desde) { const h = hoy0(); F.desde = isoDia(new Date(h.getTime() - 29 * DIA)); F.hasta = isoDia(h); }
      Filtros.cambio();
    });
    const cambiaRango = () => { F.desde = $('#fDesde').value; F.hasta = $('#fHasta').value; Filtros.cambio(); };
    $('#fDesde').onchange = cambiaRango;
    $('#fHasta').onchange = cambiaRango;
    $('#btnMas').onclick = () => { this.abierto = !this.abierto; $('#fpanel').classList.toggle('on', this.abierto); $('#btnMas').setAttribute('aria-expanded', this.abierto); };
    $$('#fpanel button, .pill-f').forEach(b => b.onclick = () => Filtros.alternar(b.dataset.dim, b.dataset.val));
    const l = $('#btnLimpiar');
    if (l) l.onclick = () => Filtros.limpiar();
  }
};

function deltaChip(actual, previo, sentido, formato) {
  if (previo == null || actual == null || !isFinite(actual) || !isFinite(previo)) return '';
  const d = actual - previo;
  if (Math.abs(d) < 1e-9) return '<span class="delta neutro">= período anterior</span>';
  const bueno = sentido === 0 ? null : (d > 0) === (sentido > 0);
  return '<span class="delta ' + (bueno == null ? 'neutro' : bueno ? 'bien' : 'mal') + '">' + (d > 0 ? '▲ ' : '▼ ') + formato(Math.abs(d)) + '<small> vs anterior</small></span>';
}

function donaHTML(id) {
  return '<div class="dona-wrap"><div class="lienzo dona-l"><canvas id="' + id + '"></canvas></div><div class="dona-ley" id="' + id + 'Ley"></div></div>';
}

function pintarDona(id, etiquetas, valores, colores, sub) {
  const total = valores.reduce((s, x) => s + x, 0);
  Graficos.render(id, $('#' + id), 'dona', { etiquetas, valores, colores, sub });
  $('#' + id + 'Ley').innerHTML = etiquetas.map((e, i) => '<div class="dl-f"><i style="background:' + colores[i] + '"></i><span>' + esc(e) + '</span><b class="num">' + fmt0(valores[i]) + '</b><small class="num">' + fmtPct(total ? valores[i] / total : 0) + '</small></div>').join('');
}

const VResumen = {
  montar() {
    const nombres = puede('ver.personas');
    $('#app').innerHTML =
      '<div class="kpis" id="kpis"></div>' +
      '<p class="nota kpi-nota">Indicadores <b>por control</b>: cada inspección (fecha + turno) evalúa a las personas elegidas o sorteadas. Solo cuentan los EPP <b>obligatorios</b> (exigidos por el grupo o asignados por cubrir puesto). «No aplica hoy» no suma ni resta y los no obligatorios se registran aparte.</p>' +
      tarjeta(2, '', 'Evolución del cumplimiento', '<span id="tendSub"></span>', lienzo('cTend', 250)) +
      '<div class="grid g2">' +
        tarjeta(3, '', 'Cumplimiento por grupo', 'Grupo principal de cada persona · tocá una barra para filtrar', lienzo('cGrupo', 230)) +
        tarjeta(4, '', 'Cumplimiento por EPP', 'Del peor al mejor · tocá una barra para filtrar', lienzo('cEpp', 330)) +
      '</div>' +
      '<div class="grid g2">' +
        tarjeta(5, '', 'Cumplimiento por sector', 'Sector registrado en cada control', lienzo('cSector', 230)) +
        tarjeta(6, '', 'Motivos de incumplimiento', 'Cada EPP obligatorio no usado, por motivo', donaHTML('cMot')) +
      '</div>' +
      tarjeta(7, '', 'Matriz grupo × EPP', 'Cumplimiento de cada EPP obligatorio en cada grupo · celdas vacías: no se exige o no hubo controles', '<div id="matriz" class="heat-wrap"></div>') +
      (nombres ? '<div class="grid g2">' +
        tarjeta(8, '', 'Inspecciones', 'Últimas inspecciones del período · tocá para ver sus controles', '<div class="lista" id="insp"></div>') +
        tarjeta(9, '', 'Reincidencias', '<span id="reincSub"></span>', '<div class="lista" id="reinc"></div>') +
      '</div>' + tarjeta(10, '', 'Reposición de EPP', 'Vida útil vencida o por vencer, pendientes de entrega y stock bajo el mínimo', '<div id="repo"></div>') : '<p class="nota">Ingresá con tu usuario para ver personas, inspecciones, reincidencias y reposición.</p>');
  },
  actualizar() {
    const M = App.M;
    const F = Filtros.estado;
    const r = rangoActual();
    const ant = Filtros.anterior();
    const k = Datos.kpis(M, F, r);
    const kp = ant ? Datos.kpis(M, F, ant) : null;
    const T = Graficos.T();
    const falt = Datos.faltantes(M);
    const venc = Datos.vencimientos(M);
    const nVen = venc.filter(v => v.estado === 'vencido').length;
    const bajo = Datos.stockBajo(M);
    const reinc = Datos.reincidencias(M, F);
    const pts = x => fmt0(x * 100) + ' pts';
    const tiles = [
      { t: 'Cumplimiento EPP', v: k.cumplimiento, f: fmtPct, s: fmt0(k.si) + ' de ' + fmt0(k.items) + ' EPP obligatorios en uso', d: deltaChip(k.cumplimiento, kp && kp.cumplimiento, 1, pts), c: 'acento kpi-cum', ayuda: 'EPP obligatorios usados ÷ EPP obligatorios controlados, sumando todos los controles del período. No cuentan «No aplica hoy», los no obligatorios ni las personas en otro turno o ausentes.' },
      { t: 'Controles sin faltas', v: k.pctCompletos, f: fmtPct, s: fmt0(k.completos) + ' de ' + fmt0(k.evaluados) + ' controles', d: deltaChip(k.pctCompletos, kp && kp.pctCompletos, 1, pts), ayuda: 'Controles en los que la persona tenía todos sus EPP obligatorios.' },
      { t: 'Inspecciones', v: k.inspecciones, f: fmt0, s: fmt0(k.evaluados) + ' controles · ' + fmt1(k.porSemana) + ' por semana', d: deltaChip(k.inspecciones, kp && kp.inspecciones, 0, fmt0), ayuda: 'Cada combinación de fecha y turno con al menos un control es una inspección.' },
      { t: 'Cobertura de plantilla', v: k.cobertura, f: fmtPct, s: fmt0(k.controlados) + ' de ' + fmt0(k.base) + ' activos controlados', d: '<span class="delta neutro">al menos una vez en el período</span>', ayuda: 'Personas activas (según filtros) controladas al menos una vez en el período. Muestra si el muestreo aleatorio llega a todos.' },
      { t: 'EPP a reponer', v: nVen + falt.length, f: fmt0, s: nVen + ' vencidos · ' + falt.length + ' pendientes', d: '<span class="delta neutro">' + (venc.length - nVen) + ' por vencer en ' + Datos.DIAS_AVISO + ' días</span>', ayuda: 'Vencidos: superaron la vida útil desde su última entrega. Pendientes: marcados «No usa» por rotura, sin stock, talle o no entregado, sin entrega posterior.' },
      { t: 'Stock bajo mínimo', v: bajo.length, f: fmt0, s: 'artículos con stock ≤ mínimo', d: '<span class="delta neutro">' + fmt0(M.articulos.reduce((s2, a) => s2 + (a.activo ? a.stock : 0), 0)) + ' unidades en stock</span>' }
    ];
    const cont = $('#kpis');
    if (!cont.children.length) cont.innerHTML = tiles.map((x, i) => '<div class="kpi ' + (x.c || '') + '" style="--i:' + i + '"' + (x.ayuda ? ' title="' + esc(x.ayuda) + '"' : '') + '><span class="kpi-t">' + x.t + (x.ayuda ? ' <i class="ayuda">?</i>' : '') + '</span><b class="kpi-v num">–</b><span class="kpi-s"></span><span class="kpi-d"></span></div>').join('');
    tiles.forEach((x, i) => {
      const el = cont.children[i];
      const v = $('.kpi-v', el);
      if (x.v == null) { v.textContent = '–'; v.dataset.v = 0; } else contar(v, x.v, x.f);
      $('.kpi-s', el).innerHTML = x.s;
      $('.kpi-d', el).innerHTML = x.d;
    });
    const tc = $('.kpi-cum', cont);
    if (!$('.kpi-anillo', tc)) tc.insertAdjacentHTML('beforeend', '<div class="kpi-anillo"></div>');
    $('.kpi-anillo', tc).innerHTML = Graficos.anillo(k.cumplimiento, T, { color: Graficos.colorPct(k.cumplimiento, T), aria: 'Cumplimiento ' + pctTxt(k.cumplimiento) });
    Graficos.animarAnillos(tc);

    const td = Datos.tendencia(M, F, r);
    $('#tendSub').textContent = 'Cumplimiento (línea) y personas controladas (barras) por ' + td.escala + (td.escala === 'inspección' ? ' (fecha + turno)' : '') + ' · línea punteada: meta ' + Math.round(Graficos.META() * 100) + ' %';
    if (td.claves.length) Graficos.render('tend', $('#cTend'), 'tendencia', td); else $('#cTend').parentNode.innerHTML = vacio();

    const barras = (id, dim, alClic) => {
      const d = Datos.porDim(M, F, r, dim);
      const cv = $('#' + id);
      if (!d.length) { cv.parentNode.innerHTML = vacio(); return; }
      cv.parentNode.style.height = Math.max(150, d.length * 30 + 40) + 'px';
      Graficos.render(id, cv, 'barrasPct', { etiquetas: d.map(x => dim === 'epp' ? Datos.corto(x.k) : x.k), claves: d.map(x => x.k), valores: d.map(x => x.pct), n: d.map(x => x.n), extra: d.map(x => x.personas + ' persona(s) · ' + x.no + ' no usados'), alClic: alClic ? e => alClic(d.find(x => (dim === 'epp' ? Datos.corto(x.k) : x.k) === e).k) : null });
    };
    barras('cGrupo', 'g1', g => { F.grupo = F.grupo === g ? '*' : g; Filtros.cambio(); });
    barras('cEpp', 'epp', e => Filtros.alternar('epp', e));
    barras('cSector', 'sector', s2 => Filtros.alternar('sector', s2));

    const mot = Datos.motivos(M, F, r);
    const colM = { 'No lo usa': T.bad, 'Roto / dañado': T.serie[1], 'Sin stock': T.serie[3], 'No entregado': T.serie[4], 'Talle inadecuado': T.serie[5], 'Otro': T.serie[0] };
    if (mot.length) pintarDona('cMot', mot.map(x => x[0]), mot.map(x => x[1]), mot.map(x => colM[x[0]] || T.gris), 'no usados');
    else $('#cMot').closest('.dona-wrap').innerHTML = vacio('Sin incumplimientos en el período');

    this.matriz();
    if (!puede('ver.personas')) return;
    const ins = Datos.inspecciones(M, F, r).slice(0, 12);
    $('#insp').innerHTML = ins.length ? ins.map((x, i) => '<button class="fila-b" data-insp="' + esc(x.k) + '" style="--i:' + i + '"><span class="dias num ' + clsPct(x.pct) + '">' + (x.pct == null ? '–' : Math.round(x.pct * 100)) + '</span><span class="fb-txt"><b>' + fmtFC(x.fecha) + ' · ' + esc(x.turno) + '</b><small>' + x.personas + ' controlado(s)' + (x.conFaltas ? ' · <b class="txt-mal">' + x.conFaltas + ' con faltas</b>' : '') + (x.noEv ? ' · ' + x.noEv + ' no evaluado(s)' : '') + ' · ' + esc(x.por) + '</small></span><span></span></button>').join('') : vacio('Sin inspecciones en el período');
    $$('#insp [data-insp]').forEach(b => b.onclick = () => { const iso = b.dataset.insp.split('|')[0]; VRegistros.tab = 'todos'; VRegistros.q = fmtFC(Datos.fecha(iso)) + ' ' + b.dataset.insp.split('|')[1]; location.hash = '#/registros'; });
    const cfg = (window.CONFIG && CONFIG.REINCIDENCIA) || { ultimos: 5, minimo: 3 };
    $('#reincSub').textContent = 'Faltas en al menos ' + cfg.minimo + ' de sus últimos ' + cfg.ultimos + ' controles (sin importar el período) · tocá para ver el historial';
    $('#reinc').innerHTML = reinc.length ? reinc.slice(0, 30).map((x, i) => '<button class="fila-b" data-dni="' + esc(x.dni) + '" style="--i:' + i + '"><span class="dias num mal">' + x.malos + '/' + x.de + '</span><span class="fb-txt"><b>' + esc(x.persona) + '</b><small>' + esc(x.sector + ' · ' + x.g1) + ' · último ' + fmtF(x.ultimo) + (x.racha > 1 ? ' · <b class="txt-mal">' + x.racha + ' seguidos</b>' : '') + '</small></span><span class="fb-chips">' + x.epps.slice(0, 3).map(e => '<span class="ep ep-no">' + esc(Datos.corto(e.epp)) + ' ×' + e.n + '</span>').join('') + '</span></button>').join('') : vacio('Sin reincidencias');
    $$('#reinc [data-dni]').forEach(b => b.onclick = () => Drawer.persona(b.dataset.dni));
    const col = (t, cuerpo) => '<div class="repo-c"><h4>' + t + '</h4>' + cuerpo + '</div>';
    $('#repo').innerHTML = '<div class="repo">' +
      col('Vida útil', venc.length ? '<div class="lista">' + venc.slice(0, 8).map(v => '<button class="fila-b" data-dni="' + esc(v.dni) + '"><span class="dias num ' + (v.estado === 'vencido' ? 'mal' : 'warn') + '">' + (v.dias < 0 ? '+' + (-v.dias) : v.dias) + 'd</span><span class="fb-txt"><b>' + esc(v.persona) + '</b><small>' + esc(v.epp) + ' · ' + (v.estado === 'vencido' ? 'venció ' : 'vence ') + fmtFC(v.prox) + '</small></span><span></span></button>').join('') + '</div>' : vacio('Nada vencido ni por vencer')) +
      col('Pendientes de entrega', falt.length ? '<div class="lista">' + falt.slice(0, 8).map(f => '<button class="fila-b" data-dni="' + esc(f.dni) + '"><span class="dias num warn">' + Math.round((hoy0() - f.desde) / DIA) + 'd</span><span class="fb-txt"><b>' + esc(f.persona) + '</b><small>' + esc(f.epp + ' · ' + f.motivo) + '</small></span><span></span></button>').join('') + '</div>' : vacio('Sin pendientes')) +
      col('Stock bajo mínimo', bajo.length ? '<div class="lista">' + bajo.slice(0, 8).map(a => '<a class="fila-b" href="#/stock"><span class="dias num ' + (a.stock <= 0 ? 'mal' : 'warn') + '">' + a.stock + '</span><span class="fb-txt"><b>' + esc(a.epp) + '</b><small>' + esc(a.desc + (a.talle ? ' · talle ' + a.talle : '') + ' · mín. ' + a.min) + '</small></span><span></span></a>').join('') + '</div>' : vacio(M.articulos.length ? 'Stock en orden' : 'Todavía no hay artículos de stock')) +
      '</div>' + (puede('faltantes.gestionar') || puede('stock.gestionar') ? '<a class="btn sm" href="#/stock">' + ICON.flecha + 'Ir a Stock y entregas</a>' : '');
    $$('#repo [data-dni]').forEach(b => b.onclick = () => Drawer.persona(b.dataset.dni));
  },
  matriz() {
    const M = App.M;
    const T = Graficos.T();
    const m = Datos.matriz(M, Filtros.estado, rangoActual());
    if (!m.filas.length) { $('#matriz').innerHTML = vacio(); return; }
    let i = 0;
    const html = '<div class="heat" style="--cols:' + m.cols.length + ';grid-template-columns:120px repeat(' + m.cols.length + ',minmax(58px,1fr));min-width:' + (130 + m.cols.length * 62) + 'px"><div class="hc hm"></div>' +
      m.cols.map(c => '<div class="hc hm"><span>' + esc(Datos.corto(c)) + '</span></div>').join('') +
      m.filas.map(g => '<div class="hc ho">' + esc(g) + '</div>' + m.cols.map(c => {
        const o = m.celda[g + '|' + c];
        if (!o) return '<div class="hc"></div>';
        const v = o.si / o.n;
        const col = Graficos.colorPct(v, T);
        return '<div class="hc hv" style="--i:' + (i++) + ';background:' + Graficos.alfa(col, 0.16 + 0.5 * (1 - v)) + '" title="' + esc(g + ' · ' + c + ': ' + fmtPct(v) + ' (' + o.si + '/' + o.n + ')') + '"><b class="num">' + Math.round(v * 100) + '</b></div>';
      }).join('')).join('') + '</div>' +
      '<div class="heat-ley"><span>Cumplimiento</span><i style="background:' + Graficos.alfa(T.bad, 0.5) + '">&lt;' + Math.round((Graficos.META() - 0.15) * 100) + '</i><i style="background:' + Graficos.alfa(T.warn, 0.35) + '">' + Math.round((Graficos.META() - 0.15) * 100) + '+</i><i style="background:' + Graficos.alfa(T.ok, 0.2) + '">' + Math.round(Graficos.META() * 100) + '+</i></div>';
    $('#matriz').innerHTML = html;
  }
};

const Tabla = {
  crear(o) {
    const st = { orden: o.orden || null, dir: o.dir || 1, pag: 0, q: '', tam: o.tam || 50 };
    const render = () => {
      if (o.q) { const q0 = o.q(); if (q0) st.q = q0; }
      const q = norm(st.q);
      let filas = o.filas().filter(f => !q || norm(o.texto(f)).includes(q));
      if (st.orden) {
        const col = o.cols.find(c => c.k === st.orden);
        filas = filas.slice().sort((a, b) => { const x = col.v(a); const y = col.v(b); return (x == null) - (y == null) || (x < y ? -1 : x > y ? 1 : 0) * st.dir; });
      }
      const n = filas.length;
      const pags = Math.max(1, Math.ceil(n / st.tam));
      st.pag = Math.min(st.pag, pags - 1);
      const vis = filas.slice(st.pag * st.tam, (st.pag + 1) * st.tam);
      $(o.cont).innerHTML = '<div class="tb-barra"><label class="buscar">' + ICON.buscar + '<input type="search" placeholder="' + esc(o.placeholder || 'Buscar…') + '" value="' + esc(st.q) + '"></label>' + (o.barra ? o.barra() : '') + '</div>' +
        (n ? '<div class="tb-cuerpo"><table class="tabla"><thead><tr>' + o.cols.map(c => '<th data-k="' + c.k + '" class="' + (st.orden === c.k ? 'ord' : '') + (c.r ? ' r' : '') + '">' + c.t + (st.orden === c.k ? (st.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '</tr></thead><tbody>' +
        vis.map((f, i) => '<tr data-id="' + esc(o.id(f)) + '" style="--i:' + Math.min(i, 30) + '">' + o.cols.map(c => '<td class="' + (c.cls || '') + (c.r ? ' r' : '') + '">' + c.h(f) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : vacio(o.vacio)) +
        '<div class="tb-pie"><span>' + fmt0(n) + ' ' + (o.unidad || 'registros') + '</span>' + (pags > 1 ? '<span class="pag"><button class="btn sm" data-p="-1"' + (st.pag ? '' : ' disabled') + '>‹</button>' + (st.pag + 1) + ' / ' + pags + '<button class="btn sm" data-p="1"' + (st.pag < pags - 1 ? '' : ' disabled') + '>›</button></span>' : '') + '</div>';
      const inp = $('.buscar input', $(o.cont));
      inp.oninput = () => { st.q = inp.value; st.pag = 0; const pos = inp.selectionStart; render(); const ni = $('.buscar input', $(o.cont)); ni.focus(); ni.setSelectionRange(pos, pos); };
      $$('th', $(o.cont)).forEach(th => th.onclick = () => { if (st.orden === th.dataset.k) st.dir *= -1; else { st.orden = th.dataset.k; st.dir = 1; } render(); });
      $$('[data-p]', $(o.cont)).forEach(b => b.onclick = () => { st.pag += Number(b.dataset.p); render(); });
      $$('tbody tr', $(o.cont)).forEach(tr => tr.onclick = e => { if (!e.target.closest('button')) o.clic(tr.dataset.id); });
      if (o.despues) o.despues($(o.cont));
    };
    return { render, st };
  }
};


const VPersonas = {
  montar() {
    $('#app').innerHTML = tarjeta(1, '', 'Personas', 'Cumplimiento de cada persona en el período y filtros elegidos · tocá una fila para ver su historial', '<div id="tPer"></div>', puede('informe.generar') ? '<button class="btn sm" id="perInf">' + ICON.informe + 'Informe de personas</button>' : '');
    this.t = Tabla.crear({
      cont: '#tPer', unidad: 'personas', placeholder: 'Buscar persona, sector, puesto…', orden: 'pct', dir: 1,
      filas: () => {
        const l = Datos.personasResumen(App.M, Filtros.estado, rangoActual());
        if (!this.inactivos) return l;
        const ya = new Set(l.map(x => x.dni));
        const F = Filtros.estado;
        return l.concat(App.M.personas.filter(p => !p.activo && !ya.has(p.dni) && (F.grupo === '*' || p.g1 === F.grupo || p.g2 === F.grupo) && (!F.sector.length || F.sector.includes(p.sector))).map(p => ({ dni: p.dni, persona: p.nombre, sector: p.sector, puesto: p.puesto, grupo: p.grupoTxt, activo: false, controles: 0, registros: 0, pct: null, no: 0, ultimo: null, ultimoPct: null, diasSin: null, reincidente: false, faltantes: 0, vencidos: 0, revisar: false })));
      },
      barra: () => '<label class="chk"><input type="checkbox" id="perInact"' + (this.inactivos ? ' checked' : '') + '>Incluir inactivos</label>' + (puede('personal.gestionar') ? '<button class="btn sm pri" id="perNuevo">' + ICON.mas + 'Nuevo operario</button>' : ''),
      despues: c => {
        const i = $('#perInact', c);
        if (i) i.onchange = () => { this.inactivos = i.checked; this.t.render(); };
        const n = $('#perNuevo', c);
        if (n) n.onclick = () => FichaPersona.abrir(null);
      },
      texto: f => [f.persona, f.sector, f.puesto, f.grupo, f.dni].join(' '),
      id: f => f.dni,
      clic: dni => Drawer.persona(dni),
      vacio: 'Sin personas para estos filtros',
      cols: [
        { k: 'persona', t: 'Persona', v: f => f.persona, h: f => '<b>' + esc(f.persona) + '</b>' + (f.activo ? '' : ' <span class="rol-chip">Inactivo</span>') + (App.M.porDni.get(f.dni) && App.M.porDni.get(f.dni).pend ? ' <small class="txt-warn">guardando…</small>' : '') + '<br><small class="muted">' + esc(f.puesto) + '</small>' },
        { k: 'sector', t: 'Sector', v: f => f.sector, h: f => esc(f.sector) },
        { k: 'grupo', t: 'Grupo', v: f => f.grupo, h: f => esc(f.grupo) },
        { k: 'controles', t: 'Controles', r: 1, v: f => f.controles, h: f => '<span class="num">' + f.controles + '</span>' },
        { k: 'pct', t: 'Cumplimiento', v: f => f.pct, h: f => barraPct(f.pct), cls: 'nw' },
        { k: 'no', t: 'No usados', r: 1, v: f => f.no, h: f => '<span class="num ' + (f.no ? 'txt-mal' : '') + '">' + f.no + '</span>' },
        { k: 'diasSin', t: 'Último control', v: f => f.diasSin, h: f => f.ultimo ? fmtF(f.ultimo) + ' ' + (f.ultimoPct != null ? '<small class="' + clsPct(f.ultimoPct) + '-t">' + pctTxt(f.ultimoPct) + '</small>' : '') + '<br><small class="' + (f.diasSin > 30 ? 'txt-warn' : 'muted') + '">hace ' + f.diasSin + ' d</small>' : '<small class="txt-warn">nunca</small>', cls: 'nw' },
        { k: 'alertas', t: 'Alertas', v: f => (f.reincidente ? 4 : 0) + (f.vencidos ? 2 : 0) + (f.faltantes ? 1 : 0), h: f => [f.reincidente ? '<span class="ep ep-no">Reincidente</span>' : '', f.vencidos ? '<span class="ep ep-no">' + f.vencidos + ' vencido(s)</span>' : '', f.faltantes ? '<span class="ep ep-warn">' + f.faltantes + ' a entregar</span>' : '', f.revisar ? '<span class="ep ep-warn">Revisar</span>' : ''].join(' ') }
      ]
    });
  },
  actualizar() {
    this.t.render();
    const bi = $('#perInf');
    if (bi) bi.onclick = () => Informes.abrir('personas');
  }
};

const FichaPersona = {
  abrir(dni) {
    const M = App.M;
    if (!puede('personal.gestionar')) return;
    const p = dni ? M.porDni.get(dni) : null;
    const puestos = Object.keys(M.puestos).sort((a, b) => a.localeCompare(b, 'es'));
    const sectores = Array.from(new Set(M.sectoresLista.concat(M.personas.map(x => x.sector)).filter(Boolean)));
    const panel = Modal.abrir('<h2>' + (p ? 'Editar datos' : 'Nuevo operario') + '</h2>' + (p ? '<p class="muted">El DNI identifica a la persona en todo el historial y no se puede cambiar.</p>' : '') + '<form class="form" id="fPer" novalidate>' +
      '<label class="campo-f"><span>DNI</span><input id="pDni" inputmode="numeric" maxlength="12" placeholder="Sin puntos" value="' + esc(p ? p.dni : '') + '"' + (p ? ' disabled' : '') + '></label>' +
      '<label class="campo-f"><span>Apellido y nombre</span><input id="pNom" maxlength="80" autocapitalize="characters" placeholder="PEREZ JUAN CARLOS" value="' + esc(p ? p.nombre : '') + '"></label>' +
      '<label class="campo-f"><span>Sector</span><select id="pSec"><option value="">Elegí…</option>' + sectores.map(x => '<option' + (p && p.sector === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label>' +
      '<label class="campo-f"><span>Puesto</span><select id="pPue"><option value="">Elegí…</option>' + puestos.map(x => '<option' + (p && p.puesto === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label>' +
      '<div class="campo-f"><span>Grupo principal</span><b id="pG1" class="pg1">–</b><small class="muted">Sale del puesto (hoja Puestos)</small></div>' +
      '<label class="campo-f"><span>Grupo secundario (opcional)</span><select id="pG2"></select></label>' +
      '<div class="campo-f ancho"><span>Estado</span><label class="p-act"><span class="sw"><input type="checkbox" id="pAct"' + (!p || p.activo ? ' checked' : '') + '><i></i></span><b id="pActTxt"></b><small class="muted">Los inactivos no aparecen para controlar ni sortear; su historial se conserva.</small></label></div>' +
      '<div class="campo-f ancho"><span>EPP obligatorios resultantes</span><div class="eps" id="pReq"></div><small class="muted">Con borde naranja: los que suma el grupo secundario.</small></div>' +
      '<div class="acciones ancho"><button class="btn pri" id="pOk">' + ICON.ok + 'Guardar</button></div></form>', 'ancho');
    let g2sel = p ? p.g2 : '';
    const pintar = () => {
      const g1 = M.puestos[$('#pPue', panel).value] || '';
      if (g2sel === g1) g2sel = '';
      $('#pG1', panel).textContent = g1 || '–';
      $('#pG2', panel).innerHTML = '<option value="">Ninguno</option>' + M.nombresGrupo.filter(g => g !== g1).map(g => '<option' + (g === g2sel ? ' selected' : '') + '>' + esc(g) + '</option>').join('');
      const s = new Set([].concat(M.grupos[g1] || [], M.grupos[$('#pG2', panel).value] || []));
      const req = M.epps.filter(e => s.has(e));
      $('#pReq', panel).innerHTML = req.length ? req.map(e => '<span class="ep' + ((M.grupos[g1] || []).includes(e) ? '' : ' ep-asig') + '">' + esc(Datos.corto(e)) + '</span>').join('') : '<small class="muted">Elegí el puesto</small>';
    };
    const act = () => { $('#pActTxt', panel).textContent = $('#pAct', panel).checked ? 'Activo' : 'Inactivo'; };
    $('#pAct', panel).onchange = act;
    act();
    $('#pPue', panel).onchange = pintar;
    $('#pG2', panel).onchange = () => { g2sel = $('#pG2', panel).value; pintar(); };
    pintar();
    $('#fPer', panel).onsubmit = e => {
      e.preventDefault();
      const d = { dni: $('#pDni', panel).value.replace(/\D/g, ''), nombre: $('#pNom', panel).value.trim().toUpperCase().replace(/\s+/g, ' '), sector: $('#pSec', panel).value, puesto: $('#pPue', panel).value, g2: $('#pG2', panel).value, activo: $('#pAct', panel).checked, nuevo: !p };
      if (!/^\d{7,9}$/.test(d.dni)) { toast('El DNI debe tener 7 a 9 dígitos', 'warn'); return; }
      if (!p && M.porDni.get(d.dni)) { toast('Ya existe una persona con ese DNI: ' + M.porDni.get(d.dni).nombre, 'warn', 5000); return; }
      if (d.nombre.length < 5 || !/\s/.test(d.nombre)) { toast('Escribí apellido y nombre', 'warn'); return; }
      if (!p && M.personas.some(x => norm(x.nombre) === norm(d.nombre))) { toast('Ya existe ' + d.nombre + ' con otro DNI', 'warn', 5000); return; }
      if (!d.sector || !d.puesto) { toast('Elegí sector y puesto', 'warn'); return; }
      Modal.cerrar();
      guardarEnCola('personaGuardar', d, (p ? 'Editar ' : 'Alta ') + d.nombre + (p && p.activo !== d.activo ? (d.activo ? ' · activar' : ' · desactivar') : ''));
      toast(p ? 'Datos actualizados' : d.nombre + ' dado de alta', 'ok', 2000);
    };
    setTimeout(() => $(p ? '#pNom' : '#pDni', panel).focus(), 80);
  }
};

const VRegistros = {
  tab: 'todos',
  q: '',
  montar() {
    $('#app').innerHTML = tarjeta(1, '', 'Registros de control', 'Un registro por persona, día y turno · el historial migrado de las hojas diarias tiene el origen «Migración»', '<div class="seg tabs" id="tabsReg"><span class="seg-pill"></span></div><div id="tReg"></div>');
    this.t = Tabla.crear({
      cont: '#tReg', unidad: 'controles', placeholder: 'Buscar persona, observación, controlador…', orden: 'fecha', dir: -1,
      filas: () => this.filas(),
      texto: f => [f.persona, f.sector, f.obs, f.controlador, f.asistencia, f.revisar, f.dni, fmtFC(f.fecha), f.turno].join(' '),
      id: f => f.id,
      clic: id => Drawer.control(id),
      barra: () => puede('exportar') ? '<button class="btn sm" id="regExp">' + ICON.descargar + 'Exportar</button>' : '',
      despues: c => { const b = $('#regExp', c); if (b) b.onclick = () => Exportar.abrir(); },
      q: () => { const q = this.q; this.q = ''; return q; },
      cols: [
        { k: 'fecha', t: 'Fecha', v: f => f.fecha.getTime() + (f.turno === 'T1' ? 0 : f.turno === 'T2' ? 1 : 2), h: f => '<span class="num nw">' + fmtFC(f.fecha) + '</span><br><small class="muted">' + esc(f.turno) + '</small>' },
        { k: 'persona', t: 'Persona', v: f => f.persona, h: f => '<b>' + esc(f.persona) + '</b><br><small class="muted">' + esc(f.sector + ' · ' + f.g1) + '</small>' },
        { k: 'asistencia', t: 'Asistencia', v: f => f.asistencia, h: f => asisChip(f.asistencia) },
        { k: 'pct', t: 'Cumplimiento', v: f => f.pct, h: f => f.asistencia === 'Controlado' ? barraPct(f.pct) : '<small class="muted">no evaluado</small>', cls: 'nw' },
        { k: 'items', t: 'EPP', v: f => f.ex - f.ok, h: f => '<span class="eps">' + f.items.filter(x => x.est !== 'NC').map(estChip).join('') + '</span>' },
        { k: 'controlador', t: 'Controló', v: f => f.controlador, h: f => esc(f.controlador) + (f.revisar ? '<br><span class="ep ep-warn" title="' + esc(f.revisar) + '">Revisar</span>' : '') }
      ]
    });
  },
  filas() {
    const F = Filtros.estado;
    const l = Datos.filtrar(App.M, F, rangoActual());
    if (this.tab === 'revisar') return App.M.controles.filter(c => c.revisar);
    if (this.tab === 'mal') return l.filter(c => c.asistencia === 'Controlado' && Datos.pctCtrl(c, F) < 1);
    if (this.tab === 'noev') return l.filter(c => c.asistencia !== 'Controlado');
    return F.epp.length ? l.filter(c => c.asistencia !== 'Controlado' || Datos.pctCtrl(c, F) != null) : l;
  },
  tabs() {
    const F = Filtros.estado;
    const l = Datos.filtrar(App.M, F, rangoActual());
    const nRev = App.M.controles.filter(c => c.revisar).length;
    const ts = [['todos', 'Todos', l.length], ['mal', 'Con faltas', l.filter(c => c.asistencia === 'Controlado' && Datos.pctCtrl(c, F) < 1).length], ['noev', 'No evaluados', l.filter(c => c.asistencia !== 'Controlado').length]];
    if (nRev) ts.push(['revisar', 'Para revisar', nRev]);
    const el = $('#tabsReg');
    el.innerHTML = '<span class="seg-pill"></span>' + ts.map(([k, t, n]) => '<button data-t="' + k + '" class="' + (this.tab === k ? 'on' : '') + '">' + t + '<small>' + n + '</small></button>').join('');
    $$('button', el).forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.actualizar(); });
    BarraFiltros.pildoras();
  },
  actualizar() { this.tabs(); this.t.render(); }
};

const Drawer = {
  abrir(html) {
    const d = $('#drawer');
    $('.drawer-panel', d).innerHTML = '<button class="btn ghost icon cerrar" data-cerrar aria-label="Cerrar">' + ICON.cerrar + '</button>' + html;
    d.setAttribute('aria-hidden', 'false');
    d.classList.add('on');
    $$('[data-cerrar]', d).forEach(b => b.onclick = () => this.cerrar());
    Graficos.animarAnillos(d);
  },
  cerrar() {
    const d = $('#drawer');
    d.classList.remove('on');
    d.setAttribute('aria-hidden', 'true');
  },
  persona(dni) {
    const M = App.M;
    const p = M.porDni.get(dni);
    const hist = Datos.historial(M, dni);
    const F0 = Object.assign(Filtros.inicial(), {});
    const ev = hist.filter(c => c.asistencia === 'Controlado');
    const its = Datos.items(ev, F0);
    const si = its.filter(x => x.it.est === 'SI').length;
    const falt = Datos.faltantes(M).filter(f => f.dni === dni);
    const nombre = p ? p.nombre : hist.length ? hist[0].persona : dni;
    const porEpp = {};
    its.forEach(({ it }) => { const o = porEpp[it.epp] = porEpp[it.epp] || { si: 0, n: 0 }; o.n++; if (it.est === 'SI') o.si++; });
    let html = '<header class="dr-h"><span class="dr-grupo">' + esc(p ? p.grupoTxt : '') + '</span><h2>' + esc(nombre) + '</h2><p>' + esc(p ? p.sector + ' · ' + p.puesto + ' · DNI ' + p.dni : 'No figura en BD') + (p && !p.activo ? ' · <b>inactivo</b>' : '') + '</p></header>';
    const acc = [];
    if (p && puede('control.cargar') && p.activo) acc.push('<button class="btn sm pri" id="drCtrl">' + ICON.casco + 'Controlar ahora</button>');
    if (p && puede('faltantes.gestionar')) acc.push('<button class="btn sm" id="drEnt">' + ICON.mas + 'Registrar entrega</button>');
    if (p && puede('personal.gestionar')) acc.push('<button class="btn sm" id="drEdit">' + ICON.editar + 'Editar datos</button>');
    if (acc.length) html += '<div class="dr-acc">' + acc.join('') + '</div>';
    html += '<div class="dr-res"><div><b class="num">' + pctTxt(its.length ? si / its.length : null) + '</b><span>cumplimiento histórico</span></div><div><b class="num">' + ev.length + '</b><span>controles evaluados</span></div><div><b class="num">' + falt.length + '</b><span>EPP a entregar</span></div></div>';
    if (p) html += '<h4>EPP obligatorios y vida útil</h4><ul class="mat-ver vida">' + p.req.map(e => {
      const o = porEpp[e];
      const ue = Datos.ultimaEntrega(M, dni, e);
      const v = Datos.estadoVida(ue);
      return '<li><span><span class="ep ' + (o ? 'ep-' + (o.si === o.n ? 'si' : o.si / o.n >= Graficos.META() - 0.15 ? 'warn' : 'no') : '') + '" title="' + esc(o ? o.si + ' de ' + o.n + ' controles con uso' : 'sin controles') + '">' + (o ? Math.round(o.si / o.n * 100) + '%' : '–') + '</span> ' + esc(e) + '</span><b>' + (ue ? 'Entregado ' + fmtFC(ue.fecha) + (ue.talle ? ' · T' + esc(ue.talle) : '') + (v ? ' · <span class="' + (v.estado === 'vencido' ? 'txt-mal' : v.estado === 'proximo' ? 'txt-warn' : '') + '">' + (v.dias < 0 ? 'venció hace ' + (-v.dias) + ' d' : 'vence en ' + v.dias + ' d') + '</span>' : '') : '<span class="muted">sin entregas registradas</span>') + '</b></li>';
    }).join('') + '</ul>';
    const ents = M.entregas.filter(x => x.dni === dni).slice().reverse();
    if (ents.length) html += '<h4>Entregas</h4><ul class="mat-ver">' + ents.slice(0, 20).map(x => '<li><span>' + fmtFC(x.fecha) + ' · ' + esc(x.epp) + (x.talle ? ' T' + esc(x.talle) : '') + (x.cant > 1 ? ' ×' + x.cant : '') + '</span><b>' + esc([x.desc, x.motivo].filter(Boolean).join(' · ')) + '</b></li>').join('') + '</ul>';
    if (falt.length) html += '<h4>Pendiente de entrega</h4><ul class="mat-ver">' + falt.map(f => '<li><span>' + esc(f.epp) + ' · ' + esc(f.motivo) + '</span><b>desde ' + fmtFC(f.desde) + '</b></li>').join('') + '</ul>';
    html += '<h4>Historial</h4>' + (hist.length ? '<ol class="timeline">' + hist.slice(0, 60).map((c, i) => '<li style="--i:' + i + '"><i style="background:' + (c.asistencia !== 'Controlado' ? 'var(--faint)' : c.pct === 1 ? 'var(--ok)' : c.pct >= Graficos.META() - 0.15 ? 'var(--warn)' : 'var(--bad)') + '"></i><div><div class="tl-h"><b>' + fmtFC(c.fecha) + ' · ' + esc(c.turno) + '</b><span class="num">' + (c.asistencia === 'Controlado' ? pctTxt(c.pct) : esc(c.asistencia)) + '</span></div>' + (c.asistencia === 'Controlado' ? '<div class="eps">' + c.items.filter(x => x.est !== 'NC').map(estChip).join('') + '</div>' : '') + (c.obs ? '<p>' + esc(c.obs) + '</p>' : '') + '<small>' + esc(c.controlador) + (c.revisar ? ' · <b class="txt-warn">' + esc(c.revisar) + '</b>' : '') + '</small></div></li>').join('') + '</ol>' : vacio('Sin controles'));
    this.abrir(html);
    const b = $('#drCtrl');
    if (b) b.onclick = () => { this.cerrar(); Ficha.abrir(dni); };
    const be = $('#drEnt');
    if (be) be.onclick = () => { this.cerrar(); Entrega.abrir(dni); };
    const bd = $('#drEdit');
    if (bd) bd.onclick = () => { this.cerrar(); FichaPersona.abrir(dni); };
  },
  control(id) {
    const M = App.M;
    const c = M.controles.find(x => x.id === id);
    if (!c) return;
    const propio = Sesion.p && c.controlador === Sesion.p.usuario && (hoy0() - c.fecha) / DIA <= M.config.diasCarga;
    const campo = (t, v) => v ? '<div class="campo"><span>' + t + '</span><b>' + esc(v) + '</b></div>' : '';
    html += '<header class="dr-h"><span class="dr-grupo">' + esc(c.grupos || 'Sin grupo') + '</span><h2>' + esc(c.persona) + '</h2><p>' + fmtFC(c.fecha) + ' · ' + esc(c.turno) + (M.config.turnoHorario[c.turno] ? ' (' + M.config.turnoHorario[c.turno] + ')' : '') + '</p><div class="dr-chips">' + asisChip(c.asistencia) + (c.asistencia === 'Controlado' ? ' ' + barraPct(c.pct) : '') + '</div></header>';
    const btns = [];
    if ((puede('control.editar') || (propio && puede('control.cargar'))) && M.porDni.get(c.dni)) btns.push('<button class="btn sm" id="dcEdit">' + ICON.editar + 'Editar</button>');
    if (puede('control.editar')) btns.push('<button class="btn sm" id="dcDel">' + ICON.cerrar + 'Eliminar</button>');
    btns.push('<button class="btn sm" id="dcPer">' + ICON.persona + 'Ver persona</button>');
    html += '<div class="dr-acc">' + btns.join('') + '</div>';
    if (c.revisar) {
      html += '<div class="revisar"><p><b>Para revisar:</b> ' + esc(c.revisar) + '</p>' + (puede('revisar.corregir') ? '<label class="campo-f"><span>Asignar este control a</span><select id="dcPersona"><option value="">— Dejar como está (' + esc(c.persona) + ') —</option>' + M.personas.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map(p => '<option value="' + esc(p.dni) + '"' + (norm(p.nombre) === norm(c.persona) ? ' selected' : '') + '>' + esc(p.nombre + ' · ' + p.sector + ' · DNI ' + p.dni) + '</option>').join('') + '</select></label><div class="acciones"><button class="btn sm pri" id="dcRev">' + ICON.ok + 'Confirmar</button></div>' : '<p class="muted">Un supervisor debe corregirlo.</p>') + '</div>';
    }
    html += '<div class="campos">' + campo('Sector', c.sector) + campo('Puesto', c.puesto) + campo('DNI', c.dni) + campo('Controló', c.controlador) + campo('Origen', c.origen) + campo('Registrado', c.registrado ? fmtFC(c.registrado) + ' ' + c.registrado.toTimeString().slice(0, 5) : '') + '</div>';
    if (c.obs) html += '<p class="nota">' + esc(c.obs) + '</p>';
    if (c.items.length) html += '<h4>EPP</h4><ul class="mat-ver">' + c.items.map(it => '<li><span>' + estChip(it) + ' ' + esc(it.epp) + (it.asig ? ' <small class="txt-warn">asignado</small>' : it.oblig ? '' : ' <small class="muted">no obligatorio</small>') + '</span><b>' + (it.est === 'NO' ? esc(it.motivo || Datos.SIN_MOTIVO) + (it.entrega ? ' · entregado ' + fmtFC(it.entrega) : '') : it.est === 'SI' ? 'Usa' : 'No aplica hoy') + (it.obs ? '<br><small>' + esc(it.obs) + '</small>' : '') + '</b></li>').join('') + '</ul>';
    const entC = M.entregas.filter(x => x.idCtrl === c.id);
    if (entC.length) html += '<h4>Entregado en este control</h4><ul class="mat-ver">' + entC.map(x => '<li><span>' + esc(x.epp) + (x.talle ? ' T' + esc(x.talle) : '') + ' ×' + x.cant + '</span><b>' + esc([x.desc, x.motivo].filter(Boolean).join(' · ')) + (x.prox ? '<br><small>recambio ' + fmtFC(x.prox) + '</small>' : '') + '</b></li>').join('') + '</ul>';
    this.abrir(html);
    const ed = $('#dcEdit');
    if (ed) ed.onclick = () => { this.cerrar(); Ficha.abrir(c.dni, c); };
    $('#dcPer').onclick = () => this.persona(c.dni);
    const del = $('#dcDel');
    if (del) del.onclick = async () => {
      if (!del.dataset.ok) { del.dataset.ok = 1; del.textContent = '¿Seguro? Tocá de nuevo'; del.classList.add('peligro'); return; }
      this.cerrar();
      guardarEnCola('controlEliminar', { id: c.id }, 'Eliminar control · ' + c.persona + ' ' + fmtFC(c.fecha));
      toast('Control eliminado', 'ok', 1800);
    };
    const rv = $('#dcRev');
    if (rv) rv.onclick = async () => {
      const dni = $('#dcPersona').value;
      this.cerrar();
      guardarEnCola('controlReasignar', { id: c.id, dni }, 'Corregir control · ' + c.persona + ' ' + fmtFC(c.fecha));
      toast('Registro corregido', 'ok', 1800);
    };
  }
};

const Modal = {
  abrir(html, cls) {
    const m = $('#modal');
    const p = $('.modal-panel', m);
    p.className = 'modal-panel ' + (cls || '');
    p.innerHTML = '<button class="btn ghost icon cerrar" data-cerrar aria-label="Cerrar">' + ICON.cerrar + '</button>' + html;
    m.classList.add('on');
    m.setAttribute('aria-hidden', 'false');
    $$('[data-cerrar]', m).forEach(b => b.onclick = () => this.cerrar());
    return p;
  },
  cerrar() {
    const m = $('#modal');
    m.classList.remove('on');
    m.setAttribute('aria-hidden', 'true');
  }
};

function mostrarCalidad() {
  const q = App.M.calidad;
  const porHoja = {};
  q.forEach(x => { (porHoja[x.hoja] = porHoja[x.hoja] || []).push(x); });
  const p = Modal.abrir('<h2>Calidad de datos</h2><p class="muted">Detectado al leer la planilla. Los registros migrados con DNI que no coincide con la BD se corrigen desde Registros › Para revisar.</p>' +
    (q.length ? Object.keys(porHoja).map(h => '<h4>' + esc(h) + ' <small>(' + porHoja[h].length + ')</small></h4><ul class="calidad">' + porHoja[h].map(x => '<li' + (x.id ? ' data-id="' + esc(x.id) + '" class="clic"' : '') + '>' + esc(x.problema) + '</li>').join('') + '</ul>').join('') : '<p>Sin observaciones.</p>'), 'ancho');
  $$('[data-id]', p).forEach(li => li.onclick = () => { Modal.cerrar(); Drawer.control(li.dataset.id); });
}
