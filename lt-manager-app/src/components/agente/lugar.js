// Dónde dejó cada persona a Milo y si lo achicó. Vive en el navegador.
const CLAVE = 'bt-milo-lugar';

export function leerLugar() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    const ok = Number.isFinite(d.esquina?.r) && Number.isFinite(d.esquina?.b);
    // Sin preferencia guardada, en el celular arranca achicado: la pantalla es chica.
    const mini = typeof d.mini === 'boolean' ? d.mini : window.innerWidth <= 768;
    return { mini, esquina: ok ? d.esquina : null };
  } catch {
    return { mini: false, esquina: null };
  }
}

export function guardarLugar(lugar) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(lugar));
  } catch {}
}
