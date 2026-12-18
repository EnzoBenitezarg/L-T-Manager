// Pantallas y acciones que comparten las 10 propuestas. Cada diseño decide dónde ponerlas.
(() => {
  const B = window.BT;
  const { esc, plata, hora, plural, ic, btn, mas, uno, cli, serv, prof, deDia, suma, caja, comisiones, libres, deuda, DIAS, ACC, MENUS, P, form, hoja, hacer, clienteDe } = B;
  const s = () => B.S;

  const ESTADOS = { pendiente: ['Reservado', ''], atendiendo: ['Atendiendo', 'va'], cobrar: ['Falta cobrar', 'ojo'], cobrado: ['Cobrado', 'ok'], falto: ['No vino', 'mal'] };
  const estado = (t) => (t.estado === 'pendiente' && !t.conf ? '<span class="tag">Sin confirmar</span>' : `<span class="tag ${ESTADOS[t.estado]?.[1] || ''}">${ESTADOS[t.estado]?.[0] || t.estado}</span>`);
  const bloque = (titulo, cuerpo, acc = '') => `<section class="bloque"><header><h3>${titulo}</h3><div class="acciones">${acc}</div></header>${cuerpo}</section>`;
  const fila = (izq, titulo, sub = '', der = '') => `<div class="fila" data-t="${esc(`${titulo} ${sub}`.replace(/<[^>]*>/g, ''))}">${izq}<div class="grow"><b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}</div>${der}</div>`;
  const vacio = (t) => `<p class="vacio">${t}</p>`;
  const lista = (arr, f, nada) => (arr.length ? arr.map(f).join('') : vacio(nada));
  const cab = (titulo, acc = '') => `<div class="pant-cab"><h1>${titulo}</h1><div class="acciones">${acc}</div></div>`;
  const pant = (html) => `<div class="pant">${html}</div>`;
  const cifras = (l) => `<div class="cifras">${l.map(([t, v]) => `<div><span>${t}</span><b>${v}</b></div>`).join('')}</div>`;
  const pestanas = (p, l, activa) => `<nav class="pestanas">${l.map(([k, t]) => `<button type="button" data-a="ir:${p}:${k}" ${k === activa ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`;

  // Botón principal de un turno según en qué está.
  const paso = (t) => ({ pendiente: btn('Llegó', `avanzar:${t.id}`), atendiendo: btn('Terminó', `avanzar:${t.id}`), cobrar: btn('Cobrar', `cobro:${t.id}`, 'p') })[t.estado] || '';
  const filaTurno = (t) => fila(`<span class="cuando">${hora(t.ini)}</span>`, esc(cli(t.cli).nombre), `${esc(serv(t.serv).nombre)} con ${esc(prof(t.prof).nombre)}`, `${estado(t)}${paso(t)}${mas('turno', t.id, cli(t.cli).nombre)}`);

  // ── Agenda ────────────────────────────────────────────────────
  function columnas(dia = 0) {
    const y = (m) => `calc(${(m - 540) / 30} * var(--paso, 34px))`;
    const eq = s().equipo;
    return `<div class="agenda-scroll" data-rollo="agenda"><div class="agenda" style="--cols:${eq.length}"><div class="col-cab"></div>${eq.map((e) => `<div class="col-cab">${esc(e.nombre)}</div>`).join('')}
      <div class="horas">${Array.from({ length: 22 }, (_, i) => `<span>${i % 2 ? '' : hora(540 + i * 30)}</span>`).join('')}</div>
      ${eq.map((e) => `<div class="col">${libres(e.id, 30, dia).map((m) => `<button type="button" class="hueco" style="top:${y(m)};height:var(--paso,34px)" data-a="turno:${e.id}:${m}:${dia}">+ ${hora(m)}</button>`).join('')}
        ${s().bloqueos.filter((b) => b.prof === e.id && b.dia === dia).map((b) => `<div class="ev bloqueo" style="top:${y(b.ini)};height:calc(${y(b.fin - b.ini + 540)} - 2px)">${esc(b.motivo)}</div>`).join('')}
        ${deDia(dia).filter((t) => t.prof === e.id).map((t) => `<button type="button" class="ev ${t.estado}" style="top:${y(t.ini)};height:calc(${y(serv(t.serv).dur + 540)} - 2px)" data-a="menu:turno:${t.id}" title="${esc(`${hora(t.ini)} ${cli(t.cli).nombre}`)}"><b>${esc(cli(t.cli).nombre)}</b>${hora(t.ini)} ${esc(serv(t.serv).nombre)}</button>`).join('')}</div>`).join('')}
    </div></div>`;
  }
  P.agenda = (arg) => {
    const [vista, d = '0'] = String(arg || 'columnas').split('.');
    const dia = Number(d);
    const dias = `<div class="chips">${DIAS.slice(0, 4).map((n, i) => btn(n, `ir:agenda:${vista}.${i}`, i === dia ? 'p' : '')).join('')}</div>`;
    const cuerpo = vista === 'lista' ? bloque(DIAS[dia], lista(deDia(dia), filaTurno, 'No hay turnos este día.'))
      : `<div class="bloque">${columnas(dia)}</div>`;
    return pant(`${cab('Agenda', `${btn('Bloquear horario', 'bloquear', '', 'lock')}${btn('Dar turno', 'turno', 'p', 'plus')}`)}
      <div class="pant-cab">${dias}<div class="acciones">${btn('Columnas', `ir:agenda:columnas.${dia}`, vista === 'columnas' ? 'p' : '')}${btn('Lista', `ir:agenda:lista.${dia}`, vista === 'lista' ? 'p' : '')}</div></div>
      ${cuerpo}
      ${bloque('Lista de espera', lista(s().espera, (e) => fila(ic('clock'), esc(cli(e.cli).nombre), `${esc(serv(e.serv).nombre)}. ${esc(e.cuando)}`, btn('Dar turno', `deEspera:${e.id}`)), 'Nadie está esperando.'), btn('Anotar', 'espera', 'q', 'plus'))}`);
  };

  // ── Caja ──────────────────────────────────────────────────────
  P.caja = (arg) => {
    const v = arg || 'cobrar';
    const c = caja();
    let cuerpo = '';
    if (v === 'cobrar') cuerpo = bloque('Falta cobrar', lista(B.porCobrar(), (t) => fila(`<span class="cuando">${hora(t.ini)}</span>`, esc(cli(t.cli).nombre), esc(serv(t.serv).nombre), `<span class="monto">${plata(serv(t.serv).precio)}</span>${btn('Cobrar', `cobro:${t.id}`, 'p')}`), 'Todo cobrado. No queda nada pendiente.'), btn('Cobrar sin turno', 'vender', 'q'));
    if (v === 'fiado') cuerpo = bloque(`Te deben ${plata(c.fiado)}`, lista(s().fiados, (f) => fila(ic('user'), esc(cli(f.cli).nombre), `Hace ${plural(f.dias, 'día', 'días')}`, `<span class="monto">${plata(f.monto)}</span>${btn('Recordar', `wa:${f.cli}:3`, '', 'whatsapp')}${btn('Pagó', `pagar:${f.id}`, 'p')}`), 'Nadie te debe.'), btn('Anotar fiado', 'fiado', 'q', 'plus'));
    if (v === 'gastos') cuerpo = bloque('Gastos fijos del mes', lista(s().fijos, (g) => fila(ic('receipt'), esc(g.nombre), `Vence el ${g.dia}`, `<span class="monto">${plata(g.monto)}</span>${g.pago ? '<span class="tag ok">Pagado</span>' : btn('Pagar', `fijo:${g.id}`)}`), 'No cargaste gastos fijos.'), btn('Anotar gasto', 'gasto', 'q', 'plus'))
      + bloque('Gastos de hoy', lista(s().movs.filter((m) => m.tipo === 'sale'), (m) => fila(`<span class="cuando">${hora(m.hora)}</span>`, esc(m.texto), m.medio, `<span class="monto">${plata(-m.monto)}</span>`), 'Hoy no hubo gastos.'));
    if (v === 'movimientos') cuerpo = bloque('Movimientos de hoy', lista([...s().movs].sort((a, b) => b.hora - a.hora), (m) => fila(`<span class="cuando">${hora(m.hora)}</span>`, esc(m.texto), m.medio, `<span class="monto">${plata(m.tipo === 'sale' ? -m.monto : m.monto)}</span>`), 'Sin movimientos.'));
    return pant(`${cab('Caja', `${btn('Vender', 'vender', '', 'basket')}${btn(s().abierta ? 'Cerrar caja' : 'Abrir caja', s().abierta ? 'cerrarCaja' : 'abrirCaja', '', 'lock')}`)}
      ${cifras([['Entró hoy', plata(c.entro)], ['Salió', plata(c.salio)], ['En el cajón', plata(c.cajon)], ['Falta cobrar', plata(c.falta)], ['Te deben', plata(c.fiado)]])}
      ${pestanas('caja', [['cobrar', 'Cobrar'], ['fiado', 'Fiado'], ['gastos', 'Gastos'], ['movimientos', 'Movimientos']], v)}${cuerpo}`);
  };

  // ── Clientes y mensajes ───────────────────────────────────────
  const filaCliente = (c) => fila(ic('user'), esc(c.nombre), `${plural(c.visitas, 'visita', 'visitas')}${c.dias > 40 ? `. No viene hace ${c.dias} días` : ''}`, `${deuda(c.id) ? `<span class="tag mal">Debe ${plata(deuda(c.id))}</span>` : ''}${btn('Ver ficha', `ficha:${c.id}`)}${mas('cliente', c.id, c.nombre)}`);
  P.clientes = () => pant(`${cab('Clientes', btn('Sumar cliente', 'cliente', 'p', 'plus'))}
    <input class="entrada" id="buscaCli" data-guarda data-filtra="#listaCli" placeholder="Buscar por nombre" aria-label="Buscar cliente">
    <section class="bloque" id="listaCli">${s().clientes.map(filaCliente).join('')}<p class="vacio sin-nada" hidden>No hay nadie con ese nombre.</p></section>`);
  P.mensajes = () => pant(`${cab('Mensajes')}<p class="nota">Los mensajes salen de tu WhatsApp. Acá quedan listos para que los envíes.</p>
    ${bloque('Para mandar hoy', [...deDia(1).filter((t) => !t.conf).map((t) => fila(ic('calendar'), esc(cli(t.cli).nombre), `Confirmar el turno de mañana a las ${hora(t.ini)}`, btn('Preparar', `wa:${t.cli}:1`, '', 'whatsapp'))), ...s().clientes.filter((c) => c.dias > 40).map((c) => fila(ic('clock'), esc(c.nombre), `No viene hace ${c.dias} días`, btn('Preparar', `wa:${c.id}:2`, '', 'whatsapp')))].join('') || vacio('No hay nada para mandar.'))}
    ${bloque('Textos guardados', s().plantillas.map((p) => fila(ic('message'), esc(p.nombre), esc(p.texto), btn('Editar', `plantilla:${p.id}`))).join(''))}`);

  // ── Negocio ───────────────────────────────────────────────────
  P.servicios = () => pant(`${cab('Servicios', `${btn('Subir precios', 'subir', '', 'trendingUp')}${btn('Nuevo servicio', 'servicio', 'p', 'plus')}`)}<section class="bloque">${s().servicios.map((v) => fila(ic('scissors'), esc(v.nombre), `${v.dur} minutos`, `<span class="monto">${plata(v.precio)}</span>${btn('Editar', `servicio:${v.id}`)}`)).join('')}</section>`);
  P.productos = () => pant(`${cab('Productos', `${btn('Cargar compra', 'compra', '', 'download')}${btn('Nuevo producto', 'producto', 'p', 'plus')}`)}<section class="bloque">${s().productos.map((p) => fila(ic('package'), esc(p.nombre), `${plata(p.precio)}. Cuesta ${plata(p.costo)}`, `<span class="tag ${p.stock < p.min ? 'mal' : ''}">Quedan ${p.stock}</span>${btn('Editar', `producto:${p.id}`)}`)).join('')}</section>`);
  P.compras = () => pant(`${cab('Compras', btn('Cargar compra', 'compra', 'p', 'plus'))}<section class="bloque">${lista(s().compras, (c) => fila(ic('package'), esc(c.prov), `${esc(c.detalle)}. ${c.dia}`, `<span class="monto">${plata(c.total)}</span><span class="tag ok">${c.estado}</span>`), 'Todavía no cargaste compras.')}</section>`);
  P.presupuestos = () => pant(`${cab('Presupuestos', btn('Nuevo presupuesto', 'presupuesto', 'p', 'plus'))}<section class="bloque">${lista(s().presupuestos, (p) => fila(ic('fileText'), esc(cli(p.cli).nombre), esc(p.detalle), `<span class="monto">${plata(p.total)}</span><span class="tag ${p.estado === 'Aprobado' ? 'ok' : 'ojo'}">${p.estado}</span>${p.estado === 'Enviado' ? btn('Aprobó', `aprobarPre:${p.id}`) : ''}`), 'No hay presupuestos.')}</section>`);
  P.clases = () => pant(`${cab('Clases')}${s().clases.map((c) => bloque(`${esc(c.nombre)}, ${c.dia}`, c.anotados.map((id) => fila(ic('user'), esc(cli(id).nombre))).join(''), `<span class="tag">${c.anotados.length} de ${c.cupo}</span>${btn('Anotar', `anotar:${c.id}`, 'q', 'plus')}`)).join('')}
    ${bloque('Pases', s().abonos.map((a) => fila(ic('gift'), esc(cli(a.cli).nombre), a.nombre, `<span class="tag">${a.usados} de ${a.total}</span>${a.usados < a.total ? btn('Usar uno', `pase:${a.id}`) : ''}`)).join(''))}`);
  P.numeros = () => {
    const sem = s().semana.map(([d, v]) => [d, d === 'jue' ? caja().entro : v]);
    const max = Math.max(...sem.map((x) => x[1]), 1);
    return pant(`${cab('Cómo te va')}${cifras([['Esta semana', plata(suma(sem, (x) => x[1]))], ['Turnos de hoy', deDia().length], ['No vinieron', s().turnos.filter((t) => t.estado === 'falto').length], ['Clientes', s().clientes.length]])}
      ${bloque('Lo que entró por día', `<div class="barras">${sem.map(([d, v]) => `<div><span>${plata(v)}</span><i style="height:${(v / max) * 100}%"></i>${d}</div>`).join('')}</div>`)}
      ${bloque('Comisiones pendientes', comisiones().map((e) => fila(ic('user'), esc(e.nombre), `${e.com}% de ${plata(e.hecho)}`, `<span class="monto">${plata(e.debe)}</span>${e.debe ? btn('Pagar', `comision:${e.id}`) : ''}`)).join(''))}`);
  };
  P.pagina = () => {
    const l = s().local;
    return pant(`${cab('Tu página', `${btn('Copiar link', 'copiar', '', 'link')}${btn('Editar', 'editarPagina', 'p', 'edit')}`)}
      ${bloque('Así la ven tus clientes', `<div class="fila"><div class="grow"><h2>${esc(l.nombre)}</h2><small>${esc(l.frase)}. ${esc(l.direccion)}</small>${l.aviso ? `<p class="tag ojo">${esc(l.aviso)}</p>` : ''}</div></div>${s().servicios.filter((v) => v.activo).map((v) => fila(ic('scissors'), esc(v.nombre), `${v.dur} min`, `${l.mostrarPrecios ? `<span class="monto">${plata(v.precio)}</span>` : ''}${btn('Reservar', 'reservaCliente', 'p')}`)).join('')}`)}`);
  };
  P.ajustes = () => pant(`${cab('Ajustes')}
    ${bloque('Reglas', [['online', 'Reservas desde el link'], ['confirmar', 'Pedir confirmación el día anterior']].map(([k, t]) => fila(ic('settings'), t, '', btn(s().reglas[k] ? 'Activado' : 'Apagado', `regla:${k}`, s().reglas[k] ? 'p' : ''))).join('') + fila(ic('wallet'), 'Tope de fiado por cliente', plata(s().reglas.topeFiado), btn('Cambiar', 'tope')))}
    ${bloque('Equipo', s().equipo.map((e) => fila(ic('user'), esc(e.nombre), e.rol, e.plata ? '<span class="tag va">Ve la plata</span>' : '<span class="tag">No ve la plata</span>')).join(''))}
    ${bloque('Horarios', s().horarios.map((h, i) => fila(ic('clock'), h.dia, h.abre ? `${h.de} a ${h.a}` : 'Cerrado', btn(h.abre ? 'Cerrar' : 'Abrir', `horario:${i}`))).join(''))}
    ${bloque('Pantalla', fila(ic('eye'), 'Letra grande', 'Para leer a un brazo de distancia', btn(s().letra ? 'Activada' : 'Activar', 'letra', s().letra ? 'p' : '')) + fila(ic('moon'), 'Modo oscuro', '', btn('Cambiar', 'tema')))}`);
  P.historial = () => pant(`${cab('Historial')}<p class="nota">Quién hizo qué. Cada cambio queda anotado.</p><section class="bloque">${s().historial.map((h) => fila(`<span class="cuando">${hora(h.hora)}</span>`, esc(h.que), esc(h.quien))).join('')}</section>`);
  P.negocio = () => pant(`${cab('Negocio')}<section class="bloque">${[['servicios', 'Servicios', 'scissors'], ['productos', 'Productos', 'package'], ['compras', 'Compras', 'download'], ['presupuestos', 'Presupuestos', 'fileText'], ['clases', 'Clases y pases', 'users'], ['mensajes', 'Mensajes', 'message'], ['numeros', 'Números', 'trendingUp'], ['pagina', 'Tu página', 'store'], ['ajustes', 'Ajustes', 'settings'], ['historial', 'Historial', 'clock']].map(([p, t, i]) => fila(ic(i), t, '', btn('Abrir', `ir:${p}`))).join('')}</section>`);

  // ── Acciones ──────────────────────────────────────────────────
  const MEDIOS = [['Efectivo', 'Efectivo'], ['Transferencia', 'Transferencia'], ['Tarjeta', 'Tarjeta'], ['QR', 'QR']];
  const ops = (l) => l.map((x) => [x.id, x.nombre]);
  const horaDe = (t) => { const [h, m] = String(t).split(':'); return Number(h) * 60 + Number(m || 0); };

  // Cambia los datos. Las usan los formularios y también Milo.
  const op = {
    turno({ cliente, serv: sv, prof: pr, ini, dia = 0 }, quien) {
      hacer(`Turno de ${cliente} el ${DIAS[dia].toLowerCase()} a las ${hora(ini)}`, (S) => { const c = clienteDe(cliente, S); S.turnos.push({ id: ++S.n, cli: c.id, serv: Number(sv), prof: pr, ini: Number(ini), dia: Number(dia), estado: 'pendiente', conf: true }); }, quien);
    },
    cobro({ turno, monto, medio, fiado = 0, propina = 0 }, quien) {
      const t = uno('turnos', turno);
      hacer(`Cobrado ${plata(monto)} a ${cli(t.cli).nombre}${fiado ? `, ${plata(fiado)} fiado` : ''}`, (S) => {
        const x = S.turnos.find((y) => y.id === t.id); x.estado = 'cobrado';
        if (monto > 0) S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'entra', texto: `${serv(x.serv).nombre}, ${cli(x.cli).nombre}`, monto: Number(monto) + Number(propina), medio, prof: x.prof });
        if (fiado > 0) S.fiados.push({ id: ++S.n, cli: x.cli, monto: Number(fiado), dias: 0 });
      }, quien);
    },
    gasto({ texto, monto, medio = 'Efectivo' }, quien) {
      hacer(`Gasto de ${plata(monto)}: ${texto}`, (S) => S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'sale', texto, monto: Number(monto), medio }), quien);
    },
    pagar({ id, medio = 'Efectivo' }, quien) {
      const f = uno('fiados', id);
      hacer(`${cli(f.cli).nombre} pagó ${plata(f.monto)}`, (S) => { S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'entra', texto: `Fiado, ${cli(f.cli).nombre}`, monto: f.monto, medio }); S.fiados = S.fiados.filter((x) => x.id !== f.id); }, quien);
    },
    mensaje({ cliente, texto }, quien) {
      hacer(`Mensaje enviado a ${cli(cliente).nombre}`, (S) => S.mensajes.push({ cli: cliente, texto, hora: S.ahora }), quien);
    },
    compra({ producto, cant }, quien) {
      const p = uno('productos', producto);
      hacer(`Entraron ${cant} de ${p.nombre}`, (S) => { S.productos.find((x) => x.id === p.id).stock += Number(cant); S.compras.unshift({ id: ++S.n, prov: 'Distribuidora Norte', detalle: `${cant} ${p.nombre}`, total: p.costo * cant, dia: '17/12', estado: 'Recibida' }); }, quien);
    },
  };

  ACC.turno = (pr, ini, dia) => form({
    titulo: 'Dar un turno',
    valores: { serv: 1, prof: typeof pr === 'string' ? pr : 'juan', dia: typeof dia === 'string' ? dia : '0', ini: typeof ini === 'string' ? ini : '' },
    campos: (v) => [{ k: 'cliente', l: 'Cliente', tipo: 'cliente' }, { k: 'serv', l: 'Servicio', tipo: 'chips', ops: s().servicios.map((x) => [x.id, x.nombre]) }, { k: 'prof', l: 'Con quién', tipo: 'chips', ops: ops(s().equipo) }, { k: 'dia', l: 'Día', tipo: 'chips', ops: DIAS.slice(0, 4).map((d, i) => [i, d]) }, { k: 'ini', l: 'Horario libre', tipo: 'chips', ops: libres(v.prof, serv(v.serv).dur, Number(v.dia)).map((m) => [m, hora(m)]), vacio: 'No quedan horarios. Probá otro día.' }],
    boton: 'Guardar turno', listo: (v) => op.turno(v),
  });
  ACC.cobro = (id) => {
    const pend = B.porCobrar();
    const elegido = typeof id === 'string' ? id : pend[0]?.id;
    if (!elegido) return B.toast('No queda ningún turno para cobrar');
    const neto = (v) => { const t = uno('turnos', v.turno); return Math.round(serv(t.serv).precio * (1 - Number(v.desc || 0) / 100)); };
    form({
      titulo: 'Cobrar', valores: { turno: elegido, medio: 'Efectivo', desc: 0, como: 'todo' },
      campos: (v) => [{ k: 'turno', l: 'Turno', tipo: 'select', ops: [...new Set([uno('turnos', elegido), ...pend])].map((t) => [t.id, `${hora(t.ini)} ${cli(t.cli).nombre}, ${serv(t.serv).nombre}`]) }, { k: 'como', l: 'Paga', tipo: 'chips', ops: [['todo', 'Todo'], ['parte', 'Una parte'], ['fiado', 'Queda fiado']] }, v.como === 'parte' && { k: 'pago', l: 'Cuánto paga ahora', tipo: 'num', min: 1 }, v.como !== 'fiado' && { k: 'medio', l: 'Cómo paga', tipo: 'chips', ops: MEDIOS }, { k: 'desc', l: 'Descuento', tipo: 'chips', ops: [[0, 'Sin descuento'], [10, '10%'], [20, '20%']] }],
      total: (v) => `<small>Total</small>${plata(neto(v))}`,
      boton: (v) => (v.como === 'fiado' ? 'Anotar fiado' : 'Cobrar'),
      listo: (v) => { const n = neto(v); const monto = v.como === 'fiado' ? 0 : v.como === 'parte' ? Math.min(Number(v.pago), n) : n; op.cobro({ turno: v.turno, monto, medio: v.medio, fiado: n - monto }); },
    });
  };
  ACC.vender = () => form({
    titulo: 'Vender un producto', valores: { producto: 1, cant: 1, medio: 'Efectivo' },
    campos: [{ k: 'producto', l: 'Producto', tipo: 'chips', ops: s().productos.filter((p) => p.stock > 0).map((p) => [p.id, p.nombre]) }, { k: 'cant', l: 'Cantidad', tipo: 'num', min: 1 }, { k: 'medio', l: 'Cómo paga', tipo: 'chips', ops: MEDIOS }],
    total: (v) => plata(uno('productos', v.producto).precio * v.cant), boton: 'Vender',
    listo: (v) => { const p = uno('productos', v.producto); const n = Number(v.cant); if (n > p.stock) return B.toast(`Solo quedan ${p.stock} de ${p.nombre}`); hacer(`Vendido ${n} ${p.nombre}`, (S) => { S.productos.find((x) => x.id === p.id).stock -= n; S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'entra', texto: `${n} ${p.nombre}`, monto: p.precio * n, medio: v.medio }); }); },
  });
  ACC.gasto = () => form({ titulo: 'Anotar un gasto', valores: { medio: 'Efectivo' }, campos: [{ k: 'texto', l: 'En qué', ej: 'Café y yerba' }, { k: 'monto', l: 'Cuánto', tipo: 'num', min: 1 }, { k: 'medio', l: 'Cómo pagaste', tipo: 'chips', ops: MEDIOS }], boton: 'Anotar gasto', listo: (v) => op.gasto(v) });
  ACC.cliente = () => form({ titulo: 'Sumar un cliente', campos: [{ k: 'nombre', l: 'Nombre' }, { k: 'tel', l: 'Celular', tipo: 'tel', op: true }, { k: 'nota', l: 'Nota', tipo: 'area', op: true, filas: 2 }], boton: 'Guardar cliente', listo: (v) => hacer(`Cliente ${v.nombre} guardado`, (S) => { const c = clienteDe(v.nombre, S); c.tel = v.tel || ''; c.nota = v.nota || ''; }) });
  ACC.fiado = () => form({ titulo: 'Anotar fiado', campos: [{ k: 'cliente', l: 'Cliente', tipo: 'cliente' }, { k: 'monto', l: 'Cuánto', tipo: 'num', min: 1 }], boton: 'Anotar fiado', listo: (v) => hacer(`Fiado de ${plata(v.monto)} a ${v.cliente}`, (S) => S.fiados.push({ id: ++S.n, cli: clienteDe(v.cliente, S).id, monto: Number(v.monto), dias: 0 })) });
  ACC.pagar = (id) => form({ titulo: `Cobrar fiado de ${cli(uno('fiados', id).cli).nombre}`, valores: { medio: 'Efectivo' }, campos: [{ k: 'medio', l: 'Cómo paga', tipo: 'chips', ops: MEDIOS }], total: () => plata(uno('fiados', id).monto), boton: 'Cobrar fiado', listo: (v) => op.pagar({ id, medio: v.medio }) });
  ACC.fijo = (id) => { const g = uno('fijos', id); hacer(`Pagado ${g.nombre}, ${plata(g.monto)}`, (S) => { S.fijos.find((x) => x.id === g.id).pago = true; S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'sale', texto: g.nombre, monto: g.monto, medio: 'Transferencia' }); }); };
  ACC.cerrarCaja = () => form({ titulo: 'Cerrar la caja', campos: [{ k: 'contado', l: 'Contá el efectivo y anotalo', tipo: 'num' }], total: (v) => { const d = Number(v.contado || 0) - caja().cajon; return `<small>Debería haber ${plata(caja().cajon)}</small>${v.contado ? (d === 0 ? 'Cierra justo' : `${d > 0 ? 'Sobran' : 'Faltan'} ${plata(Math.abs(d))}`) : ''}`; }, boton: 'Cerrar caja', listo: () => hacer('Caja cerrada', (S) => { S.abierta = false; }) });
  ACC.abrirCaja = () => hacer('Caja abierta', (S) => { S.abierta = true; });
  ACC.avanzar = (id) => { const t = uno('turnos', id); const sig = t.estado === 'pendiente' ? 'atendiendo' : 'cobrar'; hacer(`${cli(t.cli).nombre}: ${sig === 'atendiendo' ? 'llegó' : 'terminó'}`, (S) => { S.turnos.find((x) => x.id === t.id).estado = sig; }); };
  ACC.confirmar = (id) => hacer('Turno confirmado', (S) => { S.turnos.find((x) => x.id === Number(id)).conf = true; });
  ACC.falto = (id) => hacer(`${cli(uno('turnos', id).cli).nombre} no vino`, (S) => { S.turnos.find((x) => x.id === Number(id)).estado = 'falto'; });
  ACC.cancelar = (id) => hacer('Turno cancelado', (S) => { S.turnos.find((x) => x.id === Number(id)).estado = 'cancelado'; });
  ACC.mover = (id) => { const t = uno('turnos', id); form({ titulo: `Mover turno de ${cli(t.cli).nombre}`, valores: { dia: t.dia, prof: t.prof }, campos: (v) => [{ k: 'prof', l: 'Con quién', tipo: 'chips', ops: ops(s().equipo) }, { k: 'dia', l: 'Día', tipo: 'chips', ops: DIAS.slice(0, 4).map((d, i) => [i, d]) }, { k: 'ini', l: 'Nuevo horario', tipo: 'chips', ops: libres(v.prof, serv(t.serv).dur, Number(v.dia), t.id).map((m) => [m, hora(m)]), vacio: 'No quedan horarios.' }], boton: 'Mover turno', listo: (v) => hacer(`Turno movido a las ${hora(v.ini)}`, (S) => Object.assign(S.turnos.find((x) => x.id === t.id), { prof: v.prof, dia: Number(v.dia), ini: Number(v.ini), estado: 'pendiente' })) }); };
  MENUS.turno = (id) => { const t = uno('turnos', id); return [t.estado === 'cobrar' && ['Cobrar', `cobro:${id}`, 'cash'], ['pendiente', 'atendiendo'].includes(t.estado) && [t.estado === 'pendiente' ? 'Llegó' : 'Terminó', `avanzar:${id}`, 'check'], !t.conf && ['Confirmar', `confirmar:${id}`, 'check'], ['Ver ficha', `ficha:${t.cli}`, 'user'], ['Mandar mensaje', `wa:${t.cli}:1`, 'whatsapp'], t.estado !== 'cobrado' && ['Mover', `mover:${id}`, 'calendar'], t.estado === 'pendiente' && ['No vino', `falto:${id}`, 'alert'], t.estado !== 'cobrado' && ['Cancelar turno', `cancelar:${id}`, 'x', true]]; };
  MENUS.cliente = (id) => [['Dar turno', `turnoCli:${id}`, 'calendar'], ['Mandar mensaje', `wa:${id}:2`, 'whatsapp'], ['Editar', `editarCli:${id}`, 'edit']];
  ACC.turnoCli = (id) => { ACC.turno(); const i = B.$('#f-cliente'); i.value = cli(id).nombre; i.dispatchEvent(new Event('input', { bubbles: true })); };
  ACC.editarCli = (id) => form({ titulo: 'Editar cliente', valores: { ...cli(id) }, campos: [{ k: 'nombre', l: 'Nombre' }, { k: 'tel', l: 'Celular', op: true }, { k: 'nota', l: 'Nota', tipo: 'area', op: true, filas: 2 }], boton: 'Guardar cambios', listo: (v) => hacer('Cliente actualizado', (S) => Object.assign(S.clientes.find((x) => x.id === Number(id)), { nombre: v.nombre, tel: v.tel, nota: v.nota })) });
  ACC.ficha = (id) => {
    const c = cli(id);
    const t = s().turnos.filter((x) => x.cli === c.id && x.estado !== 'cancelado');
    hoja(c.nombre, `<p class="nota">${esc(c.tel || 'Sin celular')}. ${plural(c.visitas, 'visita', 'visitas')}.</p>${c.nota ? `<p class="campo"><span class="tag ojo">${esc(c.nota)}</span></p>` : ''}
      <p class="campo">Tarjeta de sellos: <b>${c.sellos} de ${s().reglas.sellosPremio}</b></p>${deuda(c.id) ? `<p class="campo"><span class="tag mal">Debe ${plata(deuda(c.id))}</span></p>` : ''}
      <div class="campo bloque">${t.length ? t.map((x) => fila(`<span class="cuando">${hora(x.ini)}</span>`, serv(x.serv).nombre, DIAS[x.dia], estado(x))).join('') : vacio('Sin turnos cargados.')}</div>
      <div class="hoja-pie">${btn('Mensaje', `wa:${c.id}:2`, '', 'whatsapp')}${btn('Dar turno', `turnoCli:${c.id}`, 'p')}</div>`, 'derecha');
  };
  const rellenar = (texto, c) => { const t = s().turnos.find((x) => x.cli === c.id && x.estado === 'pendiente'); return texto.replace('{nombre}', c.nombre.split(' ')[0]).replace('{servicio}', t ? serv(t.serv).nombre.toLowerCase() : 'corte').replace('{hora}', t ? hora(t.ini) : '10:00').replace('{deuda}', plata(deuda(c.id))); };
  ACC.wa = (id, p) => { const c = cli(id); const pl = uno('plantillas', p); form({ titulo: `Mensaje a ${c.nombre}`, valores: { texto: rellenar(pl.texto, c) }, campos: [{ k: 'texto', l: 'Revisalo antes de enviar', tipo: 'area', filas: 5 }], boton: 'Abrir WhatsApp', listo: (v) => op.mensaje({ cliente: c.id, texto: v.texto }) }); };
  ACC.plantilla = (id) => form({ titulo: 'Editar texto', valores: { texto: uno('plantillas', id).texto }, campos: [{ k: 'texto', l: 'Texto', tipo: 'area' }], boton: 'Guardar texto', listo: (v) => hacer('Texto guardado', (S) => { S.plantillas.find((x) => x.id === Number(id)).texto = v.texto; }) });
  const editar = (col, titulo, id, campos, nuevo) => form({ titulo: typeof id === 'string' ? `Editar ${titulo}` : `Nuevo ${titulo}`, valores: typeof id === 'string' ? { ...uno(col, id) } : nuevo, campos, boton: 'Guardar', listo: (v) => hacer(`${v.nombre}: guardado`, (S) => { const datos = Object.fromEntries(campos.map((c) => [c.k, c.tipo === 'num' ? Number(v[c.k]) : v[c.k]])); if (typeof id === 'string') Object.assign(S[col].find((x) => x.id === Number(id)), datos); else S[col].push({ id: ++S.n, activo: true, ...datos }); }) });
  ACC.servicio = (id) => editar('servicios', 'servicio', id, [{ k: 'nombre', l: 'Nombre' }, { k: 'precio', l: 'Precio', tipo: 'num' }, { k: 'dur', l: 'Minutos', tipo: 'num', min: 5 }], { dur: 30 });
  ACC.producto = (id) => editar('productos', 'producto', id, [{ k: 'nombre', l: 'Nombre' }, { k: 'precio', l: 'Precio de venta', tipo: 'num' }, { k: 'costo', l: 'Costo', tipo: 'num' }, { k: 'stock', l: 'Cuántos hay', tipo: 'num' }, { k: 'min', l: 'Avisar cuando queden menos de', tipo: 'num' }], { min: 3, stock: 0 });
  ACC.subir = () => form({ titulo: 'Subir precios', valores: { pct: 10 }, campos: [{ k: 'pct', l: 'Cuánto', tipo: 'chips', ops: [[5, '5%'], [10, '10%'], [15, '15%']] }], total: (v) => `<small>El corte pasa a</small>${plata(Math.round(serv(1).precio * (1 + v.pct / 100) / 100) * 100)}`, boton: 'Subir todos', listo: (v) => hacer(`Precios subidos ${v.pct}%`, (S) => S.servicios.forEach((x) => { x.precio = Math.round(x.precio * (1 + v.pct / 100) / 100) * 100; })) });
  ACC.compra = () => form({ titulo: 'Cargar una compra', valores: { producto: 1, cant: 6 }, campos: [{ k: 'producto', l: 'Producto', tipo: 'chips', ops: ops(s().productos) }, { k: 'cant', l: 'Cuántos entraron', tipo: 'num', min: 1 }], total: (v) => plata(uno('productos', v.producto).costo * v.cant), boton: 'Sumar al stock', listo: (v) => op.compra(v) });
  ACC.presupuesto = () => form({ titulo: 'Nuevo presupuesto', campos: [{ k: 'cliente', l: 'Cliente', tipo: 'cliente' }, { k: 'detalle', l: 'Qué incluye', tipo: 'area', filas: 3 }, { k: 'total', l: 'Total', tipo: 'num', min: 1 }], boton: 'Guardar presupuesto', listo: (v) => hacer('Presupuesto guardado', (S) => S.presupuestos.unshift({ id: ++S.n, cli: clienteDe(v.cliente, S).id, detalle: v.detalle, total: Number(v.total), estado: 'Enviado' })) });
  ACC.aprobarPre = (id) => hacer('Presupuesto aprobado', (S) => { S.presupuestos.find((x) => x.id === Number(id)).estado = 'Aprobado'; });
  ACC.anotar = (id) => form({ titulo: 'Anotar a la clase', campos: [{ k: 'cliente', l: 'Cliente', tipo: 'cliente' }], boton: 'Anotar', listo: (v) => hacer(`${v.cliente} quedó anotado en la clase`, (S) => { const c = S.clases.find((x) => x.id === Number(id)); const q = clienteDe(v.cliente, S); if (!c.anotados.includes(q.id) && c.anotados.length < c.cupo) c.anotados.push(q.id); }) });
  ACC.pase = (id) => hacer('Pase usado', (S) => { S.abonos.find((x) => x.id === Number(id)).usados += 1; });
  ACC.comision = (id) => { const e = comisiones().find((x) => x.id === id); hacer(`Comisión de ${plata(e.debe)} a ${e.nombre}`, (S) => { S.equipo.find((x) => x.id === id).pagado += e.debe; S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'sale', texto: `Comisión ${e.nombre}`, monto: e.debe, medio: 'Efectivo' }); }); };
  ACC.bloquear = () => form({ titulo: 'Bloquear un horario', valores: { prof: 'juan', de: '15:00', a: '16:00' }, campos: [{ k: 'prof', l: 'A quién', tipo: 'chips', ops: ops(s().equipo) }, { k: 'de', l: 'Desde', tipo: 'time' }, { k: 'a', l: 'Hasta', tipo: 'time' }, { k: 'motivo', l: 'Motivo', ej: 'Trámite' }], boton: 'Bloquear', listo: (v) => (horaDe(v.a) > horaDe(v.de) ? hacer('Horario bloqueado', (S) => S.bloqueos.push({ id: ++S.n, prof: v.prof, ini: horaDe(v.de), fin: horaDe(v.a), motivo: v.motivo, dia: 0 })) : B.toast('La hora final tiene que ser más tarde')) });
  ACC.espera = () => form({ titulo: 'Anotar en espera', valores: { serv: 1 }, campos: [{ k: 'cliente', l: 'Cliente', tipo: 'cliente' }, { k: 'serv', l: 'Servicio', tipo: 'chips', ops: ops(s().servicios) }, { k: 'cuando', l: 'Cuándo puede', ej: 'Hoy a la tarde' }], boton: 'Anotar', listo: (v) => hacer(`${v.cliente} en lista de espera`, (S) => S.espera.push({ id: ++S.n, cli: clienteDe(v.cliente, S).id, serv: Number(v.serv), cuando: v.cuando })) });
  ACC.deEspera = (id) => { const e = uno('espera', id); ACC.turno(); const i = B.$('#f-cliente'); i.value = cli(e.cli).nombre; i.dispatchEvent(new Event('input', { bubbles: true })); };
  ACC.editarPagina = () => form({ titulo: 'Editar tu página', valores: { ...s().local }, campos: [{ k: 'nombre', l: 'Nombre' }, { k: 'frase', l: 'Frase', op: true }, { k: 'direccion', l: 'Dirección', op: true }, { k: 'aviso', l: 'Aviso arriba de todo', op: true, ej: 'El 24 cerramos a las 16' }, { k: 'mostrarPrecios', l: 'Mostrar precios', tipo: 'si' }], boton: 'Publicar', listo: (v) => hacer('Página publicada', (S) => Object.assign(S.local, v)) });
  ACC.copiar = () => B.toast('Link copiado (de prueba)');
  ACC.reservaCliente = () => B.toast('Acá el cliente elige día y horario');
  ACC.regla = (k) => hacer('Regla cambiada', (S) => { S.reglas[k] = !S.reglas[k]; });
  ACC.tope = () => form({ titulo: 'Tope de fiado', valores: { t: s().reglas.topeFiado }, campos: [{ k: 't', l: 'Máximo por cliente', tipo: 'num' }], boton: 'Guardar', listo: (v) => hacer('Tope guardado', (S) => { S.reglas.topeFiado = Number(v.t); }) });
  ACC.horario = (i) => hacer('Horario cambiado', (S) => { S.horarios[i].abre = !S.horarios[i].abre; });
  ACC.letra = () => { s().letra = !s().letra; B.pintar(); };
  ACC.tema = () => { const r = document.documentElement; r.dataset.tema = r.dataset.tema === 'oscuro' ? '' : 'oscuro'; try { localStorage.setItem('bt-proto-tema', r.dataset.tema); } catch {} };
  try { document.documentElement.dataset.tema = localStorage.getItem('bt-proto-tema') || ''; } catch {}

  // Buscador / paleta de comandos (Ctrl K)
  ACC.buscar = () => {
    const items = [...[['inicio', 'Inicio'], ['agenda', 'Agenda'], ['caja', 'Caja'], ['clientes', 'Clientes'], ['mensajes', 'Mensajes'], ['servicios', 'Servicios'], ['productos', 'Productos'], ['numeros', 'Números'], ['pagina', 'Tu página'], ['ajustes', 'Ajustes']].map(([p, t]) => [`Ir a ${t}`, `ir:${p}`, 'arrowRight']), ['Dar un turno', 'turno', 'calendar'], ['Cobrar', 'cobro', 'cash'], ['Vender un producto', 'vender', 'basket'], ['Anotar un gasto', 'gasto', 'receipt'], ['Sumar un cliente', 'cliente', 'user'], ['Modo oscuro', 'tema', 'moon'], ...s().clientes.map((c) => [`Ficha de ${c.nombre}`, `ficha:${c.id}`, 'user'])];
    const d = hoja('Buscar o hacer algo', `<input class="entrada" id="q" data-filtra="#res" placeholder="Escribí un nombre o una acción" aria-label="Buscar"><div id="res" class="campo bloque">${items.map(([t, a, i]) => `<div class="fila" data-t="${esc(t)}">${ic(i)}<div class="grow">${esc(t)}</div>${btn('Ir', a, 'q')}</div>`).join('')}<p class="vacio sin-nada" hidden>Nada con ese nombre. Probá pedírselo a Milo.</p></div>`);
    const q = B.$('#q', d); q.focus();
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') B.$('#res [data-t]:not([hidden]) button', d)?.click(); });
  };

  Object.assign(B, { op, bloque, fila, vacio, lista, cab, pant, cifras, pestanas, estado, paso, filaTurno, columnas, rellenar, ESTADOS });
})();
