// Mesa de trabajo: el mismo menú que la app real y una pantalla por vez; si querés, la dividís en paneles.
// Las posiciones se guardan en fracciones (0 a 1), así valen para cualquier resolución.
(() => {
  const B = window.BT;
  const { $, $$, esc, plata, llano, ic, marca, btn, caja, ACC, P } = B;
  const s = () => B.S;
  const app = $('#app');
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Qué se puede abrir ────────────────────────────────────────
  const V = {
    hoy: { t: 'Hoy', i: 'zap', peso: 8 }, negocio: { t: 'Negocio', i: 'store', peso: 3 }, agenda: { t: 'Agenda', i: 'calendar', peso: 9 }, mostrador: { t: 'Vender', i: 'basket', peso: 6 },
    caja: { t: 'Caja', i: 'cash', peso: 5 }, clientes: { t: 'Clientes', i: 'users', peso: 7 }, numeros: { t: 'Números', i: 'trendingUp', peso: 7 },
    milo: { t: 'Charla con Milo', i: 'sparkles', peso: 1 }, mensajes: { t: 'Mensajes', i: 'message', peso: 3 }, stock: { t: 'Stock', i: 'package', peso: 4 },
    servicios: { t: 'Servicios', i: 'scissors', peso: 2 }, presupuestos: { t: 'Presupuestos', i: 'fileText', peso: 2 }, clases: { t: 'Clases y pases', i: 'gift', peso: 2 },
    pagina: { t: 'Tu página', i: 'store', peso: 3 }, ajustes: { t: 'Ajustes', i: 'settings', peso: 2 }, historial: { t: 'Historial', i: 'clock', peso: 1 },
  };
  // Las mismas cinco secciones que la app real (lib/menu.js). Negocio abre una portada, como allá.
  const SECCIONES = {
    hoy: { t: 'Hoy', i: 'zap', p: ['hoy', 'milo'] },
    agenda: { t: 'Agenda', i: 'calendar', p: ['agenda', 'clases'] },
    caja: { t: 'Caja', i: 'cash', p: ['caja', 'mostrador'] },
    clientes: { t: 'Clientes', i: 'users', p: ['clientes', 'mensajes'] },
    negocio: { t: 'Negocio', i: 'store', p: ['negocio', 'servicios', 'stock', 'presupuestos', 'numeros', 'pagina', 'ajustes', 'historial'] },
  };
  // Pestañas: pantalla, vista y nombre.
  const PESTANIAS = {
    hoy: [['hoy', '', 'Panel'], ['milo', '', 'Milo']],
    agenda: [['agenda', '', 'Turnos'], ['clases', '', 'Clases y pases']],
    caja: [['caja', 'cobrar', 'Cobrar'], ['mostrador', '', 'Vender'], ['caja', 'fiado', 'Fiado'], ['caja', 'gastos', 'Gastos'], ['caja', 'movimientos', 'Movimientos']],
    clientes: [['clientes', '', 'Clientes'], ['mensajes', '', 'Mensajes']],
    negocio: [],
  };
  // Un aviso corto la primera vez que entrás a cada sección.
  const CONSEJOS = {
    hoy: 'Acá aparece lo urgente. Si ahora no podés, tocá "Ahora no".',
    agenda: 'Cada turno tiene su botón. En "Por persona" se pueden arrastrar.',
    caja: 'Elegí cómo te pagan y tocá Cobrar. Siempre podés deshacer.',
    clientes: 'Tocá un nombre para ver su ficha.',
    negocio: 'Lo que no usás todos los días está acá, agrupado.',
  };
  const titulo = (id) => ({ hoy: 'Buenas tardes, Juan', caja: 'Caja de hoy', mostrador: 'Caja de hoy' })[id] || V[id].t;
  const bajada = (id) => ({ hoy: 'Jueves, 17 de diciembre', agenda: B.plural(B.deDia().length, 'turno hoy', 'turnos hoy'), clientes: `${s().clientes.length} en total` })[id] || '';
  const seccionDe = (id) => Object.keys(SECCIONES).find((k) => SECCIONES[k].p.includes(id));
  const SUGERIDAS = ['agenda', 'caja', 'mostrador', 'clientes', 'numeros', 'mensajes'];
  const ESPACIOS = { Resolver: ['hoy', 'milo'], Atender: ['agenda', 'mostrador'], 'Cerrar el día': ['caja', 'numeros'], Clientes: ['clientes', 'mensajes'] };

  // ── Estado de la mesa ─────────────────────────────────────────
  let paneles = []; // { id, r: {x,y,w,h}, usado, arg, mini }
  let modo = 'una', auto = true, reloj = 1, foco = null, espacio = '', propios = {}, ayudaZona = null;
  const ultima = {};
  let leidos = [];
  try { leidos = JSON.parse(localStorage.getItem('bt-consejos')) || []; } catch {}
  const R = (x, y, w, h) => ({ x, y, w, h });
  const ZONAS = {
    llena: R(0, 0, 1, 1), izq: R(0, 0, .5, 1), der: R(.5, 0, .5, 1), arriba: R(0, 0, 1, .5), abajo: R(0, .5, 1, .5),
    si: R(0, 0, .5, .5), sd: R(.5, 0, .5, .5), ii: R(0, .5, .5, .5), id: R(.5, .5, .5, .5),
    t1: R(0, 0, 1 / 3, 1), t2: R(1 / 3, 0, 1 / 3, 1), t3: R(2 / 3, 0, 1 / 3, 1), g: R(0, 0, 2 / 3, 1), ch: R(2 / 3, 0, 1 / 3, 1),
  };
  const RESTOS = { llena: [], izq: [ZONAS.der], der: [ZONAS.izq], arriba: [ZONAS.abajo], abajo: [ZONAS.arriba], si: [ZONAS.der, ZONAS.ii], sd: [ZONAS.izq, ZONAS.id], ii: [ZONAS.der, ZONAS.si], id: [ZONAS.izq, ZONAS.sd], t1: [ZONAS.t2, ZONAS.t3], t2: [ZONAS.t1, ZONAS.t3], t3: [ZONAS.t1, ZONAS.t2], g: [ZONAS.ch], ch: [ZONAS.g] };
  const NOMBRE_ZONA = { llena: 'Pantalla completa', izq: 'Mitad izquierda', der: 'Mitad derecha', arriba: 'Mitad de arriba', abajo: 'Mitad de abajo', si: 'Esquina arriba izquierda', sd: 'Esquina arriba derecha', ii: 'Esquina abajo izquierda', id: 'Esquina abajo derecha', t1: 'Tercio izquierdo', t2: 'Tercio del medio', t3: 'Tercio derecho', g: 'Dos tercios', ch: 'Un tercio a la derecha' };

  const lienzo = () => $('#lienzo');
  const medida = () => { const r = lienzo().getBoundingClientRect(); return { w: r.width || 1200, h: r.height || 700, left: r.left, top: r.top }; };
  const chico = () => medida().w < 760;
  const cupo = () => { const { w } = medida(); return modo === 'una' || w < 760 ? 1 : w < 1100 ? 2 : w < 1800 ? 3 : 4; };
  const visibles = () => paneles.filter((p) => !p.mini);
  const panel = (id) => paneles.find((p) => p.id === id);
  const usar = (p) => { p.usado = ++reloj; foco = p.id; };

  // ── Acomodar ──────────────────────────────────────────────────
  function plantilla(n) {
    const { w, h } = medida();
    if (n <= 1) return [ZONAS.llena];
    if (w < h) return Array.from({ length: n }, (_, i) => R(0, i / n, 1, 1 / n));
    if (n === 2) return [R(0, 0, .6, 1), R(.6, 0, .4, 1)];
    if (w / h > 2.1) return Array.from({ length: n }, (_, i) => R(i / n, 0, 1 / n, 1));
    if (n === 3) return [R(0, 0, .56, 1), R(.56, 0, .44, .5), R(.56, .5, .44, .5)];
    return [ZONAS.si, ZONAS.sd, ZONAS.ii, ZONAS.id];
  }
  function acomodar() {
    const vis = visibles().sort((a, b) => b.usado - a.usado);
    vis.slice(cupo()).forEach((p) => { p.mini = true; });
    const quedan = visibles().sort((a, b) => V[b.id].peso - V[a.id].peso || a.usado - b.usado);
    plantilla(quedan.length).forEach((r, i) => { if (quedan[i]) quedan[i].r = { ...r }; });
  }
  // El panel "p" se pega a una zona y los demás ocupan lo que sobra.
  function aZona(p, z) {
    modo = z === 'llena' ? 'una' : 'varias'; p.mini = false; p.r = { ...ZONAS[z] }; usar(p); auto = false; ayudaZona = null;
    const otros = visibles().filter((x) => x !== p).sort((a, b) => b.usado - a.usado);
    const libres = RESTOS[z];
    if (!libres.length) otros.forEach((x) => { x.mini = true; });
    else otros.forEach((x, i) => {
      if (i < libres.length - 1) x.r = { ...libres[i] };
      else {
        const ult = libres[libres.length - 1]; const n = otros.length - libres.length + 1; const k = i - libres.length + 1;
        if (k >= 2) x.mini = true; else x.r = R(ult.x, ult.y + (ult.h / Math.min(n, 2)) * k, ult.w, ult.h / Math.min(n, 2));
      }
    });
    if (otros.length < libres.length) ayudaZona = libres[otros.length];
  }

  function abrir(id, arg = '', origen) {
    if (id === 'inicio') id = 'hoy';
    if (id === 'productos' || id === 'compras') id = 'stock';
    if (!V[id]) return;
    B.cerrarHojas();
    let p = panel(id);
    if (p && !p.mini) { if (arg !== '') p.arg = arg; usar(p); B.pintar(); if (modo === 'varias') latir(id); return; }
    const nuevo = !p;
    if (!p) { p = { id, r: { ...ZONAS.llena }, arg: '', usado: 0, mini: false }; paneles.push(p); }
    if (arg !== '') p.arg = arg;
    p.mini = false;
    if (chico() || modo === 'una') { paneles.forEach((x) => { if (x !== p) x.mini = true; }); p.r = { ...ZONAS.llena }; } else if (ayudaZona) { p.r = { ...ayudaZona }; ayudaZona = null; } else if (auto) { usar(p); acomodar(); } else {
      const base = panel(foco) && !panel(foco).mini && foco !== id ? panel(foco) : visibles().find((x) => x !== p);
      if (!base) p.r = { ...ZONAS.llena };
      else {
        const { w, h } = medida(); const r = base.r;
        const lado = r.w * w >= r.h * h;
        if ((lado && (r.w * w) / 2 >= 320) || (!lado && (r.h * h) / 2 >= 220)) {
          p.r = lado ? R(r.x + r.w / 2, r.y, r.w / 2, r.h) : R(r.x, r.y + r.h / 2, r.w, r.h / 2);
          base.r = lado ? R(r.x, r.y, r.w / 2, r.h) : R(r.x, r.y, r.w, r.h / 2);
        } else { p.r = { ...r }; base.mini = true; }
      }
    }
    usar(p); B.pintar();
    animarEntrada(id, origen || riel(id), nuevo);
  }
  function cerrar(id, minimizar) {
    const el = $(`[data-panel="${id}"]`);
    const p = panel(id);
    let hecho = false;
    const fin = () => {
      if (hecho) return;
      hecho = true;
      if (minimizar) p.mini = true; else paneles = paneles.filter((x) => x !== p);
      el?.remove(); ayudaZona = null;
      if (auto) acomodar(); else rellenarHueco(p.r);
      foco = visibles().sort((a, b) => b.usado - a.usado)[0]?.id || null;
      B.pintar();
    };
    if (!el || quieto()) return fin();
    const destino = riel(id);
    const a = el.getBoundingClientRect(); const b = destino?.getBoundingClientRect();
    el.style.pointerEvents = 'none';
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: minimizar && b ? `translate(${b.x - a.x - a.width / 2}px, ${b.y - a.y - a.height / 2}px) scale(.08)` : 'scale(.94)' }], { duration: minimizar ? 260 : 150, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = fin;
    setTimeout(fin, 320); // si el navegador pausa las animaciones, igual se cierra
  }
  // Al cerrar en modo manual, el vecino que comparte borde completo se estira.
  function rellenarHueco(g) {
    const igual = (a, b) => Math.abs(a - b) < .01;
    const v = visibles().find((p) => (igual(p.r.y, g.y) && igual(p.r.h, g.h) && (igual(p.r.x + p.r.w, g.x) || igual(g.x + g.w, p.r.x))) || (igual(p.r.x, g.x) && igual(p.r.w, g.w) && (igual(p.r.y + p.r.h, g.y) || igual(g.y + g.h, p.r.y))));
    if (!v) { if (visibles().length) { auto = true; acomodar(); } return; }
    const x = Math.min(v.r.x, g.x), y = Math.min(v.r.y, g.y);
    v.r = R(x, y, Math.max(v.r.x + v.r.w, g.x + g.w) - x, Math.max(v.r.y + v.r.h, g.y + g.h) - y);
  }

  const riel = (id) => $(`#riel [data-seccion="${seccionDe(id)}"]`);
  function animarEntrada(id, origen) {
    const el = $(`[data-panel="${id}"]`);
    if (!el || quieto() || modo === 'una') return; // cambiar de sección es algo de todo el día: sin animación
    const b = origen?.getBoundingClientRect?.();
    const c = lienzo().getBoundingClientRect(); const r = panel(id).r;
    const cx = c.x + (r.x + r.w / 2) * c.width, cy = c.y + (r.y + r.h / 2) * c.height;
    el.animate([{ opacity: 0, transform: b ? `translate(${(b.x + b.width / 2 - cx) * .35}px, ${(b.y + b.height / 2 - cy) * .35}px) scale(.82)` : 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  function latir(id) {
    const el = $(`[data-panel="${id}"]`);
    if (el && !quieto()) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.012)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
  }

  // ── Espacios guardados ────────────────────────────────────────
  function usarEspacio(n) {
    espacio = n; modo = 'varias'; auto = true; ayudaZona = null;
    const antes = new Set(visibles().map((p) => p.id));
    paneles.forEach((p) => { p.mini = true; });
    if (propios[n]) {
      propios[n].forEach((g) => { let p = panel(g.id); if (!p) { p = { id: g.id, arg: '', usado: 0 }; paneles.push(p); } p.mini = false; p.r = { ...g.r }; usar(p); });
      auto = false;
      if (chico()) acomodar();
    } else {
      const ids = (ESPACIOS[n] || ['hoy']).slice(0, cupo());
      [...ids].reverse().forEach((id) => { let p = panel(id); if (!p) { p = { id, arg: '', r: { ...ZONAS.llena }, usado: 0 }; paneles.push(p); } p.mini = false; usar(p); });
      acomodar();
    }
    $$('[data-panel]').forEach((el) => { if (panel(el.dataset.panel)?.mini !== false) el.remove(); });
    B.pintar();
    visibles().forEach((p, i) => { if (!antes.has(p.id)) setTimeout(() => animarEntrada(p.id), i * 45); });
  }
  ACC.espacio = (n) => usarEspacio(n);
  ACC.guardarEspacio = () => B.form({ titulo: 'Guardar este acomodo', campos: [{ k: 'n', l: 'Nombre', ej: 'Sábados' }], boton: 'Guardar espacio', listo: (v) => { const n = v.n.trim().replace(/:/g, ' '); propios[n] = visibles().map((p) => ({ id: p.id, r: { ...p.r } })); espacio = n; guardar(); B.pintar(); B.toast(`Espacio "${n}" guardado`); } });
  ACC.borrarEspacio = (n) => { delete propios[n]; guardar(); usarEspacio('Resolver'); };

  const guardar = () => { try { localStorage.setItem('bt-mesa3', JSON.stringify({ paneles: paneles.map(({ id, r, mini, usado }) => ({ id, r, mini, usado })), modo, auto, espacio, propios })); } catch {} };
  function recuperar() {
    try {
      const g = JSON.parse(localStorage.getItem('bt-mesa3'));
      if (!g) return false;
      propios = g.propios || {}; modo = g.modo === 'varias' ? 'varias' : 'una'; auto = g.auto !== false; espacio = g.espacio || '';
      paneles = (g.paneles || []).filter((p) => V[p.id] && p.r).map((p) => ({ ...p, arg: '' }));
      reloj = Math.max(1, ...paneles.map((p) => p.usado || 0));
      return visibles().length > 0;
    } catch { return false; }
  }

  // ── Armazón (se crea una sola vez) ────────────────────────────
  app.innerHTML = `<div class="mesa">
    <aside class="lateral">
      <button type="button" class="local" data-a="ir:hoy">${marca(36)}<span><b>Barbería Demo</b><small>Cuenta de prueba</small></span></button>
      <button type="button" class="buscar" data-a="buscar" aria-label="Buscar (Ctrl K)">${ic('search', 19)}<span>Buscar</span><kbd>Ctrl K</kbd></button>
      <button type="button" class="nuevo" data-a="nuevo" aria-haspopup="menu">${ic('plus', 21)}<span>Nuevo</span></button>
      <nav class="riel" id="riel" aria-label="Secciones"></nav>
      <div class="pie" id="pie"></div>
    </aside>
    <div class="division" id="division" hidden><nav class="espacios" id="espacios" aria-label="Acomodos guardados"></nav><button type="button" class="btn q" data-a="auto">${ic('grid', 16)}<span>Acomodar</span></button><button type="button" class="btn" data-a="dividir">${ic('expand', 16)}<span>Una sola pantalla</span></button></div>
    <main class="zona-lienzo"><div id="lienzo" class="lienzo"></div><div id="fantasma" class="fantasma" hidden></div></main>
  </div><div id="tip" role="tooltip" hidden></div>`;

  function pintarMesa() {
    const activa = seccionDe(panel(foco)?.id);
    const boton = ([k, v]) => `<button type="button" data-seccion="${k}" data-riel="${v.p[0]}" data-a="seccion:${k}" ${k === activa ? 'class="abierta" aria-current="page"' : ''}>${ic(v.i, 22)}<span>${v.t}</span></button>`;
    const l = Object.entries(SECCIONES).map(boton);
    $('#riel').innerHTML = `${l[0]}${l[1]}<button type="button" class="mas-movil" data-a="nuevo" aria-label="Nuevo">${ic('plus', 24)}<span>Nuevo</span></button>${l[2]}${l[3]}<hr>${l[4]}`;
    const n = B.pendientes().length;
    $('#pie').innerHTML = `<button type="button" data-a="miloAlternar">${B.milo(24)}<span>Milo</span>${n ? `<i>${n}</i>` : ''}</button><button type="button" data-a="cuenta" aria-haspopup="menu"><b class="inicial">J</b><span>Juan<small>Dueño</small></span></button>`;
    const varias = modo === 'varias' && !chico();
    $('.mesa').dataset.modo = varias ? 'varias' : 'una';
    $('#division').hidden = !varias;
    $('#espacios').innerHTML = [...Object.keys(ESPACIOS), ...Object.keys(propios)].map((k) => `<button type="button" data-a="espacio:${esc(k)}" ${k === espacio ? 'aria-current="true"' : ''}>${esc(k)}</button>`).join('') + `<button type="button" class="mas" data-a="${propios[espacio] ? `borrarEspacio:${esc(espacio)}` : 'guardarEspacio'}" title="${propios[espacio] ? 'Borrar este acomodo' : 'Guardar este acomodo'}" aria-label="${propios[espacio] ? 'Borrar este acomodo' : 'Guardar este acomodo'}">${ic(propios[espacio] ? 'trash' : 'save', 16)}</button>`;

    const L = lienzo();
    visibles().forEach((p) => {
      let el = $(`[data-panel="${p.id}"]`, L);
      if (!el) {
        el = document.createElement('section');
        el.className = 'panel'; el.dataset.panel = p.id; el.setAttribute('aria-label', V[p.id].t);
        el.innerHTML = `<header class="cab"><div class="tit"></div><button type="button" class="btn q como" data-a="comoSe:${p.id}">${ic('info', 17)}<span>¿Cómo se hace?</span></button><button type="button" class="btn q partir" data-a="dividir">${ic('grid', 17)}<span>Dividir</span></button><button type="button" class="btn ico" data-a="zonas:${p.id}" aria-label="Elegir dónde va ${V[p.id].t}" aria-haspopup="menu">${ic('grid', 16)}</button><button type="button" class="btn ico solo-grande" data-a="completa:${p.id}" aria-label="Pantalla completa">${ic('expand', 16)}</button><button type="button" class="btn ico solo-grande" data-a="mini:${p.id}" aria-label="Guardar ${V[p.id].t} en la barra">${ic('minus', 16)}</button><button type="button" class="btn ico" data-a="cerrarPanel:${p.id}" aria-label="Cerrar ${V[p.id].t}">${ic('x', 18)}</button></header><nav class="sub" aria-label="Pantallas de la sección"></nav><div class="cuerpo" tabindex="-1"></div>${['n', 's', 'e', 'o', 'se'].map((d) => `<span class="asa asa-${d}" data-asa="${d}"></span>`).join('')}`;
        L.append(el);
      }
      el.classList.toggle('activo', p.id === foco);
      const sec = seccionDe(p.id);
      ultima[sec] = p.id;
      $('.tit', el).innerHTML = `${p.id !== sec && sec === 'negocio' ? `<button type="button" class="volver-sec" data-a="pestania:${p.id}:negocio">${ic('chevronLeft', 16)}Negocio</button>` : ''}<h2>${esc(titulo(p.id))}</h2>${bajada(p.id) ? `<p>${esc(bajada(p.id))}</p>` : ''}`;
      const vista = p.id === 'caja' ? p.arg || 'cobrar' : '';
      $('.sub', el).innerHTML = PESTANIAS[sec].map(([k, a, t]) => `<button type="button" data-a="pestania:${p.id}:${k}:${a}" ${k === p.id && a === vista ? 'aria-current="page"' : ''}>${t}</button>`).join('');
      posicionar(el, p.r);
      const consejo = modo === 'una' && !leidos.includes(sec) && p.id === SECCIONES[sec].p[0] ? `<div class="consejo">${B.milo(26)}<p>${CONSEJOS[sec]}</p>${btn('Entendido', `leido:${sec}`, 'q')}</div>` : '';
      $('.cuerpo', el).innerHTML = consejo + P[p.id](p.arg);
    });
    $$('[data-panel]', L).forEach((el) => { const p = panel(el.dataset.panel); if (!p || p.mini) el.remove(); });
    $('.hueco-zona', L)?.remove();
    $('.sin-paneles', L)?.remove();
    if (ayudaZona && !chico()) {
      const d = document.createElement('div'); d.className = 'hueco-zona'; posicionar(d, ayudaZona);
      d.innerHTML = `<div><p>Acá entra otra pantalla</p><div class="acciones">${SUGERIDAS.filter((id) => !panel(id) || panel(id).mini).map((id) => btn(V[id].t, `vista:${id}`, '', V[id].i)).join('')}</div>${btn('Dejar así', 'sinHueco', 'q')}</div>`;
      L.append(d);
    }
    if (!visibles().length) L.insertAdjacentHTML('beforeend', `<div class="sin-paneles">${B.milo(56)}<h1>Mesa libre</h1><p>Elegí una sección en la barra, o pedime algo arriba.</p><div class="acciones">${btn('Ir a Hoy', 'ir:hoy', 'p', 'zap')}</div></div>`);
    B.mascota.pintar();
    guardar();
  }
  function posicionar(el, r) {
    Object.assign(el.style, { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` });
  }

  // ── Acciones de la mesa ───────────────────────────────────────
  ACC.ir = (p, a) => abrir(p, typeof a === 'string' ? a : '');
  ACC.vista = (id) => abrir(id);
  ACC.seccion = (k) => abrir(SECCIONES[k].p[0], k === 'caja' ? 'cobrar' : '');
  // Cambiar de pestaña reemplaza la pantalla en el mismo lugar.
  ACC.pestania = (de, a, vista) => {
    const p = panel(de); if (!p) return;
    const arg = typeof vista === 'string' ? vista : '';
    if (de !== a) {
      const otro = panel(a);
      if (otro && !otro.mini) return abrir(a, arg);
      paneles = paneles.filter((x) => x.id !== a);
      $(`[data-panel="${de}"]`)?.remove();
      p.id = a; delete p.antes;
    }
    p.arg = arg; usar(p); B.pintar();
    $(`[data-panel="${a}"] .sub [aria-current]`)?.focus();
  };
  ACC.dividir = () => {
    ayudaZona = null;
    if (modo === 'varias') { modo = 'una'; auto = true; acomodar(); return B.pintar(); }
    const p = panel(foco) || panel('hoy');
    if (!p) return abrir('hoy');
    aZona(p, 'izq'); B.pintar();
  };
  ACC.nuevo = (el) => B.menu([['Cobrar un turno', 'cobro', 'cash'], ['Dar un turno', 'turno', 'calendar'], ['Vender un producto', 'vender', 'basket'], ['Anotar un gasto', 'gasto', 'receipt'], ['Sumar un cliente', 'cliente', 'user']], el);
  ACC.cuenta = (el) => B.menu([['Cómo se usa', 'atajos', 'info'], ['Modo claro u oscuro', 'tema', 'moon'], ['Letra grande o normal', 'letra', 'eye'], !chico() && ['Dividir la pantalla', 'dividir', 'grid'], ['Ajustes del negocio', 'ir:ajustes', 'settings'], ['Mostrar los consejos otra vez', 'consejos', 'sparkles']], el);
  ACC.leido = (k) => { leidos.push(k); try { localStorage.setItem('bt-consejos', JSON.stringify(leidos)); } catch {} B.pintar(); };
  ACC.consejos = () => { leidos = []; try { localStorage.removeItem('bt-consejos'); } catch {} abrir('hoy'); B.pintar(); };
  // "¿Cómo se hace?": Milo lo muestra sobre la pantalla.
  const AYUDAS = { hoy: ['cobrar', 'turno', 'gasto', 'cliente'], agenda: ['turno'], caja: ['cobrar', 'fiado', 'gasto'], clientes: ['cliente'], negocio: ['precio'] };
  ACC.comoSe = (id, el) => B.menu(AYUDAS[seccionDe(id)].map((k) => [B.mascota.GUIAS[k].t, `guia:${k}`, 'arrowRight']), el);
  ACC.cerrarPanel = (id) => cerrar(id);
  ACC.mini = (id) => cerrar(id, true);
  ACC.sinHueco = () => { ayudaZona = null; B.pintar(); };
  ACC.auto = () => { auto = true; ayudaZona = null; acomodar(); B.pintar(); B.toast('Paneles acomodados'); };
  ACC.completa = (id) => {
    const p = panel(id);
    if (p.antes) { Object.entries(p.antes.otros).forEach(([k, r]) => { const x = panel(k); if (x) { x.mini = false; x.r = r; } }); p.r = p.antes.r; auto = p.antes.auto; delete p.antes; usar(p); B.pintar(); return; }
    p.antes = { r: { ...p.r }, auto, otros: Object.fromEntries(visibles().filter((x) => x !== p).map((x) => [x.id, { ...x.r }])) };
    aZona(p, 'llena'); B.pintar();
  };
  ACC.zona = (id, z) => { delete panel(id).antes; aZona(panel(id), z); B.pintar(); };
  ACC.zonas = (id, el) => {
    $('#menu')?.remove();
    const m = document.createElement('div'); m.id = 'menu'; m.className = 'zonas'; m.setAttribute('role', 'menu');
    const mini = (z) => { const r = ZONAS[z]; return `<button type="button" role="menuitem" data-a="zona:${id}:${z}" title="${NOMBRE_ZONA[z]}" aria-label="${NOMBRE_ZONA[z]}"><i style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%"></i></button>`; };
    m.innerHTML = ['llena', 'izq', 'der', 'arriba', 'abajo', 'si', 'sd', 'ii', 'id', 't1', 't2', 't3', 'g', 'ch'].map(mini).join('');
    document.body.append(m);
    const r = el.getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`;
    m.style.top = `${Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8)}px`;
    m.ancla = el; $('button', m).focus();
  };
  ACC.vista2 = (id) => abrir(id);
  ACC.atajos = () => B.hoja('Cómo se usa', `<div class="bloque">${[['Las 5 secciones', 'Hoy, Agenda, Caja, Clientes y Negocio.'], ['Milo', 'Tocá al muñeco. Entiende lo que pasó y en "Te muestro cómo" te señala los botones. Se puede arrastrar o esconder.'], ['Nuevo', 'Cobrar, dar turno, vender, anotar gasto o sumar cliente, desde cualquier pantalla.'], ['Dividir', 'Muestra dos o más pantallas juntas. "Una sola" vuelve atrás.'], ['Arrastrá el título', 'A un borde: mitad. A una esquina: un cuarto. Arriba: pantalla completa. Sobre otro panel: cambian de lugar.'], ['Arrastrá la línea entre paneles', 'Se achica uno y se agranda el otro.'], ['Doble clic en el título', 'Pantalla completa y volver.'], ['Ctrl K', 'Hablarle a Milo o buscar.'], ['Ctrl Alt y flechas', 'Pegar el panel activo a un lado.'], ['Ctrl Alt Enter', 'Pantalla completa del panel activo.'], ['Alt W', 'Cerrar el panel activo.'], ['Alt 1 a 5', 'Abrir las secciones de la barra.'], ['En la agenda', 'Arrastrá un turno para moverlo.']].map(([a, b]) => `<div class="fila"><div class="grow"><b>${a}</b><small>${b}</small></div></div>`).join('')}</div>`);

  // ── Arrastrar paneles (desde el título o desde la barra) ──────
  const fantasma = $('#fantasma');
  function zonaEn(x, y) {
    const c = medida(); const px = x - c.left, py = y - c.top;
    if (px < -80 || py < -70 || px > c.w + 20 || py > c.h + 20) return null;
    const b = Math.max(28, Math.min(90, c.w * .06)), e = Math.max(110, c.w * .12);
    const izq = px < b, der = px > c.w - b, arr = py < b, aba = py > c.h - b;
    if ((izq && py < e) || (arr && px < e)) return 'si';
    if ((der && py < e) || (arr && px > c.w - e)) return 'sd';
    if ((izq && py > c.h - e) || (aba && px < e)) return 'ii';
    if ((der && py > c.h - e) || (aba && px > c.w - e)) return 'id';
    return arr ? 'llena' : izq ? 'izq' : der ? 'der' : aba ? 'abajo' : null;
  }
  function panelEn(x, y, menos) {
    const c = medida();
    return visibles().find((p) => p.id !== menos && x >= c.left + p.r.x * c.w && x <= c.left + (p.r.x + p.r.w) * c.w && y >= c.top + p.r.y * c.h && y <= c.top + (p.r.y + p.r.h) * c.h);
  }
  function marcarDestino(z, sobre) {
    if (!z && !sobre) { fantasma.hidden = true; return; }
    const c = medida(); const r = z ? ZONAS[z] : sobre.r; const pad = lienzo().parentElement.getBoundingClientRect();
    Object.assign(fantasma.style, { left: `${c.left - pad.left + r.x * c.w + 5}px`, top: `${c.top - pad.top + r.y * c.h + 5}px`, width: `${r.w * c.w - 10}px`, height: `${r.h * c.h - 10}px` });
    fantasma.dataset.txt = z ? NOMBRE_ZONA[z] : 'Cambiar de lugar';
    fantasma.hidden = false;
  }
  function arrastrar(e, id, desdeRiel) {
    if (chico() || e.button || (modo === 'una' && !desdeRiel)) return;
    const x0 = e.clientX, y0 = e.clientY; let movio = false, z = null, sobre = null;
    const el = $(`[data-panel="${id}"]`);
    const mover = (m) => {
      const dx = m.clientX - x0, dy = m.clientY - y0;
      if (!movio && Math.hypot(dx, dy) < 7) return;
      if (!movio) { movio = true; document.body.classList.add('arrastrando'); el?.classList.add('volando'); }
      if (el && !desdeRiel) el.style.transform = `translate(${dx}px, ${dy}px) scale(.98)`;
      z = zonaEn(m.clientX, m.clientY);
      sobre = z ? null : panelEn(m.clientX, m.clientY, id);
      marcarDestino(z, sobre);
    };
    const soltar = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
      document.body.classList.remove('arrastrando'); fantasma.hidden = true; el?.classList.remove('volando'); if (el) el.style.transform = '';
      if (!movio) return;
      if (desdeRiel) tragarClic();
      if (!z && !sobre) return;
      let p = panel(id); if (!p) { p = { id, arg: '', r: { ...ZONAS.llena }, usado: 0, mini: true }; paneles.push(p); }
      delete p.antes;
      if (z) aZona(p, z);
      else if (p.mini) { p.r = { ...sobre.r }; p.mini = false; sobre.mini = true; auto = false; usar(p); } else { [p.r, sobre.r] = [sobre.r, p.r]; auto = false; usar(p); }
      B.pintar(); latir(id);
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  }
  // Después de arrastrar, el clic que dispara el navegador no tiene que hacer nada.
  let tragar = false;
  const tragarClic = () => { tragar = true; setTimeout(() => { tragar = false; }, 60); };
  addEventListener('click', (e) => { if (tragar) { e.stopPropagation(); e.preventDefault(); } }, true);

  // ── Redimensionar: los paneles que comparten la línea se mueven juntos ──
  function redimensionar(e, id, dir) {
    if (chico() || modo === 'una') return;
    e.preventDefault();
    const c = medida(); const p = panel(id);
    const ejes = dir === 'se' ? ['e', 's'] : [dir];
    const planes = ejes.map((d) => {
      const h = d === 'e' || d === 'o';
      const [pos, tam] = h ? ['x', 'w'] : ['y', 'h'];
      const linea = d === 'e' || d === 's' ? p.r[pos] + p.r[tam] : p.r[pos];
      if (linea < .01 || linea > .99) return null;
      const antes = visibles().filter((q) => Math.abs(q.r[pos] + q.r[tam] - linea) < .012);
      const despues = visibles().filter((q) => Math.abs(q.r[pos] - linea) < .012);
      const min = Math.min(.5, (h ? 280 : 170) / (h ? c.w : c.h));
      const desde = Math.max(0, ...antes.map((q) => q.r[pos] + min));
      const hasta = Math.min(1, ...despues.map((q) => q.r[pos] + q.r[tam] - min));
      return { h, pos, tam, antes: antes.map((q) => [q, { ...q.r }]), despues: despues.map((q) => [q, { ...q.r }]), linea, desde, hasta: Math.max(desde, hasta) };
    }).filter(Boolean);
    if (!planes.length) return;
    document.body.classList.add('arrastrando', 'estirando');
    const mover = (m) => {
      planes.forEach((pl) => {
        let n = pl.h ? (m.clientX - c.left) / c.w : (m.clientY - c.top) / c.h;
        const iman = [1 / 3, .5, 2 / 3].find((k) => Math.abs(k - n) < .018);
        n = Math.max(pl.desde, Math.min(pl.hasta, iman ?? n));
        pl.antes.forEach(([q, r]) => { q.r[pl.tam] = n - r[pl.pos]; });
        pl.despues.forEach(([q, r]) => { q.r[pl.pos] = n; q.r[pl.tam] = r[pl.pos] + r[pl.tam] - n; });
      });
      visibles().forEach((q) => { const el = $(`[data-panel="${q.id}"]`); if (el) posicionar(el, q.r); });
    };
    const soltar = () => { removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar); document.body.classList.remove('arrastrando', 'estirando'); auto = false; guardar(); };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  }

  lienzo().addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.panel'); if (!el) return;
    const id = el.dataset.panel;
    if (foco !== id) { usar(panel(id)); $$('.panel').forEach((x) => x.classList.toggle('activo', x === el)); }
    const asa = e.target.closest('[data-asa]');
    if (asa) return redimensionar(e, id, asa.dataset.asa);
    if (e.target.closest('.cab') && !e.target.closest('button')) arrastrar(e, id);
  });
  lienzo().addEventListener('dblclick', (e) => { const c = e.target.closest('.cab'); if (c && !e.target.closest('button') && !chico() && modo === 'varias') ACC.completa(c.parentElement.dataset.panel); });
  $('#riel').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-riel]'); if (b) arrastrar(e, b.dataset.riel, true); });

  addEventListener('keydown', (e) => {
    if ($('dialog[open]')) return;
    const p = panel(foco);
    if (e.ctrlKey && e.altKey && p && !p.mini) {
      const z = { ArrowLeft: 'izq', ArrowRight: 'der', ArrowUp: 'arriba', ArrowDown: 'abajo' }[e.key];
      if (z) { e.preventDefault(); ACC.zona(p.id, z); }
      if (e.key === 'Enter') { e.preventDefault(); ACC.completa(p.id); }
    }
    if (e.altKey && !e.ctrlKey) {
      if (e.key.toLowerCase() === 'w' && p) { e.preventDefault(); cerrar(p.id); }
      const k = Object.keys(SECCIONES)[Number(e.key) - 1]; if (k) { e.preventDefault(); ACC.seccion(k); }
    }
  });

  // ── Buscar (Ctrl K) y, si no está, pedírselo a Milo ───────────
  function opciones(q) {
    const b = llano(q).trim();
    const todo = [
      ['Cobrar un turno', 'cobro', 'cash'], ['Dar un turno', 'turno', 'calendar'], ['Vender un producto', 'vender', 'basket'], ['Anotar un gasto', 'gasto', 'receipt'], ['Sumar un cliente', 'cliente', 'user'], ['Cerrar la caja', 'cerrarCaja', 'lock'],
      ...Object.entries(V).map(([id, v]) => [`Abrir ${v.t}`, `ir:${id}`, v.i]),
      ...s().clientes.map((c) => [`Ficha de ${c.nombre}`, `fichaEn:${c.id}`, 'user']),
    ];
    return (b ? todo.filter(([t]) => llano(t).includes(b)) : todo).slice(0, 7);
  }
  ACC.fichaEn = (id) => abrir('clientes', String(id));
  ACC.buscar = () => {
    const d = B.hoja('Buscar o pedir', '<input class="entrada" id="q" autocomplete="off" placeholder="Un nombre, una pantalla o lo que pasó" aria-label="Buscar"><div id="res" class="resultados"></div>');
    const q = $('#q', d);
    let sel = 0, lista = [];
    const pintarRes = () => {
      const t = q.value.trim();
      lista = [...opciones(t), ...(t ? [['Pedirle a Milo: ' + t, 'milo', 'sparkles']] : [])];
      sel = Math.max(0, Math.min(sel, lista.length - 1));
      $('#res', d).innerHTML = lista.map(([x, , i], k) => `<button type="button" data-k="${k}" class="${k === sel ? 'sel' : ''}">${ic(i)}<span>${esc(x)}</span></button>`).join('');
    };
    const elegir = (k) => {
      const [, a] = lista[k]; const t = q.value; B.cerrarHojas();
      if (a === 'milo') return B.mascota.pedir(t);
      const [fn, ...args] = a.split(':'); ACC[fn](...args);
    };
    q.addEventListener('input', () => { sel = 0; pintarRes(); });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % lista.length; pintarRes(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + lista.length) % lista.length; pintarRes(); }
      if (e.key === 'Enter' && lista[sel]) { e.preventDefault(); elegir(sel); }
    });
    $('#res', d).addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-k]'); if (b) elegir(Number(b.dataset.k)); });
    pintarRes(); q.focus();
  };

  // ── Globo de los gráficos ─────────────────────────────────────
  const tip = $('#tip');
  const mostrarTip = (el) => {
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
    tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 6)}px`;
  };
  addEventListener('pointerover', (e) => { const t = e.target.closest?.('[data-tip]'); if (t) mostrarTip(t); else tip.hidden = true; });
  addEventListener('focusin', (e) => { const t = e.target.closest?.('[data-tip]'); if (t) mostrarTip(t); else tip.hidden = true; });
  addEventListener('scroll', () => { tip.hidden = true; }, true);

  // Al cambiar el tamaño de la ventana, se respeta el cupo de la resolución.
  let espera;
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (auto || chico() || modo === 'una' || visibles().length > cupo()) acomodar(); B.pintar(); }, 140); });

  Object.assign(B, { mesa: { SECCIONES, dividir: () => { if (modo === 'una') ACC.dividir(); }, modo: () => modo, abrir, cerrar, aZona, acomodar, usarEspacio, visibles, paneles: () => paneles, foco: () => foco, ZONAS, V, ESPACIOS, cupo } });

  B.montar(pintarMesa, {
    alIniciar() {
      const pedida = B.ruta().p;
      setTimeout(B.mascota.saludar, 1200);
      if (!recuperar()) setTimeout(() => abrir('hoy'));
      else if (chico() || modo === 'una') acomodar();
      if (pedida !== 'inicio') setTimeout(() => abrir(pedida, B.ruta().arg), 20);
    },
  });
})();
