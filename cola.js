'use strict';

const Cola = {
  clave: 'epp-cola',
  procesando: false,
  items() { const a = almacen.get(this.clave, []); return Array.isArray(a) ? a : []; },
  guardar(a) { almacen.set(this.clave, a); this.indicador(); },
  uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
  },
  mios() { const u = Sesion.p && Sesion.p.usuario; return u ? this.items().filter(x => x.usuario === u) : []; },
  modo() { return almacen.get('epp-cola-modo', 'auto'); },
  ponerModo(m) { almacen.set('epp-cola-modo', m); this.indicador(); if (m === 'auto') this.programar(300); },
  agregar(accion, datos, resumen) {
    const id = this.uuid();
    const it = { id, usuario: Sesion.p.usuario, accion, datos: Object.assign({}, datos, { idCliente: id }), resumen: resumen || '', creado: new Date().toISOString(), estado: 'pendiente', error: '' };
    const a = this.items();
    a.push(it);
    this.guardar(a);
    if (this.modo() === 'auto') this.programar();
    return it;
  },
  programar(ms) {
    clearTimeout(this.t);
    this.t = setTimeout(() => this.procesar(), ms == null ? 1800 : ms);
  },
  quitar(id) { this.guardar(this.items().filter(x => x.id !== id)); },
  descartar(id) {
    this.quitar(id);
    if (App.M && Instantanea.leer()) { try { aplicarDatos(Instantanea.leer().crudo, {}); } catch (e) { console.warn(e); } }
  },
  reintentar(id) {
    const a = this.items();
    const it = a.find(x => x.id === id);
    if (it) { it.estado = 'pendiente'; it.error = ''; }
    this.guardar(a);
    return this.procesar(true);
  },
  async procesar(forzado) {
    if (!Sesion.datos || navigator.onLine === false) return { enviados: 0 };
    if (this.procesando) { this.otraVez = true; return { enviados: 0 }; }
    if (this.modo() === 'manual' && !forzado) return { enviados: 0 };
    const pend = () => this.mios().filter(x => x.estado === 'pendiente');
    if (!pend().length) return { enviados: 0 };
    this.procesando = true;
    this.otraVez = false;
    this.indicador();
    let enviados = 0;
    let errores = 0;
    let datos = null;
    try {
      for (let vuelta = 0; vuelta < 40; vuelta++) {
        const lote = pend().slice(0, 20);
        if (!lote.length) break;
        let r;
        try {
          r = await api('lote', { ops: lote.map(x => ({ id: x.id, accion: x.accion, datos: x.datos })), conDatos: pend().length <= lote.length });
        } catch (e) {
          if (e.auth === false) { salir(e.message + ' Tus registros pendientes se enviarán al volver a ingresar.'); break; }
          if (/conexi|contactar|servidor \(5|ocupado/i.test(e.message)) { this.programar(15000); break; }
          throw e;
        }
        const a = this.items();
        const quitar = new Set();
        (r.resultados || []).forEach(x => {
          if (x.ok) { quitar.add(x.id); enviados++; return; }
          if (x.reintentar) return;
          const it = a.find(y => y.id === x.id);
          if (it) { it.estado = 'error'; it.error = x.error; errores++; }
        });
        this.guardar(a.filter(x => !quitar.has(x.id)));
        if (r.datos) datos = r.datos;
        if ((r.resultados || []).every(x => x.reintentar)) break;
      }
    } catch (e) {
      toast(e.message, 'bad', 6000);
    } finally {
      this.procesando = false;
      this.indicador();
    }
    if (datos) {
      Instantanea.guardar(datos);
      aplicarDatos(datos, {});
    } else if (enviados && App.M) {
      cargar(true, true);
    }
    if (enviados) toast(enviados === 1 ? 'Registro guardado' : enviados + ' registros guardados', 'ok', 2200);
    if (errores) {
      toast(errores + ' registro(s) rechazado(s). Revisalos en pendientes.', 'bad', 7000);
      const snap = Instantanea.leer();
      if (!datos && snap) aplicarDatos(snap.crudo, {});
    }
    if (this.otraVez || (this.modo() === 'auto' && pend().length && navigator.onLine !== false)) this.programar(800);
    return { enviados, errores };
  },
  indicador() {
    const b = $('#btnCola');
    if (!b) return;
    const mios = Sesion.p ? this.mios() : [];
    const err = mios.filter(x => x.estado === 'error').length;
    const off = navigator.onLine === false;
    const manual = this.modo() === 'manual';
    b.hidden = !Sesion.p && !off;
    b.className = 'btn ghost sm cola-b' + (off ? ' off' : '') + (err ? ' err' : '') + (this.procesando ? ' sync' : '') + (manual && mios.length ? ' manual' : '') + (!mios.length && !off && !this.procesando ? ' aldia' : '');
    b.innerHTML = '<i></i>' + (off ? 'Sin conexión' : this.procesando ? 'Guardando' : manual ? (mios.length ? 'Guardar todo' : 'Guardado manual') : mios.length ? 'Pendientes' : 'Al día') + (mios.length ? '<b>' + mios.length + '</b>' : '');
    b.title = off ? 'Sin conexión: lo que registres se guarda y se envía al volver la señal' : manual ? 'Guardado manual: tocá para revisar y guardar todo' : (mios.length ? mios.length + ' registro(s) guardándose en segundo plano' : 'Todo guardado. Tocá para elegir guardado automático o al final');
  },
  modal() {
    const mios = this.mios();
    const manual = this.modo() === 'manual';
    const p = Modal.abrir('<h2>Registros pendientes</h2><p class="muted">' + (navigator.onLine === false ? 'Estás sin conexión. Se envían solos cuando vuelva la señal.' : manual ? 'Guardado manual: se acumulan acá hasta que toques «Guardar todo».' : 'Se guardan en segundo plano mientras seguís cargando. Si alguno fue rechazado, podés reintentar o descartarlo.') + '</p>' +
      '<div class="seg cola-modo" id="colaModo"><span class="seg-pill"></span><button data-m="auto" class="' + (manual ? '' : 'on') + '">Automático</button><button data-m="manual" class="' + (manual ? 'on' : '') + '">Al final (manual)</button></div>' +
      (mios.length ? '<div class="lista cola-lista">' + mios.map(x => '<div class="fila-b" data-id="' + x.id + '"><span class="dias num ' + (x.estado === 'error' ? 'mal' : 'warn') + '">' + (x.estado === 'error' ? '!' : '…') + '</span><span class="fb-txt"><b>' + esc(x.resumen || x.accion) + '</b><small>' + fmtFC(new Date(x.creado)) + ' ' + new Date(x.creado).toTimeString().slice(0, 5) + '</small>' + (x.error ? '<small class="txt-mal">' + esc(x.error) + '</small>' : '') + '</span><span class="fb-chips">' + (x.estado === 'error' ? '<button class="btn sm" data-r>Reintentar</button>' : '') + '<button class="btn ghost sm" data-d>Descartar</button></span></div>').join('') + '</div>' : vacio('No hay registros pendientes')) +
      '<div class="acciones"><button class="btn pri" id="colaYa"' + (navigator.onLine === false || !mios.length ? ' disabled' : '') + '>' + ICON.ok + 'Guardar todo ahora</button></div>');
    $$('#colaModo button', p).forEach(b => b.onclick = () => { this.ponerModo(b.dataset.m); this.modal(); });
    setTimeout(() => BarraFiltros.pildoras(), 0);
    $$('[data-r]', p).forEach(b => b.onclick = async () => { await this.reintentar(b.closest('[data-id]').dataset.id); this.modal(); });
    $$('[data-d]', p).forEach(b => b.onclick = () => {
      const fila = b.closest('[data-id]');
      if (fila.dataset.confirmar) { this.descartar(fila.dataset.id); this.modal(); return; }
      fila.dataset.confirmar = '1';
      b.textContent = '¿Seguro? Tocá de nuevo';
      b.classList.add('peligro');
    });
    const ya = $('#colaYa', p);
    if (ya) ya.onclick = async () => { ya.disabled = true; ya.classList.add('cargando'); await this.procesar(true); this.modal(); };
  },
  iniciar() {
    window.addEventListener('online', () => { document.body.classList.remove('offline'); this.indicador(); toast('Conexión recuperada', 'ok', 2000); this.procesar(); });
    window.addEventListener('offline', () => { document.body.classList.add('offline'); this.indicador(); toast('Sin conexión. Podés seguir registrando: se envía al volver la señal.', 'warn', 5000); });
    document.body.classList.toggle('offline', navigator.onLine === false);
    setInterval(() => { if (this.mios().some(x => x.estado === 'pendiente')) this.procesar(); }, 45000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.procesar(); });
  }
};

const Instantanea = {
  clave: 'epp-datos',
  guardar(crudo) {
    try {
      localStorage.setItem(this.clave, JSON.stringify({ usuario: Sesion.p ? Sesion.p.usuario : '', guardado: new Date().toISOString(), crudo }));
    } catch (e) {
      console.warn('No se pudo guardar la copia local de los datos');
    }
  },
  leer() {
    const x = almacen.get(this.clave, null);
    return x && x.usuario === (Sesion.p ? Sesion.p.usuario : '') ? x : null;
  },
  borrar() { almacen.del(this.clave); }
};
