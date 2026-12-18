// Núcleo de los prototipos: datos de ejemplo, acciones, formularios y Deshacer.
// Todo vive en memoria: al recargar la página vuelve a empezar. No toca la app ni la base.
(() => {
  const MARCA = 'M12.5 13.5H51.5a1.5 1.5 0 0 1 1.5 1.5V20.5a1.5 1.5 0 0 1-1.5 1.5H47.2A9 9 0 0 1 45.6 31.9A10 10 0 0 1 40.5 51H23.5a1.5 1.5 0 0 1-1.5-1.5V22H12.5a1.5 1.5 0 0 1-1.5-1.5V15a1.5 1.5 0 0 1 1.5-1.5ZM30 22V29H36.5a3.5 3.5 0 0 0 0-7ZM30 36.5V43.5H40a3.5 3.5 0 0 0 0-7Z';

  // ── Utilidades ────────────────────────────────────────────────
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const plata = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('es-AR')}`;
  const hora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const llano = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const ic = (n, t = 18) => `<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true">${(ICONOS[n] || []).map((d) => `<path d="${d}"/>`).join('')}</svg>`;
  const marca = (t = 32) => `<svg class="marca" width="${t}" height="${t}" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15"/><path fill-rule="evenodd" d="${MARCA}"/></svg>`;
  const milo = (t = 32) => `<svg class="milo" width="${t}" height="${t}" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="11" fill="#ffd45e"/><circle cx="11.5" cy="14" r="4.4" fill="#fff"/><circle cx="20.5" cy="14" r="4.4" fill="#fff"/><circle cx="12.1" cy="14.7" r="2" fill="#14241f"/><circle cx="21.1" cy="14.7" r="2" fill="#14241f"/><path d="M12 22q4 3.4 8 0" fill="none" stroke="#14241f" stroke-width="2" stroke-linecap="round"/></svg>`;
  const btn = (txt, a, clase = '', icono = '') => `<button type="button" class="btn ${clase}" data-a="${esc(a)}">${icono ? ic(icono, 17) : ''}${txt ? `<span>${esc(txt)}</span>` : ''}</button>`;
  const mas = (tipo, id, nombre = '') => `<button type="button" class="btn ico" data-a="menu:${tipo}:${id}" aria-label="Más acciones${nombre ? ` de ${esc(nombre)}` : ''}" aria-haspopup="menu">${ic('dots', 20)}</button>`;

  // ── Datos de ejemplo (una barbería un jueves a las 14:20) ─────
  const t = (id, cli, serv, prof, h, estado, conf = true, dia = 0) => ({ id, cli, serv, prof, ini: h, estado, conf, dia });
  const S0 = {
    n: 100, ahora: 860, hoy: 'jueves 17 de diciembre', abierta: true, inicioCaja: 15000,
    local: { nombre: 'Barbería Demo', frase: 'Cortes y barba en el centro', direccion: 'San Martín 450', telefono: '11 5555-0100', aviso: '', mostrarPrecios: true, mostrarEquipo: true, publicada: true, rubro: 'Barbería' },
    equipo: [
      { id: 'juan', nombre: 'Juan', rol: 'Dueño', com: 0, plata: true, pagado: 0 },
      { id: 'sofi', nombre: 'Sofi', rol: 'Empleada', com: 45, plata: false, pagado: 0 },
      { id: 'nico', nombre: 'Nico', rol: 'Empleado', com: 40, plata: false, pagado: 0 },
    ],
    servicios: [
      { id: 1, nombre: 'Corte', precio: 9000, dur: 30, activo: true },
      { id: 2, nombre: 'Corte y barba', precio: 13000, dur: 60, activo: true },
      { id: 3, nombre: 'Barba', precio: 6500, dur: 30, activo: true },
      { id: 4, nombre: 'Color', precio: 24000, dur: 90, activo: true },
      { id: 5, nombre: 'Combo padre e hijo', precio: 16000, dur: 60, activo: true, combo: true },
    ],
    clientes: [
      { id: 1, nombre: 'Martín Suárez', tel: '11 5555-0111', visitas: 14, dias: 0, nota: 'Degradé bajo, máquina 1.', sellos: 8 },
      { id: 2, nombre: 'Agustina Vera', tel: '11 5555-0112', visitas: 6, dias: 0, nota: '', sellos: 6 },
      { id: 3, nombre: 'Lucas Peralta', tel: '11 5555-0113', visitas: 22, dias: 0, nota: 'Prefiere con Nico.', sellos: 2 },
      { id: 4, nombre: 'Bruno Díaz', tel: '11 5555-0114', visitas: 3, dias: 0, nota: '', sellos: 3 },
      { id: 5, nombre: 'Carla Méndez', tel: '11 5555-0115', visitas: 9, dias: 0, nota: 'Alérgica al amoníaco.', sellos: 9 },
      { id: 6, nombre: 'Tomás Ibarra', tel: '11 5555-0116', visitas: 5, dias: 24, nota: '', sellos: 5 },
      { id: 7, nombre: 'Diego Roldán', tel: '11 5555-0117', visitas: 11, dias: 63, nota: 'Venía cada tres semanas.', sellos: 1 },
      { id: 8, nombre: 'Paula Ríos', tel: '11 5555-0118', visitas: 4, dias: 0, nota: '', sellos: 4 },
      { id: 9, nombre: 'Ezequiel Moya', tel: '11 5555-0119', visitas: 7, dias: 1, nota: '', sellos: 7 },
      { id: 10, nombre: 'Valentín Cruz', tel: '11 5555-0120', visitas: 1, dias: 0, nota: '', sellos: 1 },
    ],
    turnos: [
      t(1, 3, 1, 'nico', 570, 'cobrado'), t(2, 8, 4, 'sofi', 600, 'cobrado'), t(3, 10, 1, 'juan', 660, 'cobrado'),
      t(4, 1, 2, 'juan', 780, 'cobrar'), t(5, 2, 1, 'sofi', 810, 'cobrar'), t(6, 4, 3, 'nico', 840, 'atendiendo'),
      t(7, 5, 4, 'sofi', 900, 'pendiente'), t(8, 9, 1, 'juan', 930, 'pendiente', false), t(9, 6, 2, 'nico', 960, 'pendiente'),
      t(10, 10, 3, 'juan', 1050, 'pendiente', false), t(11, 8, 1, 'sofi', 1080, 'pendiente'),
      t(12, 3, 2, 'nico', 600, 'pendiente', false, 1), t(13, 1, 1, 'juan', 660, 'pendiente', false, 1), t(14, 2, 4, 'sofi', 900, 'pendiente', true, 1),
      t(15, 9, 1, 'juan', 600, 'pendiente', true, 2), t(16, 6, 5, 'nico', 690, 'pendiente', true, 2), t(17, 4, 1, 'juan', 960, 'pendiente', true, 4), t(18, 5, 3, 'sofi', 1020, 'pendiente', true, 5),
    ],
    bloqueos: [{ id: 1, prof: 'juan', ini: 720, fin: 780, motivo: 'Almuerzo', dia: 0 }],
    espera: [{ id: 1, cli: 7, serv: 1, cuando: 'Hoy a la tarde' }],
    productos: [
      { id: 1, nombre: 'Cera mate', precio: 5500, costo: 2900, stock: 2, min: 4 },
      { id: 2, nombre: 'Aceite de barba', precio: 7200, costo: 3800, stock: 9, min: 3 },
      { id: 3, nombre: 'Shampoo anticaída', precio: 9800, costo: 5600, stock: 5, min: 3 },
      { id: 4, nombre: 'Pomada brillo', precio: 6100, costo: 3100, stock: 1, min: 3 },
      { id: 5, nombre: 'Gaseosa', precio: 1800, costo: 900, stock: 14, min: 6 },
    ],
    fiados: [{ id: 1, cli: 7, monto: 18000, dias: 41 }, { id: 2, cli: 6, monto: 6500, dias: 24 }, { id: 3, cli: 9, monto: 9000, dias: 1 }],
    movs: [
      { id: 1, hora: 605, tipo: 'entra', texto: 'Corte, Lucas Peralta', monto: 9000, medio: 'Efectivo', prof: 'nico' },
      { id: 2, hora: 640, tipo: 'sale', texto: 'Café y yerba', monto: 4200, medio: 'Efectivo', cat: 'Insumos' },
      { id: 3, hora: 695, tipo: 'entra', texto: 'Color, Paula Ríos', monto: 24000, medio: 'Transferencia', prof: 'sofi' },
      { id: 4, hora: 698, tipo: 'entra', texto: 'Corte, Valentín Cruz', monto: 9000, medio: 'Efectivo', prof: 'juan' },
      { id: 5, hora: 702, tipo: 'entra', texto: '1 Aceite de barba', monto: 7200, medio: 'Tarjeta' },
    ],
    fijos: [{ id: 1, nombre: 'Alquiler', monto: 280000, dia: 5, pago: true }, { id: 2, nombre: 'Internet', monto: 24000, dia: 18, pago: false }, { id: 3, nombre: 'Luz', monto: 41000, dia: 20, pago: false }],
    semana: [['vie', 61000], ['sáb', 98500], ['lun', 34000], ['mar', 47200], ['mié', 58800], ['jue', 0]],
    compras: [{ id: 1, prov: 'Distribuidora Norte', detalle: '6 Shampoo anticaída', total: 33600, dia: '10/12', estado: 'Recibida' }],
    presupuestos: [{ id: 1, cli: 5, detalle: 'Color y peinado para 4 personas', total: 112000, estado: 'Enviado' }, { id: 2, cli: 8, detalle: 'Peinado de novia', total: 68000, estado: 'Aprobado' }],
    clases: [{ id: 1, nombre: 'Taller de barba', dia: 'sábado 10:00', cupo: 8, anotados: [3, 9, 1] }],
    abonos: [{ id: 1, cli: 1, nombre: 'Pase 5 cortes', total: 5, usados: 3 }, { id: 2, cli: 3, nombre: 'Pase 10 cortes', total: 10, usados: 9 }],
    plantillas: [
      { id: 1, nombre: 'Recordatorio', texto: 'Hola {nombre}, te recordamos tu turno de {servicio} a las {hora}. ¿Venís?' },
      { id: 2, nombre: 'Te extrañamos', texto: 'Hola {nombre}, hace un tiempo que no venís. ¿Te guardo un lugar esta semana?' },
      { id: 3, nombre: 'Fiado', texto: 'Hola {nombre}, te quedó un saldo de {deuda}. Cuando puedas lo arreglamos.' },
    ],
    mensajes: [],
    horarios: [['Lunes', 1], ['Martes', 1], ['Miércoles', 1], ['Jueves', 1], ['Viernes', 1], ['Sábado', 1], ['Domingo', 0]].map(([d, a]) => ({ dia: d, abre: !!a, de: '09:00', a: '20:00' })),
    preguntas: ['¿Es tu primera vez acá?', '¿Alguna alergia?'],
    reglas: { topeFiado: 20000, horasCancelar: 12, sellosPremio: 10, premio: 'Un corte gratis', online: true, confirmar: true },
    sucursales: [{ id: 1, nombre: 'Centro', hoy: 49200 }, { id: 2, nombre: 'Norte', hoy: 38500 }],
    historial: [{ hora: 702, quien: 'Sofi', que: 'Vendió 1 Aceite de barba' }, { hora: 695, quien: 'Sofi', que: 'Cobró Color a Paula Ríos' }],
    ocultas: [], chat: [], props: {}, carrito: {},
    auton: { cobros: 'pregunta', mensajes: 'pregunta', stock: 'pregunta', agenda: 'pregunta' },
    letra: false,
  };
  let S = structuredClone(S0);

  // ── Consultas ─────────────────────────────────────────────────
  const uno = (lista, id) => S[lista].find((x) => String(x.id) === String(id));
  const cli = (id) => uno('clientes', id) || { nombre: 'Sin nombre' };
  const serv = (id) => uno('servicios', id) || { nombre: '', precio: 0, dur: 30 };
  const prof = (id) => uno('equipo', id) || { nombre: '' };
  const deDia = (d = 0) => S.turnos.filter((x) => x.dia === d && x.estado !== 'cancelado').sort((a, b) => a.ini - b.ini);
  const porCobrar = () => deDia().filter((x) => x.estado === 'cobrar');
  const suma = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const caja = () => {
    const entro = suma(S.movs.filter((m) => m.tipo === 'entra'), (m) => m.monto);
    const salio = suma(S.movs.filter((m) => m.tipo === 'sale'), (m) => m.monto);
    const ef = suma(S.movs.filter((m) => m.medio === 'Efectivo'), (m) => (m.tipo === 'entra' ? m.monto : -m.monto));
    return { entro, salio, cajon: S.inicioCaja + ef, falta: suma(porCobrar(), (x) => serv(x.serv).precio), fiado: suma(S.fiados, (f) => f.monto) };
  };
  const comisiones = () => S.equipo.filter((e) => e.com).map((e) => {
    const hecho = suma(S.movs.filter((m) => m.prof === e.id), (m) => m.monto);
    return { ...e, hecho, debe: Math.max(0, hecho * e.com / 100 - e.pagado) };
  });
  const libres = (profId, dur = 30, dia = 0, salvo) => {
    const r = [];
    for (let m = 540; m + dur <= 1200; m += 30) {
      if (dia === 0 && m < S.ahora) continue;
      const pisa = S.turnos.some((x) => x.id !== salvo && x.dia === dia && x.prof === profId && !['cancelado', 'falto'].includes(x.estado) && m < x.ini + serv(x.serv).dur && m + dur > x.ini)
        || S.bloqueos.some((b) => b.dia === dia && b.prof === profId && m < b.fin && m + dur > b.ini);
      if (!pisa) r.push(m);
    }
    return r;
  };
  const deuda = (id) => suma(S.fiados.filter((f) => f.cli === id), (f) => f.monto);
  const DIAS = ['Hoy', 'Mañana', 'Sábado 19', 'Domingo 20', 'Lunes 21', 'Martes 22', 'Miércoles 23'];

  // ── Pintar y navegar ──────────────────────────────────────────
  let pintor = () => {};
  let ruta = { p: 'inicio', arg: '' };
  const alCambiar = [];
  function pintar() {
    const foco = document.activeElement?.id;
    const guardado = $$('[data-guarda]').map((e) => [e.id, e.value]);
    const rollos = $$('[data-rollo]').map((e) => [e.dataset.rollo, e.scrollTop, e.scrollLeft]);
    pintor(ruta);
    guardado.forEach(([id, v]) => { const e = document.getElementById(id); if (e) e.value = v; });
    rollos.forEach(([k, y, x]) => { const e = $(`[data-rollo="${k}"]`); if (e) { e.scrollTop = y; e.scrollLeft = x; } });
    if (foco && !$('dialog[open]')) document.getElementById(foco)?.focus({ preventScroll: true });
    $$('[data-fin]').forEach((e) => { e.scrollTop = e.scrollHeight; });
    document.documentElement.classList.toggle('letra-grande', S.letra);
  }
  function ir(p, arg = '') {
    ruta = { p, arg };
    cerrarHojas(); pintar();
    if (history.replaceState) history.replaceState(null, '', `#${p}${arg !== '' ? `/${arg}` : ''}`);
    $('[data-rollo="principal"]')?.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('bt:ir', { detail: ruta }));
  }
  // Cambia los datos guardando una foto antes: así cualquier cosa se puede deshacer.
  function hacer(aviso, fn, quien = 'Juan') {
    const foto = JSON.stringify(S);
    fn(S);
    S.historial.unshift({ hora: S.ahora, quien, que: aviso });
    alCambiar.forEach((f) => f());
    pintar();
    toast(aviso, () => { S = JSON.parse(foto); BT.S = S; pintar(); toast('Listo, quedó como antes'); });
  }
  let reloj;
  function toast(txt, deshacer) {
    $('#toast')?.remove();
    const d = document.createElement('div');
    d.id = 'toast'; d.setAttribute('role', 'status');
    d.innerHTML = `<span>${esc(txt)}</span>`;
    if (deshacer) { const b = document.createElement('button'); b.textContent = 'Deshacer'; b.onclick = deshacer; d.append(b); }
    ($('dialog[open]') || document.body).append(d);
    clearTimeout(reloj); reloj = setTimeout(() => d.remove(), 7000);
  }

  // ── Hojas (ventanas) y formularios ────────────────────────────
  const cerrarHojas = () => { $$('dialog').forEach((d) => { d.close(); d.remove(); }); $('#menu')?.remove(); };
  function hoja(titulo, cuerpo, clase = '') {
    cerrarHojas();
    const d = document.createElement('dialog');
    d.className = `hoja ${clase}`; d.setAttribute('aria-label', titulo);
    d.innerHTML = `<div class="hoja-cab"><h2>${esc(titulo)}</h2><button type="button" class="btn ico" data-a="cerrar" aria-label="Cerrar">${ic('x', 20)}</button></div><div class="hoja-cuerpo">${cuerpo}</div>`;
    d.addEventListener('click', (e) => { if (e.target === d) cerrarHojas(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
    return d;
  }
  // campos: función(valores) → lista. Se vuelve a dibujar cuando cambia una opción.
  function form({ titulo, campos, valores = {}, boton, total, listo }) {
    const v = { ...valores };
    const d = hoja(titulo, '');
    const dibujar = () => {
      const lista = (typeof campos === 'function' ? campos(v) : campos).filter(Boolean);
      lista.forEach((c) => { if (c.ops && !c.libre && !c.ops.some((o) => String(o[0]) === String(v[c.k]))) v[c.k] = c.ops[0]?.[0] ?? ''; });
      $('.hoja-cuerpo', d).innerHTML = `<form novalidate>${lista.map((c) => campo(c, v)).join('')}<p class="error" role="alert" hidden></p><div class="hoja-pie">${total ? `<output class="total">${total(v)}</output>` : ''}<button class="btn p grande">${esc(typeof boton === 'function' ? boton(v) : boton)}</button></div></form>`;
      const f = $('form', d);
      f.addEventListener('input', (e) => {
        if (!e.target.name) return;
        v[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        if (total) $('.total', f).innerHTML = total(v);
        if (['radio', 'checkbox'].includes(e.target.type) || e.target.tagName === 'SELECT') {
          const { name, value } = e.target; const y = $('.hoja-cuerpo', d).scrollTop;
          dibujar(); $('.hoja-cuerpo', d).scrollTop = y;
          ($(`[name="${name}"][value="${CSS.escape(value)}"]`, d) || $(`[name="${name}"]`, d))?.focus();
        }
      });
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const falta = lista.find((c) => !c.op && c.tipo !== 'si' && !String(v[c.k] ?? '').trim());
        const mal = lista.find((c) => c.tipo === 'num' && v[c.k] !== undefined && v[c.k] !== '' && !(Number(v[c.k]) >= (c.min ?? 0)));
        if (falta || mal) {
          const p = $('.error', f); p.hidden = false;
          p.textContent = falta ? `Falta completar: ${falta.l.toLowerCase()}.` : `Revisá el número de: ${mal.l.toLowerCase()}.`;
          $(`[name="${(falta || mal).k}"]`, f)?.focus(); return;
        }
        cerrarHojas(); listo(v);
      });
    };
    dibujar();
    $('input:not([type=radio]):not([type=checkbox])', d)?.focus();
  }
  function campo(c, v) {
    const val = v[c.k] ?? '';
    if (c.tipo === 'chips') return `<fieldset class="campo"><legend>${esc(c.l)}</legend><div class="chips">${c.ops.length ? c.ops.map(([id, txt]) => `<label class="chip"><input type="radio" name="${c.k}" value="${esc(id)}" ${String(id) === String(val) ? 'checked' : ''}><span>${esc(txt)}</span></label>`).join('') : `<p class="nota">${esc(c.vacio || 'No hay opciones.')}</p>`}</div></fieldset>`;
    if (c.tipo === 'si') return `<label class="campo si"><input type="checkbox" name="${c.k}" ${val ? 'checked' : ''}><span>${esc(c.l)}</span></label>`;
    const id = `f-${c.k}`; let ctl;
    if (c.tipo === 'select') ctl = `<select id="${id}" name="${c.k}">${c.ops.map(([i, x]) => `<option value="${esc(i)}" ${String(i) === String(val) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    else if (c.tipo === 'area') ctl = `<textarea id="${id}" name="${c.k}" rows="${c.filas || 4}" placeholder="${esc(c.ej || '')}">${esc(val)}</textarea>`;
    else if (c.tipo === 'cliente') ctl = `<input id="${id}" name="${c.k}" list="dl-cli" autocomplete="off" value="${esc(val)}" placeholder="Nombre. Si es nuevo, se crea"><datalist id="dl-cli">${S.clientes.map((x) => `<option value="${esc(x.nombre)}">`).join('')}</datalist>`;
    else ctl = `<input id="${id}" name="${c.k}" ${c.tipo === 'num' ? 'type="number" inputmode="numeric" min="0"' : `type="${c.tipo || 'text'}"`} value="${esc(val)}" placeholder="${esc(c.ej || '')}">`;
    return `<div class="campo"><label for="${id}">${esc(c.l)}${c.op ? ' <small>opcional</small>' : ''}</label>${ctl}</div>`;
  }
  // Busca un cliente por nombre; si no existe, lo crea.
  function clienteDe(nombre, s = S) {
    const n = llano(nombre).trim();
    let c = s.clientes.find((x) => llano(x.nombre) === n);
    if (!c) { c = { id: ++s.n, nombre: nombre.trim(), tel: '', visitas: 0, dias: 0, nota: '', sellos: 0 }; s.clientes.push(c); }
    return c;
  }

  function menu(opciones, ancla) {
    $('#menu')?.remove();
    const m = document.createElement('div'); m.id = 'menu'; m.setAttribute('role', 'menu');
    m.innerHTML = opciones.filter(Boolean).map(([txt, a, i, rojo]) => `<button type="button" role="menuitem" class="${rojo ? 'rojo' : ''}" data-a="${esc(a)}">${ic(i || 'chevronRight', 17)}${esc(txt)}</button>`).join('');
    (ancla.closest('dialog') || document.body).append(m);
    const r = ancla.getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`;
    m.style.top = `${r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4}px`;
    $('button', m)?.focus();
    m.ancla = ancla;
  }

  // ── Un solo escucha para todos los botones: data-a="accion:arg:arg" ──
  const ACC = { cerrar: cerrarHojas, ir: (p, a) => ir(p, a) };
  const MENUS = {};
  ACC.menu = (tipo, id, el) => menu(MENUS[tipo](id), el);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || !e.target.closest('#menu')) { if (!b || !b.dataset.a.startsWith('menu')) $('#menu')?.remove(); }
    if (!b) return;
    e.preventDefault();
    const [fn, ...args] = b.dataset.a.split(':');
    const enMenu = b.closest('#menu'); if (enMenu) enMenu.remove();
    if (!ACC[fn]) return console.error('Acción sin definir:', fn);
    if (fn === 'menu') ACC.menu(args[0], args[1], b); else ACC[fn](...args, b);
  });
  document.addEventListener('keydown', (e) => {
    const m = $('#menu');
    if (m) {
      const bs = $$('button', m); const i = bs.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); m.ancla?.focus(); m.remove(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ACC.buscar(); }
  });
  // Filtro de listas: <input data-filtra="#lista">
  document.addEventListener('input', (e) => {
    const q = e.target.dataset?.filtra; if (!q) return;
    const b = llano(e.target.value); let n = 0;
    $$(`${q} [data-t]`).forEach((f) => { f.hidden = !llano(f.dataset.t).includes(b); if (!f.hidden) n += 1; });
    const v = $(`${q} .sin-nada`); if (v) v.hidden = n > 0;
  });

  // Barrita de arriba para pasar de un diseño a otro (no es parte del diseño).
  const DISENIOS = [
    ['01-barra-completa', 'Barra completa'], ['02-menu-superior', 'Menú superior'], ['03-bandeja', 'Bandeja'], ['04-mostrador', 'Mostrador'],
    ['05-agenda-central', 'Agenda central'], ['06-tablero', 'Tablero'], ['07-escritorio', 'Mesa de trabajo'],
    ['08-milo-al-lado', 'Milo al lado'], ['09-encargado', 'Encargado'], ['10-parte-del-dia', 'Parte del día'],
  ];
  function montar(fn, { alIniciar } = {}) {
    pintor = fn;
    const yo = DISENIOS.findIndex(([f]) => decodeURIComponent(location.pathname).includes(f));
    if (window.top === window && yo >= 0) {
      const url = (i) => `${DISENIOS[(i + 10) % 10][0]}.html`;
      const n = document.createElement('nav'); n.id = 'cambiar'; n.setAttribute('aria-label', 'Cambiar de propuesta');
      n.innerHTML = `<a href="index.html">Ver las 10</a><span>${yo + 1} de 10: <b>${DISENIOS[yo][1]}</b></span><span class="flechas"><a href="${url(yo - 1)}">Anterior</a><a href="${url(yo + 1)}">Siguiente</a></span>`;
      document.body.prepend(n); document.body.classList.add('con-cambiar');
    }
    const [p, arg = ''] = decodeURIComponent(location.hash.slice(1)).split('/');
    if (p && (p === 'inicio' || BT.P[p])) ruta = { p, arg };
    alIniciar?.(); pintar();
  }

  window.BT = {
    S, $, $$, esc, plata, hora, llano, plural, ic, marca, milo, btn, mas, uno, cli, serv, prof, deDia, porCobrar, suma, caja, comisiones, libres, deuda, DIAS,
    pintar, ir, hacer, toast, hoja, cerrarHojas, form, clienteDe, menu, ACC, MENUS, P: {}, montar, DISENIOS, alCambiar, ruta: () => ruta,
  };
})();
