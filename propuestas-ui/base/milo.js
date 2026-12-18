// Milo de mentira: entiende unas pocas frases con reglas, arma una tarjeta y espera tu OK. No usa IA ni internet.
(() => {
  const B = window.BT;
  const { esc, plata, hora, llano, plural, ic, btn, uno, cli, serv, prof, deDia, caja, libres, deuda, ACC, DIAS, op } = B;
  const s = () => B.S;

  // ── Pendientes que Milo prepara solo (salen de los datos, sin IA) ──
  function pendientes() {
    const l = [];
    B.porCobrar().forEach((t) => l.push({ id: `cobro-${t.id}`, tipo: 'Cobrar', area: 'cobros', titulo: `${cli(t.cli).nombre} terminó y falta cobrar`, detalle: `${serv(t.serv).nombre} de las ${hora(t.ini)} con ${prof(t.prof).nombre}.`, monto: plata(serv(t.serv).precio), boton: 'Cobrar', accion: `cobro:${t.id}`, porque: 'El turno figura terminado y no hay ningún cobro cargado.' }));
    s().fiados.filter((f) => f.dias > 15).forEach((f) => l.push({ id: `fiado-${f.id}`, tipo: 'Fiado', area: 'mensajes', titulo: `${cli(f.cli).nombre} debe hace ${f.dias} días`, detalle: 'Preparé el mensaje para recordárselo.', monto: plata(f.monto), boton: 'Ver mensaje', accion: `wa:${f.cli}:3`, porque: 'Pasaron más de 15 días desde que quedó el saldo.' }));
    s().productos.filter((p) => p.stock < p.min).forEach((p) => l.push({ id: `stock-${p.id}`, tipo: 'Stock', area: 'stock', titulo: `${plural(p.stock, 'queda', 'quedan')} ${p.stock} de ${p.nombre}`, detalle: 'Armé la carga de 6 unidades.', monto: plata(p.costo * 6), boton: 'Cargar compra', accion: `reponer:${p.id}`, porque: `Pediste que avise cuando haya menos de ${p.min}.` }));
    deDia(1).filter((t) => !t.conf).forEach((t) => l.push({ id: `conf-${t.id}`, tipo: 'Agenda', area: 'agenda', titulo: `${cli(t.cli).nombre} no confirmó mañana`, detalle: `Turno de las ${hora(t.ini)}. El mensaje está listo.`, monto: '', boton: 'Ver mensaje', accion: `wa:${t.cli}:1`, porque: 'Falta menos de un día y no respondió.' }));
    return l.filter((x) => !s().ocultas.includes(x.id) && !(x.id.startsWith('fiado') && s().mensajes.some((m) => `wa:${m.cli}:3` === x.accion)) && !(x.id.startsWith('conf') && s().mensajes.some((m) => `wa:${m.cli}:1` === x.accion)));
  }
  ACC.despues = (id) => { s().ocultas.push(id); B.pintar(); };
  ACC.reponer = (id) => B.hacer(`Entraron 6 de ${uno('productos', id).nombre}`, (S) => { S.productos.find((x) => x.id === Number(id)).stock += 6; });

  // ── Entender un pedido ────────────────────────────────────────
  const buscarCliente = (t) => s().clientes.find((c) => t.includes(llano(c.nombre))) || s().clientes.find((c) => t.split(/\W+/).includes(llano(c.nombre.split(' ')[0])));
  const numero = (t) => { const m = t.replace(/\./g, '').match(/\$?\s*(\d{3,7})/); return m ? Number(m[1]) : 0; };

  function entender(texto) {
    const t = llano(texto);
    const c = buscarCliente(t);
    const dia = t.includes('manana') && !t.includes('la manana') ? 1 : 0;

    if (/quien.*debe|deudor|fiado.*tengo|me deben/.test(t)) return { dice: s().fiados.length ? `Te deben ${plata(caja().fiado)}:\n${s().fiados.map((f) => `• ${cli(f.cli).nombre}: ${plata(f.monto)}, hace ${plural(f.dias, 'día', 'días')}`).join('\n')}` : 'Nadie te debe.' };
    if (/cuanto.*(entro|hice|va|caja)|como (viene|va) (el dia|la caja)/.test(t)) return { dice: `Hoy entraron ${plata(caja().entro)} y salieron ${plata(caja().salio)}. En el cajón debería haber ${plata(caja().cajon)}.` };
    if (/libre|hueco|lugar/.test(t)) return { dice: `${DIAS[dia]} queda libre:\n${s().equipo.map((e) => `• ${e.nombre}: ${libres(e.id, 30, dia).slice(0, 5).map(hora).join(', ') || 'nada'}`).join('\n')}` };
    if (/stock|que (me )?falta|reponer/.test(t)) { const b = s().productos.filter((p) => p.stock < p.min); return { dice: b.length ? `Para reponer:\n${b.map((p) => `• ${p.nombre}: quedan ${p.stock}`).join('\n')}` : 'El stock está bien.' }; }
    if (/quien viene|agenda|turnos (de|para)|sigue/.test(t)) { const l = deDia(dia).filter((x) => x.estado !== 'cobrado'); return { dice: l.length ? `${DIAS[dia]}:\n${l.map((x) => `• ${hora(x.ini)} ${cli(x.cli).nombre}, ${serv(x.serv).nombre}`).join('\n')}` : 'No queda nadie.' }; }
    if (/no (vienen|vuelve)|perdi|hace mucho/.test(t)) { const l = s().clientes.filter((x) => x.dias > 20); return { dice: `Hace rato que no vienen:\n${l.map((x) => `• ${x.nombre}: ${x.dias} días`).join('\n')}` }; }

    if (/gaste|gasto|pague/.test(t) && numero(t) && !c) {
      const en = texto.replace(/.*\d[\d.]*\s*(pesos)?\s*(en|de)?\s*/i, '').trim() || 'Gasto varios';
      return { dice: 'Esto voy a anotar:', tipo: 'gasto', datos: { texto: en, monto: numero(t), medio: 'Efectivo' }, titulo: 'Anotar gasto', filas: [['En qué', en], ['Cuánto', plata(numero(t))], ['Cómo', 'Efectivo']] };
    }
    if (/record|mensaje|avisa|escrib/.test(t) && c) {
      const p = deuda(c.id) ? 3 : 1;
      const msj = B.rellenar(uno('plantillas', p).texto, c);
      return { dice: 'Te dejé el mensaje listo:', tipo: 'mensaje', datos: { cliente: c.id, texto: msj }, titulo: `Mensaje a ${c.nombre}`, filas: [['Texto', msj]], boton: 'Enviar por WhatsApp' };
    }
    if (/turno|anota|agenda(le|r)|reserva/.test(t) && c) {
      const sv = s().servicios.find((x) => x.nombre !== 'Corte' && t.includes(llano(x.nombre))) || serv(1);
      const pr = s().equipo.find((e) => t.includes(`con ${llano(e.nombre)}`)) || prof('juan');
      const h = t.match(/a las (\d{1,2})(?::(\d{2}))?/);
      if (!h) return { dice: `¿A qué hora? ${DIAS[dia]} ${pr.nombre} tiene libre ${libres(pr.id, sv.dur, dia).slice(0, 4).map(hora).join(', ')}.` };
      const ini = Number(h[1]) * 60 + Number(h[2] || 0);
      if (!libres(pr.id, sv.dur, dia).includes(ini)) return { dice: `${pr.nombre} no tiene libre a las ${hora(ini)}. Puede ${libres(pr.id, sv.dur, dia).slice(0, 4).map(hora).join(', ')}.` };
      return { dice: 'Armé este turno:', tipo: 'turno', datos: { cliente: c.nombre, serv: sv.id, prof: pr.id, ini, dia }, titulo: 'Dar turno', filas: [['Cliente', c.nombre], ['Servicio', sv.nombre], ['Con', pr.nombre], ['Cuándo', `${DIAS[dia]} ${hora(ini)}`]] };
    }
    if (c && /pago|cobr|se corto|debe|fio|fiado|mitad/.test(t)) {
      const f = s().fiados.find((x) => x.cli === c.id);
      const tu = deDia().find((x) => x.cli === c.id && ['cobrar', 'atendiendo', 'pendiente'].includes(x.estado));
      if (tu) {
        const total = serv(tu.serv).precio;
        const monto = t.includes('mitad') ? total / 2 : numero(t) ? Math.min(numero(t), total) : /fio|fiado|no pago/.test(t) ? 0 : total;
        const medio = t.includes('transfer') ? 'Transferencia' : t.includes('tarjeta') ? 'Tarjeta' : /\bqr\b/.test(t) ? 'QR' : 'Efectivo';
        return { dice: 'Esto queda así:', tipo: 'cobro', datos: { turno: tu.id, monto, medio, fiado: total - monto }, titulo: `${c.nombre}, ${serv(tu.serv).nombre}`, filas: [['Turno', 'Hecho'], ['Cobrado', `${plata(monto)} en ${medio.toLowerCase()}`], total - monto && ['Queda fiado', plata(total - monto)]].filter(Boolean) };
      }
      if (f) return { dice: 'Cobro el fiado que tenía:', tipo: 'pagar', datos: { id: f.id }, titulo: `Fiado de ${c.nombre}`, filas: [['Entra', plata(f.monto)], ['Queda debiendo', plata(0)]] };
      return { dice: `${c.nombre} no tiene nada pendiente hoy.` };
    }
    return { dice: 'Todavía no entiendo eso en esta prueba. Probá con una de las frases de abajo.' };
  }

  function pedir(texto) {
    if (!texto?.trim()) return;
    const r = entender(texto);
    const S = s();
    S.chat.push({ de: 'yo', texto: texto.trim() });
    const id = `p${++S.n}`;
    if (r.tipo) S.props[id] = { ...r, estado: 'espera' };
    S.chat.push({ de: 'milo', texto: r.dice, prop: r.tipo ? id : null });
    B.pintar();
    document.dispatchEvent(new CustomEvent('bt:milo'));
  }
  ACC.descartar = (id) => { s().props[id].estado = 'no'; B.pintar(); };
  // La tarjeta se marca "hecha" después de aplicar: así Deshacer la deja otra vez para aprobar.
  ACC.aprobar = (id) => {
    const p = s().props[id];
    if (!p || p.estado !== 'espera') return;
    op[p.tipo](p.datos, 'Milo, aprobado por Juan');
    s().props[id].estado = 'hecha';
    B.pintar();
  };

  const tarjeta = (id) => {
    const p = s().props[id];
    if (!p) return '';
    return `<div class="tarjeta ${p.estado !== 'espera' ? 'hecha' : ''}"><h4>${esc(p.titulo)}</h4><ul>${p.filas.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('')}</ul><footer>${p.estado === 'espera' ? `${btn(p.boton || 'Aprobar', `aprobar:${id}`, 'p', 'check')}${btn('Descartar', `descartar:${id}`, 'q')}` : `<span class="tag ${p.estado === 'hecha' ? 'ok' : ''}">${p.estado === 'hecha' ? 'Hecho' : 'Descartado'}</span>`}</footer></div>`;
  };
  const FRASES = ['Bruno pagó la mitad y el resto lo debe', 'Gasté 3500 en café', '¿Quién me debe?', 'Turno para Paula mañana a las 12 con Sofi', 'Recordale a Diego lo que debe', '¿Qué huecos quedan hoy?'];
  const charla = (saludo = 'Contame qué pasó y lo dejo anotado. Vos aprobás.') => `<div class="charla" aria-live="polite"><div class="msg milo-dice">${esc(saludo)}</div>${s().chat.map((m) => `<div class="msg ${m.de === 'yo' ? 'yo' : 'milo-dice'}">${esc(m.texto)}</div>${m.prop ? tarjeta(m.prop) : ''}`).join('')}</div>`;
  const sugerencias = (n = 4) => `<div class="sugerencias">${FRASES.slice(0, n).map((f) => `<button type="button" data-a="frase:${FRASES.indexOf(f)}">${esc(f)}</button>`).join('')}</div>`;
  const caja_ = (id = 'pedir', ej = 'Contale a Milo qué pasó') => `<form class="pedir" data-pedir>${B.milo(28)}<input id="${id}" name="t" data-guarda autocomplete="off" placeholder="${ej}" aria-label="${ej}"><button class="btn p ico" aria-label="Enviar">${ic('arrowUp', 20)}</button></form>`;
  ACC.frase = (i) => pedir(FRASES[i]);
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-pedir]')) return;
    e.preventDefault();
    const i = e.target.elements.t; const v = i.value; i.value = '';
    pedir(v);
  });

  // Panel flotante de Milo, para los diseños que no lo tienen siempre a la vista.
  let abierto = false;
  ACC.milo = () => { abierto = !abierto; B.pintar(); if (abierto) B.$('#pedirF')?.focus(); };
  const flotante = () => (abierto
    ? `<aside class="milo-panel" aria-label="Milo"><header>${B.milo(28)}<b>Milo</b>${btn('Cerrar', 'milo', 'q')}</header><div class="milo-panel-cuerpo" data-rollo="milo" data-fin>${charla()}${sugerencias(4)}</div>${caja_('pedirF', 'Contale qué pasó')}</aside>`
    : `<button type="button" class="milo-boton" data-a="milo">${B.milo(36)}<span>Pedirle a Milo</span></button>`);
  const abrirPanel = () => { abierto = true; B.pintar(); };

  Object.assign(B, { flotante, abrirPanel, pendientes, pedir, charla, sugerencias, tarjeta, cajaMilo: caja_, FRASES });
})();
