'use client';

// Catálogo de controles que el agente puede tocar.
// 1. Explícitos: elementos con data-agente="clave".
// 2. Automáticos: cualquier botón o enlace visible de la página, con id derivado
//    de su texto. Así el agente conoce toda la pantalla sin marcar archivo por archivo.

const MAX = 45;

export function normalizar(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function slug(texto) {
  return normalizar(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

function visible(el) {
  if (!el || el.disabled) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return false;
  const estilo = window.getComputedStyle(el);
  if (estilo.visibility === 'hidden' || estilo.display === 'none') return false;
  return Number(estilo.opacity || 1) > 0.05;
}

function textoDe(el) {
  return (el.getAttribute('aria-label') || el.textContent || el.value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

function enCapa(el) {
  return !!el.closest('[data-agente-capa]');
}

export function destinosDelMenu() {
  try {
    return JSON.parse(document.querySelector('[data-agente-destinos]')?.dataset.agenteDestinos || '[]');
  } catch {
    return [];
  }
}

export function leerSenuelos() {
  if (typeof document === 'undefined') return [];
  const mapa = new Map();

  // Todas las pantallas del menú, también las que quedan dentro de una sección.
  for (const { id, texto } of destinosDelMenu()) mapa.set(id, { id, texto, peligro: false });

  for (const el of document.querySelectorAll('[data-agente]')) {
    if (enCapa(el) || !visible(el)) continue;
    const id = el.getAttribute('data-agente');
    if (!id || mapa.has(id)) continue;
    mapa.set(id, {
      id,
      texto: (el.getAttribute('data-agente-texto') || textoDe(el)).slice(0, 40),
      peligro: el.getAttribute('data-agente-peligro') === '1',
    });
  }

  const candidatos = document.querySelectorAll(
    'button, a[href], [role="button"], input[type="submit"], input[type="button"]'
  );

  for (const el of candidatos) {
    if (mapa.size >= MAX) break;
    if (enCapa(el) || !visible(el)) continue;
    if (el.closest('aside')) continue;
    const texto = textoDe(el);
    if (texto.length < 2) continue;
    const id = `auto:${slug(texto)}`;
    if (id === 'auto:' || mapa.has(id)) continue;
    mapa.set(id, { id, texto, peligro: /eliminar|borrar|anular/i.test(texto) });
  }

  return [...mapa.values()];
}

export function buscarSenuelo(id) {
  if (typeof document === 'undefined' || !id) return null;

  if (!id.startsWith('auto:')) {
    try {
      return document.querySelector(`[data-agente="${id}"]`);
    } catch {
      return null;
    }
  }

  const buscado = id;
  const candidatos = document.querySelectorAll(
    'button, a[href], [role="button"], input[type="submit"], input[type="button"]'
  );
  for (const el of candidatos) {
    if (enCapa(el) || !visible(el)) continue;
    const texto = textoDe(el);
    if (texto.length < 2) continue;
    if (`auto:${slug(texto)}` === buscado) return el;
  }
  return null;
}

