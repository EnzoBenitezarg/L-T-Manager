// Pantallas propias de la mesa: Hoy, Agenda con arrastre, Cobrar y vender, Clientes, Stock, Números y Milo.
(() => {
  const B = window.BT;
  const { esc, plata, hora, plural, llano, ic, btn, mas, uno, cli, serv, prof, deDia, suma, caja, deuda, DIAS, ACC, P, fila, bloque, lista, cifras, filaTurno } = B;
  const s = () => B.S;

  // ── Hoy: como el panel real. Lo urgente, la plata y lo que sigue ──
  let porque = null, todas = false;
  ACC.porque = (id) => { porque = porque === id ? null : id; B.pintar(); };
  ACC.todas = () => { todas = !todas; B.pintar(); };
  P.hoy = () => {
    const c = caja(); const pend = B.pendientes(); const quedan = deDia().filter((t) => !['cobrado', 'falto'].includes(t.estado));
    const sem = s().semana.map(([d, v]) => [d, d === 'jue' ? c.entro : v]); const max = Math.max(...sem.map((x) => x[1]), 1);
    return `<div class="pant">
      <section><header class="seccion-t"><h3>Para resolver hoy</h3>${pend.length > 3 ? btn(todas ? 'Ver menos' : `Ver las ${pend.length}`, 'todas', 'q') : ''}</header>
      <div class="bloque">${lista(todas ? pend : pend.slice(0, 3), (x) => `${fila(`<span class="icono-r">${ic(x.area === 'cobros' ? 'cash' : x.area === 'stock' ? 'package' : x.area === 'agenda' ? 'calendar' : 'wallet')}</span>`, esc(x.titulo), esc(x.detalle), `${x.monto ? `<span class="monto">${x.monto}</span>` : ''}${btn(x.boton, x.accion, 'p')}${btn('Ahora no', `despues:${x.id}`, 'q')}<button type="button" class="btn ico" data-a="porque:${x.id}" aria-label="Por qué aparece" aria-expanded="${porque === x.id}">${ic('info')}</button>`)}${porque === x.id ? `<p class="porque">${B.milo(22)} ${esc(x.porque)}</p>` : ''}`, 'Todo al día.')}</div></section>
      <section class="plata-hoy"><button type="button" class="grande" data-a="ir:caja:movimientos"><small>Entró hoy</small><b class="num">${plata(c.entro)}</b></button>
        <button type="button" data-a="ir:caja:cobrar"><small>Falta cobrar</small><b class="num">${plata(c.falta)}</b></button>
        <button type="button" data-a="ir:agenda"><small>Por atender</small><b class="num">${quedan.length}</b></button>
        <button type="button" data-a="ir:caja:fiado"><small>Te deben</small><b class="num">${plata(c.fiado)}</b></button></section>
      <div class="dos-col"><section><header class="seccion-t"><h3>Próximos turnos</h3>${btn('Ver agenda', 'ir:agenda', 'q')}</header><div class="bloque">${lista(quedan.slice(0, 5), filaTurno, 'No queda nadie por hoy.')}</div></section>
      <section><header class="seccion-t"><h3>Plata que entró</h3>${btn('Ver números', 'ir:numeros', 'q')}</header><div class="bloque"><div class="columnas-g">${sem.map(([d, v]) => `<div data-tip="${d}: ${plata(v)}" tabindex="0"><b class="num">${Math.round(v / 1000)}k</b><i style="height:${(v / max) * 100}%"></i><span>${d}</span></div>`).join('')}</div></div></section></div>
    </div>`;
  };

  // ── Agenda: lista del día (como la real) o columnas por persona ──
  let dia = 0, modo = 'lista';
  ACC.diaM = (d) => { dia = Number(d); B.pintar(); };
  ACC.modoM = (m) => { modo = m; B.pintar(); };
  const tarjetaTurno = (t) => `<article class="turno-t ${t.estado}"><time>${hora(t.ini)}</time><div class="grow"><b>${esc(cli(t.cli).nombre)}</b> ${B.estado(t)}<small>${esc(serv(t.serv).nombre)}, ${plata(serv(t.serv).precio)}, ${serv(t.serv).dur} min, con ${esc(prof(t.prof).nombre)}</small></div>${t.estado === 'cobrado' || t.dia ? '' : B.paso(t)}${mas('turno', t.id, cli(t.cli).nombre)}</article>`;
  const listaDia = () => {
    const l = deDia(dia);
    const libres = s().equipo.map((e) => [e, B.libres(e.id, 30, dia)[0]]).filter(([, m]) => m !== undefined);
    const tramo = (t, f) => { const x = l.filter(f); return x.length ? `<h3 class="tramo">${t} <small>${plural(x.length, 'turno', 'turnos')}</small></h3>${x.map(tarjetaTurno).join('')}` : ''; };
    return `<div class="libres"><span>Primer lugar libre</span>${libres.map(([e, m]) => btn(`${e.nombre} ${hora(m)}`, `turno:${e.id}:${m}:${dia}`)).join('') || '<span>No quedan</span>'}</div>
      ${tramo('Mañana', (t) => t.ini < 780)}${tramo('Tarde', (t) => t.ini >= 780)}${l.length ? '' : '<p class="vacio">No hay turnos este día.</p>'}`;
  };
  P.agenda = () => `<div class="pant agenda-vista">
    <div class="pant-cab"><div class="segmento">${[['lista', 'Lista'], ['columnas', 'Por persona']].map(([k, t]) => `<button type="button" data-a="modoM:${k}" aria-pressed="${modo === k}">${t}</button>`).join('')}</div><div class="acciones">${btn('Bloquear horario', 'bloquear', 'q', 'lock')}${btn('Dar turno', 'turno', 'p', 'plus')}</div></div>
    <div class="chips">${DIAS.slice(0, 4).map((n, i) => btn(n, `diaM:${i}`, i === dia ? 'p' : '')).join('')}</div>
    ${modo === 'columnas' ? `<div class="bloque cal">${B.columnas(dia)}</div>` : listaDia()}
    ${s().espera.length ? bloque('En espera', s().espera.map((e) => fila(ic('clock'), esc(cli(e.cli).nombre), `${serv(e.serv).nombre}. ${esc(e.cuando)}`, btn('Dar turno', `deEspera:${e.id}`))).join('')) : ''}
  </div>`;
  addEventListener('pointerdown', (e) => {
    const ev = e.target.closest?.('.agenda .ev:not(.bloqueo)');
    if (!ev || e.button || e.pointerType === 'touch') return;
    const id = Number(ev.dataset.a.split(':')[2]); const t = uno('turnos', id);
    if (!t || t.estado === 'cobrado') return;
    const agenda = ev.closest('.agenda'); const cols = [...agenda.querySelectorAll('.col')];
    const paso = parseFloat(getComputedStyle(agenda.querySelector('.horas span')).height) || 34;
    const x0 = e.clientX, y0 = e.clientY; const agarre = y0 - ev.getBoundingClientRect().top; let movio = false, destino = null;
    const mover = (m) => {
      if (!movio && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
      movio = true; ev.classList.add('volando-ev');
      ev.style.transform = `translate(${m.clientX - x0}px, ${m.clientY - y0}px)`;
      const i = cols.findIndex((c) => { const r = c.getBoundingClientRect(); return m.clientX >= r.left && m.clientX <= r.right; });
      if (i < 0) { destino = null; return; }
      const slot = Math.round((m.clientY - agarre - cols[i].getBoundingClientRect().top) / paso);
      destino = { prof: s().equipo[i].id, ini: 540 + Math.max(0, slot) * 30 };
    };
    const soltar = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar);
      if (!movio) return;
      ev.classList.remove('volando-ev'); ev.style.transform = '';
      addEventListener('click', (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true });
      if (!destino || (destino.prof === t.prof && destino.ini === t.ini)) return;
      if (!B.libres(destino.prof, serv(t.serv).dur, dia, t.id).includes(destino.ini)) return B.toast(`${prof(destino.prof).nombre} no tiene libre a las ${hora(destino.ini)}`);
      B.hacer(`${cli(t.cli).nombre} pasó a las ${hora(destino.ini)} con ${prof(destino.prof).nombre}`, (S) => Object.assign(S.turnos.find((x) => x.id === id), destino));
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar);
  });

  // ── Caja: como la real. Elegís con qué pagan y cobrás de un toque ──
  const cajaBase = P.caja;
  let medio = 'Efectivo';
  ACC.medio = (m) => { medio = m; B.pintar(); };
  ACC.cobrarYa = (id) => {
    const t = uno('turnos', id);
    if (t.estado !== 'cobrado') B.op.cobro({ turno: t.id, monto: serv(t.serv).precio, medio });
  };
  B.MENUS.porCobrar = (id) => [['Descuento, una parte o fiado', `cobro:${id}`, 'receipt'], ['Ver ficha', `ficha:${uno('turnos', id).cli}`, 'user']];
  const cabCaja = () => { const c = caja(); return `<div class="caja-cab">${[['Entró', c.entro], ['Salió', c.salio], ['En el cajón', c.cajon]].map(([t, v]) => `<div><small>${t}</small><b class="num">${plata(v)}</b></div>`).join('')}${btn(s().abierta ? 'Cerrar caja' : 'Abrir caja', s().abierta ? 'cerrarCaja' : 'abrirCaja', '', 'lock')}</div>`; };
  P.caja = (arg) => {
    const v = arg || 'cobrar';
    if (v !== 'cobrar') {
      const t = document.createElement('template'); t.innerHTML = cajaBase(v);
      return `<div class="pant">${cabCaja()}${[...t.content.querySelectorAll('section.bloque')].map((x) => x.outerHTML).join('')}</div>`;
    }
    const l = B.porCobrar();
    return `<div class="pant">${cabCaja()}
      <header class="seccion-t"><h3>Para cobrar: ${plural(l.length, 'turno', 'turnos')}</h3>${btn('Vino sin turno', 'ir:mostrador')}</header>
      <div class="cobrar-con"><span>Cobrar con</span><div class="segmento">${['Efectivo', 'Transferencia', 'Tarjeta', 'QR'].map((m) => `<button type="button" data-a="medio:${m}" aria-pressed="${m === medio}">${m}</button>`).join('')}</div></div>
      <div class="bloque">${lista(l, (t) => fila('', esc(cli(t.cli).nombre), `${esc(serv(t.serv).nombre)}, ${hora(t.ini)}`, `<span class="monto">${plata(serv(t.serv).precio)}</span>${btn('Cobrar', `cobrarYa:${t.id}`, 'p')}${mas('porCobrar', t.id, cli(t.cli).nombre)}`), 'Todo cobrado.')}</div></div>`;
  };

  // ── Negocio: la portada de la app real, agrupada y explicada ──
  P.negocio = () => {
    const bajos = s().productos.filter((p) => p.stock < p.min).length;
    const G = [
      ['Lo que vendés', [['servicios', 'Servicios', `${s().servicios.length} en tu lista`], ['stock', 'Productos y compras', bajos ? `<b class="aviso-t">${bajos} para reponer</b>` : `${s().productos.length} en tu lista`], ['presupuestos', 'Presupuestos', 'Cotizaciones para tus clientes']]],
      ['Cómo te va', [['numeros', 'Números', 'Cuánto entró, qué días rinden más y comisiones']]],
      ['Cómo te ven', [['pagina', 'Tu página', 'Lo que ve la gente cuando reserva']]],
      ['Cómo funciona', [['ajustes', 'Ajustes', 'Tu local, el equipo, las reglas y los horarios'], ['historial', 'Historial', 'Quién hizo qué']]],
    ];
    return `<div class="pant portada">${G.map(([t, l]) => `<section><h3>${t}</h3><div class="bloque">${l.map(([p, n, d]) => `<button type="button" class="puerta" data-a="ir:${p}"><span><b>${n}</b><small>${d}</small></span>${ic('chevronRight')}</button>`).join('')}</div></section>`).join('')}</div>`;
  };

  // ── Cobrar y vender (mostrador) ───────────────────────────────
  let ticket = { turno: null, items: [] };
  const total = () => suma(ticket.items, (i) => i.precio);
  ACC.sumar = (tipo, id) => { const x = uno(tipo === 's' ? 'servicios' : 'productos', id); if (tipo === 'p' && ticket.items.filter((i) => i.tipo === 'p' && i.id === x.id).length >= x.stock) return B.toast(`Solo quedan ${x.stock} de ${x.nombre}`); ticket.items.push({ tipo, id: x.id, nombre: x.nombre, precio: x.precio }); B.pintar(); };
  ACC.sacar = (i) => { ticket.items.splice(Number(i), 1); if (!ticket.items.length) ticket.turno = null; B.pintar(); };
  ACC.vaciar = () => { ticket = { turno: null, items: [] }; B.pintar(); };
  ACC.alTicket = (id) => { const t = uno('turnos', id); const v = serv(t.serv); ticket = { turno: t.id, items: [{ tipo: 's', id: v.id, nombre: v.nombre, precio: v.precio }] }; B.pintar(); };
  ACC.pagarTicket = (medio) => {
    if (!ticket.items.length) return B.toast('La cuenta está vacía');
    const t = ticket;
    if (t.turno && uno('turnos', t.turno).estado === 'cobrado') { ticket = { turno: null, items: [] }; B.pintar(); return B.toast('Ese turno ya estaba cobrado'); }
    const n = total(); const quien = t.turno ? cli(uno('turnos', t.turno).cli).nombre : 'Mostrador';
    ticket = { turno: null, items: [] };
    B.hacer(medio === 'Fiado' ? `Fiado de ${plata(n)} a ${quien}` : `Cobrado ${plata(n)} a ${quien}`, (S) => {
      const tu = t.turno && S.turnos.find((x) => x.id === t.turno);
      if (tu) tu.estado = 'cobrado';
      t.items.filter((i) => i.tipo === 'p').forEach((i) => { S.productos.find((p) => p.id === i.id).stock -= 1; });
      if (medio === 'Fiado') S.fiados.push({ id: ++S.n, cli: tu.cli, monto: n, dias: 0 });
      else S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'entra', texto: `${t.items.map((i) => i.nombre).join(' + ')}, ${quien}`, monto: n, medio, prof: tu?.prof });
    });
  };
  P.mostrador = () => `<div class="mostrador"><div class="teclado">
      ${B.porCobrar().length ? `<h3>Falta cobrar</h3><div class="chips">${B.porCobrar().map((t) => btn(`${cli(t.cli).nombre}, ${plata(serv(t.serv).precio)}`, `alTicket:${t.id}`, ticket.turno === t.id ? 'p' : '')).join('')}</div>` : ''}
      <h3>Servicios</h3><div class="teclas">${s().servicios.map((v) => `<button type="button" data-a="sumar:s:${v.id}">${esc(v.nombre)}<b>${plata(v.precio)}</b></button>`).join('')}</div>
      <h3>Productos</h3><div class="teclas">${s().productos.filter((p) => p.stock > 0).map((p) => `<button type="button" class="prod" data-a="sumar:p:${p.id}">${esc(p.nombre)}<small>Quedan ${p.stock}</small><b>${plata(p.precio)}</b></button>`).join('')}</div></div>
    <aside class="ticket ${ticket.items.length ? 'con-cosas' : ''}" aria-label="Cuenta"><header><h3>${ticket.turno ? esc(cli(uno('turnos', ticket.turno).cli).nombre) : 'Cuenta'}</h3>${ticket.items.length ? btn('Vaciar', 'vaciar', 'q') : ''}</header>
      <div class="items">${lista(ticket.items.map((x, i) => [x, i]), ([x, i]) => fila('', esc(x.nombre), '', `<span class="monto">${plata(x.precio)}</span>${btn('Quitar', `sacar:${i}`, 'q')}`), 'Tocá un servicio, un producto o alguien de "Falta cobrar".')}</div>
      <div class="pie-ticket"><div class="suma"><span>Total</span><b class="num">${plata(total())}</b></div><div class="medios">${['Efectivo', 'Transferencia', 'QR', 'Tarjeta'].map((m) => btn(m, `pagarTicket:${m}`, 'p')).join('')}</div>${ticket.turno ? btn('Queda fiado', 'pagarTicket:Fiado', 'ancho') : ''}</div></aside></div>`;

  // ── Clientes: lista y ficha juntas ────────────────────────────
  let filtro = '';
  P.clientes = (arg) => {
    const c = arg ? uno('clientes', arg) : null;
    const ls = s().clientes.filter((x) => llano(x.nombre).includes(llano(filtro)));
    const turnos = c ? s().turnos.filter((t) => t.cli === c.id && t.estado !== 'cancelado') : [];
    return `<div class="maestro ${c ? 'con-ficha' : ''}"><div class="pant">
      <div class="pant-cab"><input class="entrada" id="filtroCli" data-guarda value="${esc(filtro)}" placeholder="Buscar por nombre" aria-label="Buscar cliente">${btn('Sumar', 'cliente', 'p', 'plus')}</div>
      <section class="bloque">${lista(ls, (x) => `<div class="fila ${c?.id === x.id ? 'sel' : ''}"><button type="button" class="grow plano" data-a="ir:clientes:${x.id}"><b>${esc(x.nombre)}</b><small>${plural(x.visitas, 'visita', 'visitas')}${x.dias > 20 ? `. No viene hace ${x.dias} días` : ''}</small></button>${deuda(x.id) ? `<span class="tag mal">${plata(deuda(x.id))}</span>` : ''}${mas('cliente', x.id, x.nombre)}</div>`, 'No hay nadie con ese nombre.')}</section></div>
      ${c ? `<div class="pant ficha">${btn('Volver a la lista', 'ir:clientes:0', 'q volver', 'arrowLeft')}<div><h1>${esc(c.nombre)}</h1><p class="nota">${esc(c.tel || 'Sin celular')}</p></div>${c.nota ? `<p class="tag ojo">${esc(c.nota)}</p>` : ''}
        ${cifras([['Visitas', c.visitas], ['Debe', plata(deuda(c.id))], ['Sellos', `${c.sellos} de ${s().reglas.sellosPremio}`]])}
        <div class="acciones">${btn('Dar turno', `turnoCli:${c.id}`, 'p', 'calendar')}${btn('Mensaje', `wa:${c.id}:${deuda(c.id) ? 3 : 2}`, '', 'whatsapp')}${btn('Editar', `editarCli:${c.id}`, '', 'edit')}</div>
        ${bloque('Turnos', lista(turnos, (t) => fila(`<span class="cuando">${hora(t.ini)}</span>`, serv(t.serv).nombre, `${DIAS[t.dia]} con ${prof(t.prof).nombre}`, B.estado(t)), 'Sin turnos cargados.'))}</div>` : '<div class="pant ficha vacia"><p class="nota">Elegí un cliente para ver su ficha.</p></div>'}</div>`;
  };
  addEventListener('input', (e) => { if (e.target.id === 'filtroCli') { filtro = e.target.value; B.pintar(); } });

  P.stock = () => `<div class="pant">
    <div class="pant-cab"><p class="nota">${plural(s().productos.filter((p) => p.stock < p.min).length, 'producto', 'productos')} por debajo del mínimo</p><div class="acciones">${btn('Cargar compra', 'compra', '', 'download')}${btn('Producto', 'producto', 'p', 'plus')}</div></div>
    <section class="bloque">${s().productos.map((p) => `<div class="fila"><div class="grow"><b>${esc(p.nombre)}</b><small>${plata(p.precio)}, cuesta ${plata(p.costo)}</small><i class="nivel ${p.stock < p.min ? 'bajo' : ''}" data-tip="Hay ${p.stock}, el mínimo es ${p.min}"><i style="width:${Math.min(100, (p.stock / (p.min * 3)) * 100)}%"></i></i></div><span class="tag ${p.stock < p.min ? 'mal' : ''}">${p.stock < p.min ? 'Quedan' : 'Hay'} ${p.stock}</span>${btn('Editar', `producto:${p.id}`)}</div>`).join('')}</section>
    ${bloque('Compras', lista(s().compras, (c) => fila(ic('package'), esc(c.detalle), `${esc(c.prov)}. ${c.dia}`, `<span class="monto">${plata(c.total)}</span>`), 'Sin compras cargadas.'))}</div>`;

  // ── Números: los mismos temas que la app real (datos de ejemplo) ──
  let rango = 14, tabla = false;
  ACC.rango = (n) => { rango = Number(n); B.pintar(); };
  ACC.tabla = () => { tabla = !tabla; B.pintar(); };
  const azar = (i) => { const x = Math.sin(i * 91.7 + 13) * 43758.5453; return x - Math.floor(x); };
  const historia = Array.from({ length: 60 }, (_, k) => {
    const d = new Date(2026, 11, 17 - (59 - k)); const sem = d.getDay();
    const f = sem === 0 ? 0 : sem === 6 ? 1.6 : sem === 5 ? 1.15 : .8;
    return { d, entro: Math.round((f * (42000 + azar(k) * 34000)) / 500) * 500, salio: sem === 0 ? 0 : Math.round((3000 + azar(k + 7) * 14000 + (d.getDate() === 5 ? 280000 / 6 : 0)) / 500) * 500 };
  });
  const fecha = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
  const corto = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} M` : `${Math.round(v / 1000)} mil`);
  const barrasH = (datos, fmt) => { const m = Math.max(...datos.map((d) => d[1]), 1); return `<div class="barras-h">${datos.map(([n, v]) => `<div data-tip="${esc(n)}: ${fmt(v)}" tabindex="0"><span>${esc(n)}</span><i><i style="width:${(v / m) * 100}%"></i></i><b class="num">${fmt(v)}</b></div>`).join('')}</div>`; };
  const columnasG = (datos, fmt, rotulo = (v) => corto(v).replace(' mil', 'k')) => { const m = Math.max(...datos.map((d) => d[1]), 1); return `<div class="columnas-g">${datos.map(([n, v]) => `<div data-tip="${n}: ${fmt(v)}" tabindex="0"><b class="num">${rotulo(v)}</b><i style="height:${(v / m) * 100}%"></i><span>${n}</span></div>`).join('')}</div>`; };
  P.numeros = () => {
    const h = historia.map((x, i) => (i === 59 ? { ...x, entro: caja().entro, salio: caja().salio } : x));
    const ahora = h.slice(-rango); const antes = h.slice(-rango * 2, -rango);
    const e = suma(ahora, (x) => x.entro), sa = suma(ahora, (x) => x.salio), eA = suma(antes, (x) => x.entro);
    const dif = eA ? Math.round(((e - eA) / eA) * 100) : 0;
    const max = Math.max(...ahora.map((x) => Math.max(x.entro, x.salio)), 1);
    const mejor = ahora.reduce((a, b) => (b.entro > a.entro ? b : a));
    const escala = rango / 7;
    const servicios = [['Corte', 78], ['Corte y barba', 41], ['Barba', 22], ['Color', 9], ['Combo padre e hijo', 7]].map(([n, v]) => [n, Math.round(v * escala * .6)]);
    const medios = ['Efectivo', 'Transferencia', 'QR', 'Tarjeta'].map((m, i) => [m, Math.round((e * [.46, .29, .15, .1][i]) / 100) * 100]);
    const horas = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]; const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const calor = (i, j) => Math.round(Math.min(1, (azar(i * 13 + j) * .5) + (j >= 7 ? .3 : j <= 1 ? 0 : .15) + (i === 5 ? .3 : 0)) * 8);
    return `<div class="pant numeros">
      <div class="pant-cab"><div class="chips">${[7, 14, 30].map((n) => btn(`${n} días`, `rango:${n}`, n === rango ? 'p' : '')).join('')}</div>${btn(tabla ? 'Ver gráfico' : 'Ver tabla', 'tabla', 'q')}</div>
      <p class="resumen">En estos ${rango} días entraron <b>${plata(e)}</b>, ${Math.abs(dif)}% ${dif >= 0 ? 'más' : 'menos'} que en los ${rango} anteriores. El mejor día fue el ${fecha(mejor.d)} con ${plata(mejor.entro)}.</p>
      ${cifras([['Entró', plata(e)], ['Salió', plata(sa)], ['Quedó', plata(e - sa)], ['Comparado', `<span class="${dif >= 0 ? 'sube' : 'baja'}">${ic(dif >= 0 ? 'trendingUp' : 'trendingDown', 20)} ${dif > 0 ? '+' : ''}${dif}%</span>`]])}
      <section class="bloque ancho"><header><h3>Entró y salió por día</h3><div class="leyenda"><span><i class="s1"></i>Entró</span><span><i class="s2"></i>Salió</span></div></header>
        ${tabla ? `<div class="tabla"><table><thead><tr><th>Día</th><th>Entró</th><th>Salió</th></tr></thead><tbody>${[...ahora].reverse().map((x) => `<tr><td>${fecha(x.d)}</td><td>${plata(x.entro)}</td><td>${plata(x.salio)}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="dos-series">${ahora.map((x, i) => `<div data-tip="${fecha(x.d)}: entró ${plata(x.entro)}, salió ${plata(x.salio)}" tabindex="0"><p><i class="s1" style="height:${(x.entro / max) * 100}%"></i><i class="s2" style="height:${(x.salio / max) * 100}%"></i></p><span>${i % Math.ceil(rango / 7) === 0 ? fecha(x.d) : ''}</span></div>`).join('')}</div>`}</section>
      ${bloque('Lo que más se vende', barrasH(servicios, (v) => `${v}`))}
      ${bloque('Cómo te pagan', barrasH(medios, plata))}
      <section class="bloque ancho"><header><h3>Cuándo se llena</h3><span class="nota">Más oscuro, más turnos</span></header><div class="calor" style="--n:${horas.length}"><span></span>${horas.map((x) => `<span>${x}</span>`).join('')}${dias.map((d, i) => `<span>${d}</span>${horas.map((x, j) => `<i style="--v:${calor(i, j)}" data-tip="${d} ${x}:00, ${calor(i, j)} turnos en promedio" tabindex="0"></i>`).join('')}`).join('')}</div></section>
      ${bloque('Entradas por mes', columnasG([['Jul', 1120000], ['Ago', 1240000], ['Sep', 1190000], ['Oct', 1380000], ['Nov', 1510000], ['Dic', suma(h.slice(-17), (x) => x.entro)]], plata))}
      ${bloque('Clientes nuevos', columnasG([['Jul', 9], ['Ago', 12], ['Sep', 8], ['Oct', 15], ['Nov', 14], ['Dic', s().clientes.filter((x) => x.visitas <= 1).length]], (v) => `${v}`, (v) => v))}
      ${bloque('Comisiones por pagar', B.comisiones().map((m) => fila(ic('user'), esc(m.nombre), `${m.com}% de ${plata(m.hecho)}`, `<span class="monto">${plata(m.debe)}</span>${m.debe ? btn('Pagar', `comision:${m.id}`) : ''}`)).join(''))}
      <p class="nota ancho">La historia anterior a hoy es inventada para la prueba. Hoy sí cuenta lo que cobres acá. Diciembre va hasta el 17.</p></div>`;
  };
  // ── Milo: charla, permisos y registro ─────────────────────────
  let solapa = 'charla';
  ACC.solapa = (x) => { solapa = x; B.pintar(); };
  const SUG = {
    hoy: ['¿Qué tengo que hacer?', 'Cerrá el día', '¿Quién me debe?'], agenda: ['¿Qué huecos quedan hoy?', 'Turno para Paula mañana a las 12 con Sofi', 'Bloqueá a Nico de 17 a 18'],
    mostrador: ['Bruno pagó la mitad y el resto lo debe', 'Vendí 1 cera mate'], caja: ['Gasté 3500 en café', 'Cerrá la caja', '¿Cuánto entró hoy?'],
    clientes: ['Ficha de Diego', 'Recordale a Diego lo que debe', 'Sumá a Ramiro Paz'], numeros: ['¿Cómo viene la semana?', 'Subí todos los precios 10%'],
    stock: ['¿Qué falta reponer?', 'Llegaron 6 ceras'], mensajes: ['Confirmá todos los de mañana', 'Recordale a Tomás'], servicios: ['Subí el corte a 10000', 'Subí todos los precios 10%'],
    pagina: ['Poné aviso: el 24 cerramos a las 16'], ajustes: ['Modo oscuro', 'Letra grande', 'Tope de fiado 25000'],
  };
  B.sugeridas = (id) => SUG[id] || SUG.hoy;
  const PERMISOS = [['Mirar', 'Preguntas y búsquedas', 'Lo hace solo'], ['Anotar', 'Clientes, turnos, gastos y stock', 'Un toque, se puede deshacer'], ['Plata', 'Cobros, ventas, fiado, precios y caja', 'Antes y después, un toque'], ['Delicado', 'Borrar, cancelar y cambios en lote', 'Lista completa y doble confirmación'], ['Nunca', 'Contraseñas, plan, borrar el negocio, mandar mensajes solo', 'No lo hace']];
  P.milo = () => {
    const cuerpo = solapa === 'permisos' ? `<section class="bloque">${PERMISOS.map(([n, q, c], i) => fila(`<span class="nivel-n n${i}">${i < 4 ? i + 1 : ic('lock', 16)}</span>`, `${n}: ${c}`, q)).join('')}</section>`
      : solapa === 'registro' ? `<section class="bloque">${s().historial.map((h) => fila(`<span class="cuando">${hora(h.hora)}</span>`, esc(h.que), esc(h.quien))).join('')}</section>`
        : `<div class="hilo" data-fin>${B.charla('Puedo manejar toda la app: turnos, caja, stock, precios, mensajes y hasta acomodar estas pantallas. Contame.')}</div>`;
    return `<div class="milo-vista"><nav class="pestanas">${[['charla', 'Charla'], ['permisos', 'Permisos'], ['registro', 'Registro']].map(([k, t]) => `<button type="button" data-a="solapa:${k}" ${k === solapa ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav>${cuerpo}
      ${solapa === 'charla' ? `<div class="sugerencias">${B.sugeridas(B.mesa?.paneles().filter((p) => !p.mini && p.id !== 'milo').sort((a, b) => b.usado - a.usado)[0]?.id).map((f) => `<button type="button" data-decir="${esc(f)}">${esc(f)}</button>`).join('')}</div>
      <form class="pedir" data-mesa>${B.milo(26)}<input id="pedirM" name="t" data-guarda autocomplete="off" placeholder="Contale qué pasó" aria-label="Contale a Milo qué pasó"><button class="btn p ico" aria-label="Enviar">${ic('arrowUp', 20)}</button></form>` : ''}</div>`;
  };
})();
