'use strict';

const VAdmin = {
  info: null,
  montar() {
    $('#app').innerHTML = tarjeta(0, '', 'Usuarios', 'Todos pueden ver el resumen sin ingresar. Los permisos dependen del rol y se pueden ampliar por usuario.', '<div class="acciones" style="margin-top:0;justify-content:flex-start"><button class="btn pri sm" id="uNuevo">' + ICON.mas + 'Nuevo usuario</button></div><div id="uLista"><div class="vacio">Cargando…</div></div>') +
      tarjeta(1, '', 'Roles', 'Permisos base de cada rol', '<div id="uRoles"></div>') +
      tarjeta(2, '', 'Configuración', '', '<ul class="calidad"><li>Destinatarios de informes: Apps Script › Configuración del proyecto › Propiedades del script › <b>DESTINATARIOS</b> (correos separados por coma).</li><li>Personas, grupos y EPP exigidos: hojas <b>BD</b> y <b>Grupos</b> de la planilla. La app los lee en vivo.</li><li>Meta de cumplimiento y criterio de reincidencia: <b>config.js</b>.</li></ul>');
    $('#uNuevo').onclick = () => this.editar(null);
  },
  async actualizar() {
    try {
      this.info = await api('usuarios');
    } catch (e) {
      if (e.auth === false) return salir(e.message);
      $('#uLista').innerHTML = '<p class="txt-mal">' + esc(e.message) + '</p>';
      return;
    }
    const I = this.info;
    const rolN = k => (I.roles.find(r => r.k === k) || { n: k }).n;
    $('#uLista').innerHTML = '<div class="tb-cuerpo"><table class="tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Permisos extra</th><th>Estado</th></tr></thead><tbody>' +
      I.usuarios.map((u, i) => '<tr data-u="' + esc(u.usuario) + '" style="--i:' + i + '"><td class="num">' + esc(u.usuario) + '</td><td>' + esc(u.nombre) + '</td><td><span class="rol-chip r-' + esc(u.rol) + '">' + esc(rolN(u.rol)) + '</span></td><td><small>' + esc(u.extra.join(', ') || '–') + '</small></td><td>' + (u.activo ? (u.bloqueado ? '<span class="txt-warn">Bloqueado</span>' : 'Activo') : '<span class="muted">Inactivo</span>') + '</td></tr>').join('') + '</tbody></table></div>';
    $$('#uLista tr[data-u]').forEach(tr => tr.onclick = () => this.editar(I.usuarios.find(u => u.usuario === tr.dataset.u)));
    $('#uRoles').innerHTML = '<div class="tb-cuerpo"><table class="tabla"><thead><tr><th>Permiso</th>' + I.roles.map(r => '<th>' + esc(r.n) + '</th>').join('') + '</tr></thead><tbody>' +
      I.permisos.map(p => '<tr><td>' + esc(p.t) + '</td>' + I.roles.map(r => '<td>' + (r.p.includes(p.k) ? '<span class="txt-ok">' + ICON.ok + '</span>' : '') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  },
  editar(u) {
    const I = this.info;
    if (!I) return;
    const p = Modal.abrir('<h2>' + (u ? 'Editar usuario' : 'Nuevo usuario') + '</h2><form class="form" id="fUsu" novalidate>' +
      '<label class="campo-f"><span>Usuario</span><input id="uUsu" value="' + esc(u ? u.usuario : '') + '"' + (u ? ' disabled' : '') + ' autocapitalize="none" placeholder="ej. jperez" required></label>' +
      '<label class="campo-f"><span>Nombre</span><input id="uNom" value="' + esc(u ? u.nombre : '') + '" required></label>' +
      '<label class="campo-f"><span>Rol</span><select id="uRol">' + I.roles.map(r => '<option value="' + r.k + '"' + ((u ? u.rol : 'controlador') === r.k ? ' selected' : '') + '>' + esc(r.n) + '</option>').join('') + '</select></label>' +
      '<label class="campo-f"><span>Estado</span><select id="uAct"><option value="1">Activo</option><option value="0"' + (u && !u.activo ? ' selected' : '') + '>Inactivo</option></select></label>' +
      '<div class="campo-f ancho"><span>Permisos extra</span><div class="perm-lista" id="uPerm"></div></div>' +
      '<div class="acciones ancho">' + (u ? '<button type="button" class="btn ghost" id="uReset">' + ICON.llave + 'Reiniciar clave</button>' : '') + '<button class="btn pri" id="uOk">Guardar</button></div></form>', 'ancho');
    const pintarPerm = () => {
      const rol = I.roles.find(r => r.k === $('#uRol', p).value);
      const extra = u ? u.extra : [];
      $('#uPerm', p).innerHTML = I.permisos.map(x => {
        const base = rol.p.includes(x.k);
        const bloq = (x.k === 'informe.generar' && !['admin', 'supervisor'].includes(rol.k)) || (x.k === 'admin.usuarios' && rol.k !== 'admin');
        return '<label class="perm' + (base || bloq ? ' bloq' : '') + '"><span></span><span class="perm-t">' + esc(x.t) + '<small>' + (base ? 'incluido en el rol' : bloq ? 'no disponible para este rol' : x.k) + '</small></span><span class="sw"><input type="checkbox" data-k="' + x.k + '"' + (base || extra.includes(x.k) ? ' checked' : '') + (base || bloq ? ' disabled' : '') + '><i></i></span></label>';
      }).join('');
    };
    $('#uRol', p).onchange = pintarPerm;
    pintarPerm();
    const mostrarTemp = (usuario, temp) => Modal.abrir('<h2>Clave temporal</h2><p class="muted">Pasásela a la persona por un medio privado. Al ingresar se le pide cambiarla.</p><p class="clave-temp"><span>Usuario</span><b class="num">' + esc(usuario) + '</b><span>Clave</span><b class="num">' + esc(temp) + '</b></p><div class="acciones"><button class="btn pri" data-cerrar>Listo</button></div>');
    const r = $('#uReset', p);
    if (r) r.onclick = async () => {
      if (!r.dataset.ok) { r.dataset.ok = 1; r.textContent = '¿Seguro? Tocá de nuevo'; r.classList.add('peligro'); return; }
      try { const x = await api('usuarioReset', { usuario: u.usuario }); mostrarTemp(x.usuario, x.temporal); this.actualizar(); } catch (e) { if (e.auth === false) return salir(e.message); toast(e.message, 'bad', 6000); }
    };
    $('#fUsu', p).onsubmit = async e => {
      e.preventDefault();
      const b = $('#uOk', p);
      b.disabled = true;
      b.classList.add('cargando');
      try {
        const x = await api('usuarioGuardar', { usuario: $('#uUsu', p).value.trim().toLowerCase(), nombre: $('#uNom', p).value.trim(), rol: $('#uRol', p).value, activo: $('#uAct', p).value === '1', extra: $$('#uPerm input:checked:not(:disabled)', p).map(i => i.dataset.k) });
        if (x.temporal) mostrarTemp(x.usuario, x.temporal); else { Modal.cerrar(); toast('Usuario guardado', 'ok', 2500); }
        this.actualizar();
      } catch (er) {
        if (er.auth === false) return salir(er.message);
        toast(er.message, 'bad', 6000);
        b.disabled = false;
        b.classList.remove('cargando');
      }
    };
  }
};
