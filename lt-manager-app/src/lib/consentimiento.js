// Consentimiento de cookies (ePrivacy / RGPD, y buena práctica en AR).
// Módulo client-safe: lee y escribe en localStorage.

export const VERSION_COOKIES = 'cookies-2026-08-v1';

const STORAGE_KEY = 'lt_consentimiento_cookies';

export function leerConsentimiento() {
  if (typeof window === 'undefined') return null;
  try {
    const crudo = window.localStorage.getItem(STORAGE_KEY);
    if (!crudo) return null;
    const datos = JSON.parse(crudo);
    if (!datos || typeof datos !== 'object') return null;
    return datos;
  } catch {
    return null;
  }
}

// Devuelve true si hay un consentimiento guardado con la versión vigente.
export function consentimientoVigente() {
  const datos = leerConsentimiento();
  return !!datos && datos.version === VERSION_COOKIES;
}

export function guardarConsentimiento({ analytics = false }) {
  const datos = {
    necesarias: true,
    analytics: !!analytics,
    version: VERSION_COOKIES,
    fecha: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(datos));
  } catch {
    // localStorage no disponible: seguimos igual
  }
  return datos;
}

export function revocarConsentimiento() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // se ignora
  }
}
