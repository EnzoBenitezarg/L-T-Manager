// Milo con acceso a toda la app (con reglas, sin IA). Lo que no reconoce acá lo pasa al Milo base.
// Niveles: 1 mirar (lo hace), 2 anotar, 3 plata (antes y después), 4 delicado (doble confirmación).
(() => {
  const B = window.BT;
  const { plata, hora, llano, plural, uno, cli, serv, prof, deDia, caja, libres, deuda, DIAS, ACC, op } = B;
  const s = () => B.S;
  let ultimoCliente = null;

  const VISTAS = [['agenda', /agenda|turnos|calendario/], ['mostrador', /mostrador|cobrar y vender/], ['caja', /caja|gastos|fiado/], ['clientes', /clientes/], ['numeros', /numeros|graficos|estadisticas/], ['mensajes', /mensajes|whatsapp/], ['stock', /stock|productos|compras/], ['servicios', /servicios|precios/], ['presupuestos', /presupuestos/], ['clases', /clases|pases/], ['pagina', /pagina/], ['ajustes', /ajustes|configuracion/], ['historial', /historial|registro/], ['hoy', /\bhoy\b|pendientes|inicio/], ['milo', /charla/]];

  const cliente = (t) => s().clientes.find((c) => t.includes(llano(c.nombre))) || s().clientes.find((c) => t.split(/[^a-z0-9ñ]+/).includes(llano(c.nombre.split(' ')[0])));
  const persona = (t) => s().equipo.find((e) => new RegExp(`\\b${llano(e.nombre)}\\b`).test(t));
  const producto = (t) => s().productos.find((p) => llano(p.nombre).split(' ').some((w) => w.length > 3 && new RegExp(`\\b${w}s?\\b`).test(t)));
  const servicio = (t) => [...s().servicios].sort((a, b) => b.nombre.length - a.nombre.length).find((v) => new RegExp(`\\b${llano(v.nombre)}\\b`).test(t));
  const numeros = (t) => (t.replace(/(\d)\.(\d{3})/g, '$1$2').match(/\d+/g) || []).map(Number);
  const turnoDe = (c, dia) => s().turnos.find((t) => t.cli === c.id && ['pendiente', 'atendiendo', 'cobrar'].includes(t.estado) && (dia === undefined || t.dia === dia));
  const redondo = (n) => Math.round(n / 100) * 100;

  const tarjeta = (dice, titulo, filas, tipo, datos, nivel = 2, boton) => ({ dice, titulo, filas, tipo, datos, nivel, boton });
  const dice = (d) => ({ dice: d });

  // Cambios que solo usa la mesa. Cada uno es un único paso que se puede deshacer.
  const Q = 'Milo, aprobado por Juan';
  const hacer = (aviso, fn) => B.hacer(aviso, fn, Q);
  const T = (S, id) => S.turnos.find((x) => x.id === id);
  Object.assign(op, {
    precio: ({ id, precio }) => hacer(`${serv(id).nombre} ahora sale ${plata(precio)}`, (S) => { S.servicios.find((x) => x.id === id).precio = precio; }),
    subir: ({ pct }) => hacer(`Todos los precios subieron ${pct}%`, (S) => S.servicios.forEach((x) => { x.precio = redondo(x.precio * (1 + pct / 100)); })),
    cargar: ({ id, cant }) => hacer(`Entraron ${cant} de ${uno('productos', id).nombre}`, (S) => { S.productos.find((x) => x.id === id).stock += cant; }),
    nuevoCliente: ({ nombre, tel }) => hacer(`Cliente ${nombre} guardado`, (S) => { B.clienteDe(nombre, S).tel = tel || ''; }),
    cancelar: ({ id }) => hacer(`Turno de ${cli(uno('turnos', id).cli).nombre} cancelado`, (S) => { T(S, id).estado = 'cancelado'; }),
    mover: ({ id, ini, prof: pr, dia }) => hacer(`Turno movido a las ${hora(ini)}`, (S) => Object.assign(T(S, id), { ini, prof: pr, dia })),
    falto: ({ id }) => hacer(`${cli(uno('turnos', id).cli).nombre} no vino`, (S) => { T(S, id).estado = 'falto'; }),
    llego: ({ id }) => hacer(`${cli(uno('turnos', id).cli).nombre} llegó`, (S) => { T(S, id).estado = 'atendiendo'; }),
    confirmar: ({ ids }) => hacer(`${plural(ids.length, 'turno confirmado', 'turnos confirmados')}`, (S) => ids.forEach((id) => { T(S, id).conf = true; })),
    bloquear: ({ prof: pr, ini, fin }) => hacer(`Bloqueado ${prof(pr).nombre} de ${hora(ini)} a ${hora(fin)}`, (S) => S.bloqueos.push({ id: ++S.n, prof: pr, ini, fin, motivo: 'Bloqueado', dia: 0 })),
    fiar: ({ id, monto }) => hacer(`Fiado de ${plata(monto)} a ${cli(id).nombre}`, (S) => S.fiados.push({ id: ++S.n, cli: id, monto, dias: 0 })),
    comision: ({ id, monto }) => hacer(`Comisión de ${plata(monto)} a ${prof(id).nombre}`, (S) => { S.equipo.find((x) => x.id === id).pagado += monto; S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'sale', texto: `Comisión ${prof(id).nombre}`, monto, medio: 'Efectivo' }); }),
    aviso: ({ texto }) => hacer('Aviso publicado en tu página', (S) => { S.local.aviso = texto; }),
    tope: ({ monto }) => hacer(`Tope de fiado: ${plata(monto)}`, (S) => { S.reglas.topeFiado = monto; }),
    venta: ({ id, cant, medio }) => hacer(`Vendido ${cant} ${uno('productos', id).nombre}`, (S) => { const p = S.productos.find((x) => x.id === id); p.stock -= cant; S.movs.push({ id: ++S.n, hora: S.ahora, tipo: 'entra', texto: `${cant} ${p.nombre}`, monto: p.precio * cant, medio }); }),
    espera: ({ id }) => hacer(`${cli(id).nombre} en lista de espera`, (S) => S.espera.push({ id: ++S.n, cli: id, serv: 1, cuando: 'Cuando haya lugar' })),
    presupuesto: ({ id, total }) => hacer('Presupuesto guardado', (S) => S.presupuestos.unshift({ id: ++S.n, cli: id, detalle: 'Presupuesto', total, estado: 'Enviado' })),
    caja: () => hacer('Caja cerrada', (S) => { S.abierta = false; }),
    cierre: () => hacer('Día cerrado', (S) => {
      S.turnos.filter((t) => t.dia === 1).forEach((t) => { t.conf = true; });
      S.productos.filter((p) => p.stock < p.min).forEach((p) => S.compras.unshift({ id: ++S.n, prov: 'Distribuidora Norte', detalle: `Pedido: 6 ${p.nombre}`, total: p.costo * 6, dia: '17/12', estado: 'Pedido' }));
      S.abierta = false;
    }),
  });

  function entender(t, crudo) {
    const n = numeros(t);
    let c = cliente(t);
    if (!c && ultimoCliente && /\b(cobrale|pasalo|pasala|cancelalo|cancelale|recordale|escribile|su ficha|el mismo|ella|él)\b/.test(t)) c = uno('clientes', ultimoCliente);
    if (c) ultimoCliente = c.id;
    const pr = persona(t);
    const dia = /\bmanana\b/.test(t) && !/la manana/.test(t) ? 1 : 0;

    // Lo que no hace nunca
    if (/contrasena|cambi\w+ (el )?plan|borr\w+ (el |mi )?(negocio|cuenta|todo)|permisos? de/.test(t)) return dice('Eso no lo hago: contraseñas, permisos, plan y borrar el negocio los cambiás vos desde Ajustes.');
    if (/^(ayuda|que (podes|sabes) hacer)/.test(t)) return dice('Puedo:\n• Dar, mover, confirmar y cancelar turnos\n• Cobrar, vender, fiado, gastos, comisiones y cerrar caja\n• Cargar stock y clientes, cambiar precios\n• Preparar mensajes y publicar avisos\n• Abrir y acomodar pantallas, modo oscuro y letra grande\nLa plata siempre te la muestro antes.');

    // La pantalla
    if (/modo (oscuro|claro|noche|dia)/.test(t)) { const quiere = /oscuro|noche/.test(t) ? 'oscuro' : ''; if ((document.documentElement.dataset.tema || '') !== quiere) ACC.tema(); return dice(quiere ? 'Listo, modo oscuro.' : 'Listo, modo claro.'); }
    if (/letra (grande|chica|normal)/.test(t)) { s().letra = /grande/.test(t); return dice(s().letra ? 'Agrandé la letra.' : 'Letra normal.'); }
    if (/^(acomoda|ordena)/.test(t)) { ACC.auto(); return dice('Acomodé las pantallas.'); }
    const esp = Object.keys(B.mesa.ESPACIOS).find((k) => t.includes(`modo ${llano(k)}`) || t.includes(`espacio ${llano(k)}`));
    if (esp) { B.mesa.usarEspacio(esp); return dice(`Abrí el espacio "${esp}".`); }
    if (/^(cerra|saca)\w* (todo|todas)/.test(t)) { B.mesa.visibles().filter((p) => p.id !== 'milo').forEach((p) => B.mesa.cerrar(p.id)); return dice('Cerré las pantallas.'); }
    const pedidas = VISTAS.filter(([, re]) => re.test(t)).map(([v]) => v);
    if (/^(abri|abrime|mostra|mostrame|anda|ir a|ver|poneme|agranda|cerra|saca)\b/.test(t) && pedidas.length && !/\b(el dia|la caja)\b.*$/.test(t.startsWith('cerra') ? t : '')) {
      if (/^(cerra|saca)/.test(t)) { pedidas.forEach((v) => B.mesa.cerrar(v)); return dice('Listo, cerrada.'); }
      if (pedidas.length > 1) B.mesa.dividir();
      pedidas.slice(0, 3).forEach((v) => B.mesa.abrir(v));
      if (/completa|grande|agranda/.test(t)) B.mesa.aZona(B.mesa.paneles().find((p) => p.id === pedidas[0]), 'llena');
      else if (/izquierda/.test(t)) ACC.zona(pedidas[0], 'izq');
      else if (/derecha/.test(t)) ACC.zona(pedidas[0], 'der');
      return dice(`Abrí ${pedidas.slice(0, 3).map((v) => B.mesa.V[v].t).join(' y ')}.`);
    }

    // Mirar
    if (/que (tengo|hay) (que hacer|pendiente)|resumen del dia|como estoy/.test(t)) { const p = B.pendientes(); B.mesa.abrir('hoy'); return dice(p.length ? `Esto espera tu OK:\n${p.slice(0, 5).map((x) => `• ${x.titulo}`).join('\n')}` : 'Nada pendiente.'); }
    if (/semana|como (viene|va) el mes|que se vende|mejor dia/.test(t)) { B.mesa.abrir('numeros'); return dice(`Te abrí Números. Hoy van ${plata(caja().entro)} y falta cobrar ${plata(caja().falta)}.`); }
    if (c && /ficha|quien es|contame de|datos de|informacion/.test(t)) { B.mesa.abrir('clientes', String(c.id)); return dice(`${c.nombre}: ${plural(c.visitas, 'visita', 'visitas')}, ${deuda(c.id) ? `debe ${plata(deuda(c.id))}` : 'no debe nada'}.${c.nota ? `\nNota: ${c.nota}` : ''}`); }

    // Cierres
    if (/cerra\w* (el )?dia|fin del dia/.test(t)) {
      const conf = deDia(1).filter((x) => !x.conf).length; const bajos = s().productos.filter((p) => p.stock < p.min);
      return tarjeta(B.porCobrar().length ? `Ojo: quedan ${B.porCobrar().length} turnos sin cobrar. Si querés, cobralos antes. Esto es lo que haría:` : 'Esto es lo que haría para cerrar:', 'Cerrar el día', [['Confirmar turnos de mañana', conf], ['Anotar pedido al proveedor', bajos.map((p) => p.nombre).join(', ') || 'Nada'], ['Cerrar caja con', plata(caja().cajon)], ['Sin cobrar', plata(caja().falta)]], 'cierre', {}, 4, 'Cerrar el día');
    }
    if (/cerra\w* (la )?caja/.test(t)) return s().abierta ? tarjeta('Antes de cerrar, contá el efectivo:', 'Cerrar la caja', [['Entró', plata(caja().entro)], ['Salió', plata(caja().salio)], ['Debería haber', plata(caja().cajon)]], 'caja', {}, 3, 'Cerrar caja') : dice('La caja ya está cerrada.');

    // Precios
    if (/sub[ie]\w*.*(todo|precios).*\d+ ?(%|por ciento)/.test(t)) { const pct = n[0]; return tarjeta('Así quedan los precios:', `Subir todo ${pct}%`, s().servicios.map((v) => [v.nombre, `${plata(v.precio)} → ${plata(redondo(v.precio * (1 + pct / 100)))}`]), 'subir', { pct }, 4, 'Subir precios'); }
    const sv = servicio(t);
    if (sv && /(sub[ie]|baj[ae]|cambi|pone|precio|sale|ahora)/.test(t) && n.length && Math.max(...n) >= 500) { const precio = Math.max(...n); return tarjeta('Cambio de precio:', sv.nombre, [['Antes', plata(sv.precio)], ['Después', plata(precio)]], 'precio', { id: sv.id, precio }, 3, 'Cambiar precio'); }

    // Stock y ventas
    const pd = producto(t);
    if (pd && /lleg\w+|entr\w+|carg\w+|repus/.test(t)) { const cant = n[0] || 6; return tarjeta('Sumo al stock:', pd.nombre, [['Había', pd.stock], ['Va a haber', pd.stock + cant]], 'cargar', { id: pd.id, cant }); }
    if (pd && /vend\w+|llev\w+|compr\w+/.test(t)) {
      const cant = n[0] || 1;
      if (cant > pd.stock) return dice(`Solo quedan ${pd.stock} de ${pd.nombre}.`);
      const medio = /transfer/.test(t) ? 'Transferencia' : /tarjeta/.test(t) ? 'Tarjeta' : /\bqr\b/.test(t) ? 'QR' : 'Efectivo';
      return tarjeta('Venta:', `${cant} ${pd.nombre}`, [['Entra', `${plata(pd.precio * cant)} en ${medio.toLowerCase()}`], ['Stock', `${pd.stock} → ${pd.stock - cant}`]], 'venta', { id: pd.id, cant, medio }, 3, 'Vender');
    }

    // Clientes y página
    const nuevo = crudo.match(/^(?:[Ss]um[aáÁ]|[Aa]greg[aáÁ]|[Nn]uevo cliente|[Cc]arg[aá] el cliente)(?:le)?\s+(?:a\s+|al cliente\s+|cliente\s+|:)?([A-ZÁÉÍÓÚÑ][\p{L}]+(?: [A-ZÁÉÍÓÚÑ][\p{L}]+)*)\s*([\d -]{6,})?/u);
    if (nuevo && !cliente(llano(nuevo[1])) && !/espera|turno/.test(t)) return tarjeta('Lo guardo así:', 'Cliente nuevo', [['Nombre', nuevo[1]], ['Celular', nuevo[2]?.trim() || 'Sin cargar']], 'nuevoCliente', { nombre: nuevo[1], tel: nuevo[2]?.trim() });
    const av = crudo.match(/aviso\s*:?\s+(.{4,})/i);
    if (av && /pone|publica|agrega|aviso:/.test(t)) return tarjeta('Se ve arriba de tu página:', 'Publicar aviso', [['Aviso', av[1]]], 'aviso', { texto: av[1] }, 2, 'Publicar');
    if (/tope/.test(t) && n.length) return tarjeta('Cambio una regla:', 'Tope de fiado', [['Antes', plata(s().reglas.topeFiado)], ['Después', plata(n[0])]], 'tope', { monto: n[0] }, 4);
    if (pr && /comision/.test(t)) { const e = B.comisiones().find((x) => x.id === pr.id); return e?.debe ? tarjeta('Sale de la caja:', `Comisión de ${pr.nombre}`, [['Hizo', plata(e.hecho)], ['Le toca', plata(e.debe)]], 'comision', { id: pr.id, monto: e.debe }, 3, 'Pagar') : dice(`${pr.nombre} no tiene comisiones pendientes.`); }

    // Agenda
    if (pr && /bloque\w+/.test(t)) {
      const h = t.match(/de (\d{1,2})(?::(\d\d))? a (\d{1,2})(?::(\d\d))?/);
      if (!h) return dice('¿De qué hora a qué hora? Por ejemplo: "bloqueá a Nico de 17 a 18".');
      const ini = h[1] * 60 + Number(h[2] || 0), fin = h[3] * 60 + Number(h[4] || 0);
      if (fin <= ini) return dice('La hora final tiene que ser más tarde.');
      if (deDia().some((x) => x.prof === pr.id && ini < x.ini + serv(x.serv).dur && fin > x.ini)) return dice(`${pr.nombre} ya tiene un turno en ese horario. Movelo primero.`);
      return tarjeta('Bloqueo ese rato:', `Bloquear a ${pr.nombre}`, [['Desde', hora(ini)], ['Hasta', hora(fin)]], 'bloquear', { prof: pr.id, ini, fin });
    }
    if (/confirm\w+/.test(t)) {
      const l = c ? [turnoDe(c)].filter((x) => x && !x.conf) : deDia(1).filter((x) => !x.conf);
      return l.length ? tarjeta('Marco como confirmado:', 'Confirmar turnos', l.map((x) => [cli(x.cli).nombre, `${DIAS[x.dia]} ${hora(x.ini)}`]), 'confirmar', { ids: l.map((x) => x.id) }) : dice('No queda nada por confirmar.');
    }
    if (c && /cancel\w+/.test(t)) { const x = turnoDe(c); return x ? tarjeta('Esto es delicado, revisalo:', 'Cancelar turno', [['Cliente', c.nombre], ['Cuándo', `${DIAS[x.dia]} ${hora(x.ini)}`], ['Servicio', serv(x.serv).nombre]], 'cancelar', { id: x.id }, 4, 'Cancelar turno') : dice(`${c.nombre} no tiene turnos pendientes.`); }
    if (c && /(pasa|mov[eé]|move|cambia)\w*.* a las \d/.test(t)) {
      const x = turnoDe(c); if (!x) return dice(`${c.nombre} no tiene turnos para mover.`);
      const h = t.match(/a las (\d{1,2})(?::(\d\d))?/); const ini = h[1] * 60 + Number(h[2] || 0);
      const d = dia || x.dia; const quien = pr?.id || x.prof;
      if (!libres(quien, serv(x.serv).dur, d, x.id).includes(ini)) return dice(`${prof(quien).nombre} no tiene libre a las ${hora(ini)}. Puede ${libres(quien, serv(x.serv).dur, d, x.id).slice(0, 4).map(hora).join(', ')}.`);
      return tarjeta('Muevo el turno:', c.nombre, [['Antes', `${DIAS[x.dia]} ${hora(x.ini)}`], ['Después', `${DIAS[d]} ${hora(ini)} con ${prof(quien).nombre}`]], 'mover', { id: x.id, ini, prof: quien, dia: d });
    }
    if (c && /no vino|falto|no aparecio/.test(t)) { const x = turnoDe(c, 0); return x ? tarjeta('Lo anoto:', c.nombre, [['Turno', hora(x.ini)], ['Queda', 'No vino']], 'falto', { id: x.id }) : dice(`${c.nombre} no tiene turnos hoy.`); }
    if (c && /\bllego\b/.test(t)) { const x = turnoDe(c, 0); return x?.estado === 'pendiente' ? tarjeta('Lo anoto:', c.nombre, [['Turno', hora(x.ini)], ['Queda', 'Atendiendo']], 'llego', { id: x.id }) : dice(`${c.nombre} no tiene un turno por empezar.`); }
    if (c && /espera/.test(t)) return tarjeta('Lista de espera:', c.nombre, [['Anotar en espera', 'Cuando haya lugar']], 'espera', { id: c.id });
    if (c && /presupuesto/.test(t) && n.length) return tarjeta('Presupuesto:', c.nombre, [['Total', plata(Math.max(...n))]], 'presupuesto', { id: c.id, total: Math.max(...n) });
    if (c && /(fia\w*|anota\w* fiado)/.test(t) && n.length && !/pago|mitad|record/.test(t)) {
      const monto = Math.max(...n);
      if (deuda(c.id) + monto > s().reglas.topeFiado) return dice(`Con eso ${c.nombre} debería ${plata(deuda(c.id) + monto)} y pasa el tope de ${plata(s().reglas.topeFiado)}. No lo anoto.`);
      return tarjeta('Anoto fiado:', c.nombre, [['Debía', plata(deuda(c.id))], ['Va a deber', plata(deuda(c.id) + monto)]], 'fiar', { id: c.id, monto }, 3);
    }
    return null;
  }

  // Una sola entrada para pedir cosas: primero lo de la mesa y si no, el Milo base.
  B.pedirTodo = (texto) => {
    const crudo = texto.trim(); if (!crudo) return;
    const t = llano(crudo).replace(/^(milo[, ]+)?(por favor |che |dale )?/, '');
    const r = entender(t, crudo);
    if (!r) {
      const c = cliente(t); if (c) ultimoCliente = c.id;
      const conNombre = !c && ultimoCliente && /^(cobrale|recordale|escribile)/.test(t) ? `${crudo} ${uno('clientes', ultimoCliente).nombre}` : crudo;
      return B.pedir(conNombre);
    }
    const S = s(); const id = `p${++S.n}`;
    S.chat.push({ de: 'yo', texto: crudo });
    if (r.tipo) S.props[id] = { ...r, boton: r.boton, estado: 'espera' };
    S.chat.push({ de: 'milo', texto: r.dice, prop: r.tipo ? id : null });
    B.pintar();
  };
  const aprobarBase = ACC.aprobar;
  ACC.aprobar = (id) => {
    const p = s().props[id];
    if (p?.nivel === 4 && !p.armada) { p.armada = true; p.boton = 'Sí, estoy seguro'; B.pintar(); return; }
    const vencida = p?.estado === 'espera' && motivo(p);
    if (vencida) { p.estado = 'no'; B.pintar(); return B.toast(vencida); }
    aprobarBase(id);
  };
  // Una tarjeta puede quedar vieja si mientras tanto se hizo lo mismo desde otra pantalla.
  function motivo({ tipo, datos }) {
    if (tipo === 'cobro' && uno('turnos', datos.turno)?.estado === 'cobrado') return 'Ese turno ya estaba cobrado';
    if (tipo === 'pagar' && !uno('fiados', datos.id)) return 'Ese fiado ya estaba pagado';
    if (tipo === 'venta' && uno('productos', datos.id).stock < datos.cant) return 'Ya no alcanza el stock';
    if (tipo === 'turno' && !libres(datos.prof, serv(datos.serv).dur, datos.dia).includes(datos.ini)) return 'Ese horario ya se ocupó';
    if (tipo === 'comision' && !B.comisiones().find((x) => x.id === datos.id)?.debe) return 'Esa comisión ya estaba pagada';
    if (tipo === 'caja' && !s().abierta) return 'La caja ya estaba cerrada';
    return '';
  }
  ACC.frase = (i) => B.pedirTodo(B.FRASES[i]);
  addEventListener('click', (e) => { const b = e.target.closest?.('[data-decir]'); if (b) B.pedirTodo(b.dataset.decir); });
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-mesa]')) return;
    e.preventDefault();
    const i = e.target.elements.t; const v = i.value; i.value = '';
    B.pedirTodo(v);
  });
})();
