'use strict';

const Graficos = (() => {
  const TEMAS = {
    light: {
      serie: ['#4a8be6', '#ee7f45', '#1fae8c', '#dd9c12', '#7f6aea', '#de5f95'],
      texto: '#1c1c1e', muted: '#6e6e73', grilla: 'rgba(60,60,67,.08)', eje: '#d6d6dc', superficie: '#ffffff',
      tipBg: '#1c1c1e', tipTx: '#f5f5f7',
      seq: ['transparent', '#dbe8fb', '#b5d0f6', '#86b2ef', '#5592e6', '#2f6fcf'], seqTx: ['#6e6e73', '#1c1c1e', '#1c1c1e', '#1c1c1e', '#ffffff', '#ffffff'],
      ok: '#0aac23', warn: '#e09b00', bad: '#dc3c3d', gris: '#c7c7cc',
      relleno: 0.16
    },
    dark: {
      serie: ['#5a98ee', '#e0743c', '#25b490', '#c99419', '#9483f0', '#e270a2'],
      texto: '#e8f1ff', muted: '#8aa0bf', grilla: 'rgba(127,214,255,.07)', eje: 'rgba(127,214,255,.18)', superficie: '#111a2b',
      tipBg: '#0b1220', tipTx: '#e8f1ff',
      seq: ['transparent', '#1a2a44', '#1f3d66', '#2a5590', '#3a72bf', '#5a98ee'], seqTx: ['#8aa0bf', '#cfe0f7', '#e8f1ff', '#ffffff', '#ffffff', '#0b1220'],
      ok: '#2fc46b', warn: '#fbb315', bad: '#ff5a52', gris: '#3b4a63',
      relleno: 0.22
    }
  };

  const T = () => TEMAS[Tema.oscuro() ? 'dark' : 'light'];
  const META = () => (window.CONFIG && CONFIG.META) || 0.9;
  const colorPct = (v, t) => v == null ? t.gris : v >= META() ? t.ok : v >= META() - 0.15 ? t.warn : t.bad;
  const alfa = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  };

  const valoresPlugin = {
    id: 'valores',
    afterDatasetsDraw(chart, args, opts) {
      if (!opts || !opts.fmt) return;
      const { ctx } = chart;
      const meta = chart.getDatasetMeta(opts.ds || 0);
      if (meta.hidden) return;
      ctx.save();
      ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = opts.color;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      meta.data.forEach((el, i) => { const t = opts.fmt(i); if (t) ctx.fillText(t, el.x + 6, el.y); });
      ctx.restore();
    }
  };

  const metaPlugin = {
    id: 'meta',
    afterDatasetsDraw(chart, args, opts) {
      if (!opts || opts.valor == null) return;
      const eje = chart.scales[opts.eje];
      if (!eje) return;
      const { ctx, chartArea: a } = chart;
      const p = eje.getPixelForValue(opts.valor);
      ctx.save();
      ctx.strokeStyle = opts.color;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (opts.eje === 'x') { ctx.moveTo(p, a.top); ctx.lineTo(p, a.bottom); } else { ctx.moveTo(a.left, p); ctx.lineTo(a.right, p); }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = opts.color;
      ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = opts.eje === 'x' ? 'center' : 'right';
      ctx.fillText('Meta ' + Math.round(opts.valor * 100) + ' %', opts.eje === 'x' ? p : a.right - 2, opts.eje === 'x' ? a.top - 4 : p - 5);
      ctx.restore();
    }
  };

  const centroPlugin = {
    id: 'centro',
    afterDraw(chart, args, opts) {
      if (!opts || !opts.texto || chart.config.type !== 'doughnut') return;
      const a = chart.chartArea;
      const x = (a.left + a.right) / 2;
      const y = (a.top + a.bottom) / 2;
      const { ctx } = chart;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = opts.color;
      ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(opts.texto, x, y + 4);
      ctx.fillStyle = opts.muted;
      ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(opts.sub, x, y + 8);
      ctx.restore();
    }
  };

  let registrado = false;
  function registrar() {
    if (registrado || !window.Chart) return;
    Chart.register(valoresPlugin, metaPlugin, centroPlugin);
    Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.locale = 'es-AR';
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.animation.duration = REDUCIR ? 0 : 650;
    Chart.defaults.animation.easing = 'easeOutQuart';
    registrado = true;
  }

  function tooltipExterno(context) {
    const tt = context.tooltip;
    if (!tt || tt.opacity === 0) { Tip.ocultar(); return; }
    const rect = context.chart.canvas.getBoundingClientRect();
    const titulo = context.chart.config.type === 'doughnut' ? '' : (tt.title || []).map(esc).join(' ');
    const filas = (tt.dataPoints || []).map(dp => {
      const ds = dp.dataset;
      const col = Array.isArray(ds.backgroundColor) ? ds.backgroundColor[dp.dataIndex] : (ds.borderColor && ds.type === 'line' ? ds.borderColor : ds.backgroundColor);
      const etiqueta = context.chart.config.type === 'doughnut' ? dp.label : ds.label;
      const f = context.chart.options.plugins.formatoTip;
      const valor = f ? f(dp) : fmt1(typeof dp.parsed === 'number' ? dp.parsed : dp.parsed[context.chart.options.indexAxis === 'y' ? 'x' : 'y']);
      return '<div class="tip-fila"><i style="background:' + col + '"></i><span>' + esc(etiqueta || '') + '</span><b>' + esc(valor) + '</b></div>';
    }).join('');
    const extra = context.chart.options.plugins.extraTip ? context.chart.options.plugins.extraTip(tt.dataPoints[0]) : '';
    Tip.mostrar('<div class="tip-t">' + titulo + '</div>' + filas + (extra ? '<div class="tip-x">' + extra + '</div>' : ''), rect.left + tt.caretX, rect.top + tt.caretY);
  }

  const ejeCat = t => ({ grid: { display: false }, border: { color: t.eje }, ticks: { color: t.muted, autoSkip: true, maxRotation: 0 } });
  const ejePct = t => ({ min: 0, max: 1, grid: { color: t.grilla, drawTicks: false }, border: { display: false }, ticks: { color: t.muted, padding: 6, stepSize: 0.25, callback: v => Math.round(v * 100) + ' %' } });
  const plugins = (t, extra) => Object.assign({ legend: { display: false }, tooltip: { enabled: false, external: tooltipExterno } }, extra || {});

  const C = {
    tendencia(d, t) {
      return {
        type: 'bar',
        data: {
          labels: d.etiquetas,
          datasets: [
            { type: 'line', label: 'Cumplimiento', data: d.pct, yAxisID: 'y', borderColor: t.serie[0], backgroundColor: alfa(t.serie[0], t.relleno), fill: true, tension: 0.3, pointRadius: d.etiquetas.length > 40 ? 0 : 3, pointHoverRadius: 5, borderWidth: 2.2, spanGaps: true, order: 1 },
            { type: 'bar', label: 'Personas controladas', data: d.n, yAxisID: 'y2', backgroundColor: alfa(t.serie[3], 0.35), borderRadius: 4, maxBarThickness: 26, order: 2 }
          ]
        },
        options: {
          interaction: { mode: 'index', intersect: false },
          scales: { x: ejeCat(t), y: ejePct(t), y2: { position: 'right', beginAtZero: true, grid: { display: false }, border: { display: false }, ticks: { color: t.muted, precision: 0, maxTicksLimit: 5 } } },
          plugins: plugins(t, { meta: { valor: META(), eje: 'y', color: t.muted }, formatoTip: dp => dp.dataset.yAxisID === 'y' ? fmtPct(dp.parsed.y) : fmt0(dp.parsed.y) })
        }
      };
    },
    barrasPct(d, t) {
      return {
        type: 'bar',
        data: { labels: d.etiquetas, datasets: [{ label: d.nombre || 'Cumplimiento', data: d.valores, backgroundColor: d.valores.map(v => colorPct(v, t)), borderRadius: 6, maxBarThickness: 22 }] },
        options: {
          indexAxis: 'y',
          layout: { padding: { right: 96, top: 12 } },
          onClick: (e, els) => { if (els.length && d.alClic) d.alClic(d.etiquetas[els[0].index]); },
          onHover: (e, els) => { e.native.target.style.cursor = els.length && d.alClic ? 'pointer' : 'default'; },
          scales: { x: ejePct(t), y: { grid: { display: false }, border: { color: t.eje }, ticks: { color: t.texto, font: { weight: 600 }, autoSkip: false } } },
          plugins: plugins(t, {
            meta: { valor: META(), eje: 'x', color: t.muted },
            valores: { color: t.muted, fmt: i => d.valores[i] == null ? 's/d' : fmtPct(d.valores[i]) + (d.n ? ' · ' + d.n[i] : '') },
            formatoTip: dp => fmtPct(dp.parsed.x),
            extraTip: dp => d.n ? fmt0(d.n[dp.dataIndex]) + ' EPP controlados' + (d.extra ? ' · ' + d.extra[dp.dataIndex] : '') : ''
          })
        }
      };
    },
    dona(d, t) {
      const total = d.valores.reduce((s, x) => s + x, 0);
      return {
        type: 'doughnut',
        data: { labels: d.etiquetas, datasets: [{ data: d.valores, backgroundColor: d.colores, borderColor: t.superficie, borderWidth: 2, hoverOffset: 6 }] },
        options: { cutout: '68%', plugins: plugins(t, { centro: { texto: fmt0(total), sub: d.sub || 'total', color: t.texto, muted: t.muted }, formatoTip: dp => fmt0(dp.parsed) + ' · ' + fmtPct(total ? dp.parsed / total : 0) }) }
      };
    }
  };

  const vivos = new Map();

  function render(id, canvas, tipo, datos) {
    registrar();
    const cfg = C[tipo](datos, T());
    const ex = vivos.get(id);
    if (ex && ex.canvas === canvas && ex.config.type === cfg.type && ex.data.datasets.length === cfg.data.datasets.length) {
      ex.data.labels = cfg.data.labels;
      cfg.data.datasets.forEach((ds, i) => {
        const dst = ex.data.datasets[i];
        Object.keys(ds).forEach(k => { if (k !== 'data') dst[k] = ds[k]; });
        dst.data = ds.data;
      });
      ex.options = cfg.options;
      ex.update();
      return ex;
    }
    if (ex) ex.destroy();
    const ch = new Chart(canvas, cfg);
    vivos.set(id, ch);
    return ch;
  }

  function limpiar() {
    vivos.forEach((ch, id) => { if (!document.body.contains(ch.canvas)) { ch.destroy(); vivos.delete(id); } });
  }

  function anillo(valor, t, opciones) {
    const o = opciones || {};
    const r = 70;
    const L = 2 * Math.PI * r;
    const v = valor == null ? 0 : Math.max(0, Math.min(1, valor));
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * 2 * Math.PI - Math.PI / 2;
      const largo = i % 5 === 0 ? 7 : 3;
      const x1 = 100 + Math.cos(a) * 88;
      const y1 = 100 + Math.sin(a) * 88;
      const x2 = 100 + Math.cos(a) * (88 - largo);
      const y2 = 100 + Math.sin(a) * (88 - largo);
      ticks += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>';
    }
    const col = o.color || t.serie[2];
    return '<svg class="anillo" viewBox="0 0 200 200" role="img" aria-label="' + esc(o.aria || '') + '">' +
      '<g class="anillo-ticks" stroke="' + t.eje + '" stroke-width="1.2">' + ticks + '</g>' +
      '<circle class="anillo-orbita" cx="100" cy="100" r="94" fill="none" stroke="' + col + '" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 10"/>' +
      '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + t.grilla + '" stroke-width="12"/>' +
      '<circle class="anillo-arco" cx="100" cy="100" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="12" stroke-linecap="round" ' +
      'stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + L.toFixed(1) + '" data-objetivo="' + (L * (1 - v)).toFixed(1) + '" transform="rotate(-90 100 100)"/>' +
      '</svg>';
  }

  function animarAnillos(raiz) {
    $$('.anillo-arco', raiz).forEach(a => {
      requestAnimationFrame(() => requestAnimationFrame(() => a.setAttribute('stroke-dashoffset', a.dataset.objetivo)));
    });
  }

  return { TEMAS, T, META, colorPct, alfa, render, limpiar, anillo, animarAnillos, vivos };
})();
