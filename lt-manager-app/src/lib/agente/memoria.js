// Lo que Milo recuerda en este navegador. Va separado por negocio: al cambiar de
// local no puede aparecer la charla del otro.
export const FLOTANTE = 'bt-agente-hilo';
export const HISTORIAL = 'lt_ia_historial';

function clave(base) {
  const id = document.querySelector('[data-negocio]')?.dataset.negocio;
  return id ? `${base}:${id}` : base;
}

export function leer(base) {
  try {
    const propia = clave(base);
    let crudo = localStorage.getItem(propia);
    // Charlas guardadas antes de separar por negocio.
    if (crudo === null && propia !== base) {
      crudo = localStorage.getItem(base);
      if (crudo !== null) {
        localStorage.setItem(propia, crudo);
        localStorage.removeItem(base);
      }
    }
    const lista = JSON.parse(crudo || '[]');
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

export function guardar(base, lista) {
  try {
    localStorage.setItem(clave(base), JSON.stringify(lista));
  } catch {
    // sin almacenamiento: la charla dura lo que dure la pestaña
  }
}

export function nuevoId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

export function horaActual() {
  return new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function tituloDe(mensajes) {
  const t = mensajes.find((m) => m.role === 'user')?.content.trim();
  if (!t) return 'Charla nueva';
  return t.length > 42 ? `${t.slice(0, 42)}…` : t;
}

// Pasa la charla flotante al formato de la pantalla de Milo.
export function charlaDesdeFlotante(mensajes, acciones = null) {
  const lista = mensajes.map((m) => ({
    id: nuevoId(),
    role: m.de === 'usuario' ? 'user' : 'assistant',
    content: m.texto,
    hora: m.hora || '',
    ...(m.error ? { esError: true } : {}),
    ...(m.listos ? { listos: m.listos } : {}),
  }));
  if (acciones?.length) {
    lista.push({ id: nuevoId(), role: 'assistant', content: 'Esto quedó esperando tu aprobación.', hora: horaActual(), acciones, accionEstado: { fase: 'pendiente' } });
  }
  return { id: nuevoId(), titulo: tituloDe(lista), creado: Date.now(), mensajes: lista };
}
