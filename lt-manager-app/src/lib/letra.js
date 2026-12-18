// Letra grande: agranda toda la app (las medidas están en rem). Se recuerda en este equipo.
const CLAVE = 'bt-letra';

export const letraGrande = () => {
  try { return localStorage.getItem(CLAVE) === 'grande'; } catch { return false; }
};

export function aplicarLetra() {
  document.documentElement.style.fontSize = letraGrande() ? '112.5%' : '';
}

export function alternarLetra() {
  localStorage.setItem(CLAVE, letraGrande() ? 'normal' : 'grande');
  aplicarLetra();
  // La pantalla del costado es otra ventana: también se agranda.
  window.frames['bt-panel']?.document.documentElement.style.setProperty('font-size', document.documentElement.style.fontSize);
}
