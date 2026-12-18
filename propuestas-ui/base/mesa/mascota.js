// Milo de cuerpo entero: te mira, saluda, piensa, festeja, se duerme, muestra cómo se hace y conversa.
(() => {
  const B = window.BT;
  const { $, $$, esc, plural, ic, btn, ACC } = B;
  const s = () => B.S;
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Un solo dibujo; los gestos se prenden por data-estado desde el CSS.
  const SVG = `<svg class="bicho" viewBox="0 0 96 104" aria-hidden="true">
    <defs><radialGradient id="milo-piel" cx=".34" cy=".26" r=".95"><stop offset="0" stop-color="#ffec9e"/><stop offset=".55" stop-color="#ffd45e"/><stop offset="1" stop-color="#f4b52e"/></radialGradient></defs>
    <ellipse class="sombra-piso" cx="48" cy="96" rx="25" ry="4.5"/>
    <g class="piernas"><path d="M40 74v14M56 74v14"/><ellipse cx="37.5" cy="91" rx="8.5" ry="4.6"/><ellipse cx="58.5" cy="91" rx="8.5" ry="4.6"/></g>
    <g class="todo">
      <g class="brazo izq"><path d="M22 50q-9 4-9 14"/><circle cx="13" cy="65" r="5.6"/></g>
      <g class="brazo der"><path d="M74 50q9 4 9 14"/><circle cx="83" cy="65" r="5.6"/></g>
      <g class="birome" transform="rotate(34 74 24)"><rect x="71.5" y="6" width="6" height="28" rx="3"/><path d="M72 34h5l-2.5 6z"/></g>
      <rect class="cuerpo-m" x="18" y="18" width="60" height="60" rx="23"/>
      <path class="brillo-m" d="M28 36q2-9 12-11"/>
      <ellipse class="cachete" cx="29" cy="56" rx="5.5" ry="3.4"/><ellipse class="cachete" cx="67" cy="56" rx="5.5" ry="3.4"/>
      <g class="ojos"><ellipse class="blanco" cx="38" cy="45" rx="8.4" ry="9.4"/><ellipse class="blanco" cx="58" cy="45" rx="8.4" ry="9.4"/>
        <g class="pupilas"><circle cx="39" cy="46.5" r="4.4"/><circle cx="57" cy="46.5" r="4.4"/><circle class="luz" cx="40.8" cy="44.4" r="1.5"/><circle class="luz" cx="58.8" cy="44.4" r="1.5"/></g></g>
      <g class="ojos-feliz"><path d="M31 47q7-9 14 0M51 47q7-9 14 0"/></g>
      <g class="ojos-cerrados"><path d="M31 46q7 5 14 0M51 46q7 5 14 0"/></g>
      <g class="cejas"><path d="M31 31l12 3.5M65 31l-12 3.5"/></g>
      <path class="boca sonrisa" d="M40 60q8 7 16 0"/>
      <path class="boca abierta" d="M39 59q9 15 18 0z"/>
      <ellipse class="boca oh" cx="48" cy="63" rx="3.6" ry="4.2"/>
    </g>
    <g class="puntos"><circle cx="34" cy="8" r="3"/><circle cx="48" cy="5" r="3"/><circle cx="62" cy="8" r="3"/></g>
    <g class="suenio"><text x="76" y="18">z</text><text x="86" y="8">z</text></g>
  </svg>`;

  const raiz = document.createElement('div');
  raiz.id = 'milo-vivo';
  raiz.innerHTML = `<div class="globo" hidden></div><section class="charla-milo" role="dialog" aria-label="Chat con Milo" hidden></section><button type="button" class="milo-cuerpo" aria-label="Hablar con Milo" aria-expanded="false">${SVG}<i class="conteo"></i></button><div class="foco-guia" hidden></div>`;

  const q = (x) => $(x, raiz);
  const cuerpo = q('.milo-cuerpo'), carta = q('.charla-milo'), globo = q('.globo'), foco = q('.foco-guia');
  let abierta = false, guia = null, paso = 0, temporal, siesta, escondido = false;
  try { escondido = localStorage.getItem('bt-milo-escondido') === '1'; raiz.dataset.lado = localStorage.getItem('bt-milo-lado') || 'der'; } catch { raiz.dataset.lado = 'der'; }

  // ── Gestos ────────────────────────────────────────────────────
  let base = 'reposo';
  function estado(e, ms) {
    clearTimeout(temporal);
    cuerpo.dataset.estado = e;
    if (ms) temporal = setTimeout(() => { cuerpo.dataset.estado = base; }, ms);
    else base = e;
  }
  const despertar = () => {
    clearTimeout(siesta);
    if (base === 'dormido') { base = 'reposo'; estado('hola', 900); }
    siesta = setTimeout(() => { if (!abierta && !guia) estado('dormido'); }, 60000);
  };
  addEventListener('pointerdown', despertar);
  addEventListener('keydown', despertar);
  // Los ojos siguen el puntero.
  addEventListener('pointermove', (e) => {
    if (quieto() || raiz.hidden) return;
    const r = cuerpo.getBoundingClientRect(); const dx = e.clientX - (r.x + r.width / 2), dy = e.clientY - (r.y + r.height * .42);
    const d = Math.hypot(dx, dy) || 1; const k = Math.min(1, d / 160);
    raiz.style.setProperty('--mx', `${(dx / d) * 2.6 * k}px`); raiz.style.setProperty('--my', `${(dy / d) * 2.6 * k}px`);
  });
  cuerpo.addEventListener('pointerenter', () => { if (!abierta && !guia && base !== 'dormido') estado('hola', 900); });
  B.alCambiar.push(() => estado('feliz', 1100));

  // ── Guías: Milo se para al lado del botón y te lo señala ──────
  const GUIAS = {
    cobrar: { t: 'Cobrar un turno', pasos: [{ ir: ['caja', 'cobrar'], sel: '.cobrar-con', dice: 'Primero elegí cómo te pagan.' }, { sel: '[data-a^="cobrarYa:"]', dice: 'Tocá Cobrar. Si te equivocás, aparece Deshacer.' }] },
    turno: { t: 'Dar un turno', pasos: [{ ir: ['agenda'], sel: '[data-a="turno"]', dice: 'Con este botón das un turno. Elegís persona, servicio y hora libre.' }] },
    gasto: { t: 'Anotar un gasto', pasos: [{ ir: ['caja', 'gastos'], sel: '[data-a="gasto"]', dice: 'Acá anotás lo que salió. Se descuenta solo de la caja.' }] },
    cliente: { t: 'Sumar un cliente', pasos: [{ ir: ['clientes'], sel: '.cuerpo [data-a="cliente"]', dice: 'Solo hace falta el nombre. El celular es opcional.' }] },
    fiado: { t: 'Cobrar un fiado', pasos: [{ ir: ['caja', 'fiado'], sel: '[data-a^="pagar:"]', dice: 'Cuando te pagan, tocá Pagó.' }] },
    precio: { t: 'Cambiar un precio', pasos: [{ ir: ['negocio'], sel: '[data-a="ir:servicios"]', dice: 'Los precios están en Servicios.' }, { ir: ['servicios'], sel: '[data-a^="servicio:"]', dice: 'Tocá Editar en el que quieras cambiar.' }] },
  };
  function ubicar() {
    if (!guia) return;
    const p = guia.pasos[paso]; const el = document.querySelector(`#app ${p.sel}`);
    globo.innerHTML = `<p>${esc(el ? p.dice : 'Ahora no hay nada para hacer acá.')}</p><div><small>${paso + 1} de ${guia.pasos.length}</small>${btn('Salir', 'finGuia', 'q')}${el && paso < guia.pasos.length - 1 ? btn('Siguiente', 'sigGuia', 'p') : btn('Listo', 'finGuia', 'p')}</div>`;
    globo.hidden = false; foco.hidden = !el;
    if (!el) return;
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    Object.assign(foco.style, { left: `${r.x - 5}px`, top: `${r.y - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px` });
    const ancho = cuerpo.offsetWidth, alto = cuerpo.offsetHeight;
    const x = r.x - ancho - 12 > 8 ? r.x - ancho - 12 : Math.min(innerWidth - ancho - 8, r.right + 12);
    const y = Math.max(8, Math.min(innerHeight - alto - 8, r.bottom + 6));
    Object.assign(cuerpo.style, { position: 'fixed', left: `${x}px`, top: `${y}px` });
    const g = globo.getBoundingClientRect();
    Object.assign(globo.style, { position: 'fixed', left: `${Math.max(8, Math.min(innerWidth - g.width - 8, r.x + r.width / 2 - g.width / 2))}px`, top: `${y + alto + g.height + 8 < innerHeight ? y + alto + 4 : Math.max(8, r.y - g.height - 14)}px` });
  }
  function irPaso() {
    const p = guia.pasos[paso];
    if (p.ir) B.mesa.abrir(...p.ir);
    estado('camina', 450);
    setTimeout(() => { ubicar(); estado('senala', 100000); }, 60);
  }
  ACC.guia = (k) => { cerrar(); guia = GUIAS[k]; paso = 0; raiz.classList.add('guiando'); irPaso(); };
  ACC.sigGuia = () => { paso += 1; irPaso(); };
  ACC.finGuia = () => { guia = null; raiz.classList.remove('guiando'); globo.hidden = true; foco.hidden = true; cuerpo.removeAttribute('style'); globo.removeAttribute('style'); estado('reposo'); };
  addEventListener('resize', ubicar);
  addEventListener('scroll', ubicar, true);
  // Tocar lo señalado avanza solo.
  addEventListener('click', (e) => {
    if (!guia || !e.target.closest(`#app ${guia.pasos[paso].sel}`)) return;
    setTimeout(() => { if (!guia) return; if (paso < guia.pasos.length - 1) ACC.sigGuia(); else ACC.finGuia(); }, 80);
  }, true);

  // ── Charla ────────────────────────────────────────────────────
  let pensando = false, desde = 0;
  function pedir(texto) {
    if (!texto?.trim() || pensando) return;
    abrir(); pensando = true; estado('pensando'); pintarCarta();
    setTimeout(() => { pensando = false; base = 'reposo'; estado('hola', 700); B.pedirTodo(texto); }, quieto() ? 0 : 420);
  }
  function pintarCarta() {
    if (!abierta) return;
    const chat = s().chat.slice(desde); const n = B.porCobrar().length, f = s().fiados.length, st = s().productos.filter((p) => p.stock < p.min).length;
    const foto = $('#pedirMasc', raiz); const escrito = foto?.value || ''; const tenia = document.activeElement === foto;
    const inicio = `<h2>¿Qué hacemos?</h2><p class="bajada">Contame qué pasó y lo dejo listo para que lo apruebes.</p>
      <div class="grandes">${btn('Cobrar', 'cobro', '', 'cash')}${btn('Vender', 'vender', '', 'basket')}${btn('Dar turno', 'turno', '', 'calendar')}${btn('Anotar gasto', 'gasto', '', 'receipt')}</div>
      <div class="sugerencias">${B.sugeridas(B.mesa.foco()).map((x) => `<button type="button" data-masc-decir="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <h3>Te muestro cómo</h3><div class="guias">${Object.entries(GUIAS).map(([k, g]) => `<button type="button" data-a="guia:${k}">${esc(g.t)}</button>`).join('')}</div>
      <h3>Para mirar hoy</h3>${[n && [`${plural(n, 'turno', 'turnos')} sin cobrar`, 'ir:caja:cobrar', 'cash'], f && [`${plural(f, 'fiado', 'fiados')} sin cobrar`, 'ir:caja:fiado', 'wallet'], st && [`${plural(st, 'producto', 'productos')} para reponer`, 'ir:stock', 'package']].filter(Boolean).map(([t, a, i]) => `<button type="button" class="linea" data-a="${a}">${ic(i)}<span>${t}</span>${ic('chevronRight', 16)}</button>`).join('') || '<p class="bajada">Todo al día.</p>'}`;
    carta.innerHTML = `<header>${B.milo(34)}<div><b>Milo</b><small>Tu asistente</small></div>${chat.length ? btn('Nuevo tema', 'miloNuevo', 'q') : ''}${btn('Esconder', 'miloEsconder', 'q')}<button type="button" class="btn ico" data-a="miloCerrar" aria-label="Cerrar el chat">${ic('x', 20)}</button></header>
      <div class="hilo-m" aria-live="polite">${chat.length || pensando ? `<div class="charla">${chat.map((m) => `<div class="msg ${m.de === 'yo' ? 'yo' : 'milo-dice'}">${esc(m.texto)}</div>${m.prop ? B.tarjeta(m.prop) : ''}`).join('')}${pensando ? '<div class="msg milo-dice">Pensando…</div>' : ''}</div>` : inicio}</div>
      <footer><form data-masc autocomplete="off"><input id="pedirMasc" name="t" placeholder="Contale qué pasó…" aria-label="Contale a Milo qué pasó"><button class="btn p ico" aria-label="Enviar">${ic('arrowUp', 20)}</button></form><p>Prueba: entiende frases con reglas, no usa IA.</p></footer>`;
    const i = $('#pedirMasc', raiz); i.value = escrito;
    if (tenia) i.focus({ preventScroll: true });
    const h = q('.hilo-m'); if (chat.length) h.scrollTop = h.scrollHeight;
  }
  function abrir() {
    if (guia) ACC.finGuia();
    escondido = false; globo.hidden = true;
    if (B.mesa.visibles().some((p) => p.id === 'milo')) return pintar();
    abierta = true; carta.hidden = false; cuerpo.setAttribute('aria-expanded', 'true'); pintar(); pintarCarta();
    if (matchMedia('(min-width: 831px)').matches) $('#pedirMasc', raiz)?.focus({ preventScroll: true });
  }
  function cerrar() { abierta = false; carta.hidden = true; cuerpo.setAttribute('aria-expanded', 'false'); }
  const alternar = () => (abierta ? cerrar() : abrir());
  ACC.miloCerrar = () => { cerrar(); cuerpo.focus(); };
  ACC.miloAlternar = alternar;
  ACC.miloNuevo = () => { desde = s().chat.length; pintarCarta(); };
  ACC.miloEsconder = () => { cerrar(); escondido = true; try { localStorage.setItem('bt-milo-escondido', '1'); } catch {} pintar(); B.toast('Milo se fue al menú. Tocalo ahí cuando quieras.'); };
  ACC.miloVerCobros = () => { globo.hidden = true; B.mesa.abrir('caja', 'cobrar'); };
  ACC.miloCalla = () => { globo.hidden = true; };
  carta.addEventListener('submit', (e) => { e.preventDefault(); const i = e.target.elements.t; const v = i.value; i.value = ''; pedir(v); });
  carta.addEventListener('click', (e) => {
    const d = e.target.closest('[data-masc-decir]'); if (d) pedir(d.dataset.mascDecir);
    // Si la acción abre otra pantalla o un formulario, la charla deja el lugar.
    if (e.target.closest('[data-a^="ir:"], .grandes button')) cerrar();
  });
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || $('dialog[open]')) return; if (guia) ACC.finGuia(); else if (abierta) ACC.miloCerrar(); });

  // Arrastrar a Milo lo pasa de un lado al otro.
  cuerpo.addEventListener('pointerdown', (e) => {
    if (guia || e.button) return;
    const x0 = e.clientX, y0 = e.clientY; let movio = false;
    const mover = (m) => { if (!movio && Math.hypot(m.clientX - x0, m.clientY - y0) < 8) return; movio = true; estado('camina', 300); cuerpo.style.transform = `translate(${m.clientX - x0}px, ${m.clientY - y0}px)`; };
    const soltar = (m) => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
      cuerpo.style.transform = '';
      if (!movio) return;
      raiz.dataset.lado = m.clientX < innerWidth / 2 ? 'izq' : 'der';
      try { localStorage.setItem('bt-milo-lado', raiz.dataset.lado); } catch {}
      cuerpo.dataset.arrastrado = '1'; setTimeout(() => delete cuerpo.dataset.arrastrado, 50);
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  });
  cuerpo.addEventListener('click', () => { if (!cuerpo.dataset.arrastrado) alternar(); });

  function pintar() {
    if (!raiz.isConnected) document.body.append(raiz);
    const enPantalla = B.mesa.visibles().some((p) => p.id === 'milo');
    if (enPantalla && abierta) cerrar();
    raiz.hidden = enPantalla || (escondido && !abierta);
    if (!escondido) { try { localStorage.removeItem('bt-milo-escondido'); } catch {} }
    const n = B.pendientes().length;
    q('.conteo').textContent = n || ''; q('.conteo').hidden = !n;
    cuerpo.setAttribute('aria-label', n ? `Hablar con Milo, ${n} cosas para mirar` : 'Hablar con Milo');
    pintarCarta();
    if (guia) setTimeout(ubicar);
  }
  // Saluda una sola vez, con lo más urgente.
  function saludar() {
    const n = B.porCobrar().length;
    if (escondido || abierta || !n) return;
    globo.innerHTML = `<p>Hola, Juan. Hay ${plural(n, 'turno', 'turnos')} sin cobrar.</p><div>${btn('Ahora no', 'miloCalla', 'q')}${btn('Verlos', 'miloVerCobros', 'p')}</div>`;
    globo.hidden = false; estado('hola', 1400);
    setTimeout(() => { if (!guia) globo.hidden = true; }, 9000);
  }

  estado('reposo'); despertar();
  B.mascota = { pintar, abrir, cerrar, pedir, saludar, estado, GUIAS };
})();
