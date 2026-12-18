// Milo redondo (el de siempre) o con la forma del rubro. Lo elige cada persona.
import { useSyncExternalStore } from 'react';

const CLAVE = 'bt-milo-forma';
const oyentes = new Set();

const leer = () => {
  try { return localStorage.getItem(CLAVE) === 'redondo' ? 'redondo' : 'rubro'; } catch { return 'rubro'; }
};
const suscribir = (fn) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};

export function alternarFormaMilo() {
  try { localStorage.setItem(CLAVE, leer() === 'rubro' ? 'redondo' : 'rubro'); } catch {}
  oyentes.forEach((fn) => fn());
}

export const useFormaMilo = () => useSyncExternalStore(suscribir, leer, () => 'rubro');
