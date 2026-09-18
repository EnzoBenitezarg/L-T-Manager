'use client';

const STORAGE_KEY = 'lt-theme';

/**
 * Obtiene el tema actual ('dark' | 'light')
 */
export function getTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {}
  return 'light';
}

/**
 * Aplica el tema al elemento html (:root)
 */
export function applyTheme(theme) {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  const isDark = theme === 'dark' || theme === 'oscuro';

  if (isDark) {
    root.setAttribute('data-theme', 'dark');
  } else {
    root.removeAttribute('data-theme');
  }

  try {
    localStorage.setItem(STORAGE_KEY, isDark ? 'dark' : 'light');
    // Para retrocompatibilidad con clave anterior
    localStorage.setItem('lt-tema', isDark ? 'dark' : 'light');
  } catch {}

  window.dispatchEvent(new CustomEvent('lt-theme-change', { detail: { theme: isDark ? 'dark' : 'light' } }));
}

/**
 * Alterna entre modo claro y oscuro
 */
export function toggleTheme() {
  const current = getTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

// Alias en español para compatibilidad
export const getTema = () => (getTheme() === 'dark' ? 'oscuro' : 'claro');
export const aplicarTema = (modo) => applyTheme(modo === 'oscuro' ? 'dark' : 'light');
export const alternarTema = () => (toggleTheme() === 'dark' ? 'oscuro' : 'claro');
