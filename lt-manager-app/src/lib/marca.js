// La marca de B&T: una B y una T que comparten trazo (el palo de la T es el
// borde de arriba de la B). Grilla de 64; un solo dibujo para el componente,
// los íconos PNG (scripts/generar-iconos.mjs) y la imagen para compartir.
export const MARCA_VIEWBOX = '0 0 64 64';
export const MARCA_RADIO = 15;
export const MARCA_VERDE = '#0f5b47';

// Ya centrada ópticamente en la ficha (la barra pesa: va 1 unidad más abajo).
export const MARCA_PATH =
  'M12.5 13.5H51.5a1.5 1.5 0 0 1 1.5 1.5V20.5a1.5 1.5 0 0 1-1.5 1.5H47.2' +
  'A9 9 0 0 1 45.6 31.9A10 10 0 0 1 40.5 51H23.5a1.5 1.5 0 0 1-1.5-1.5V22H12.5' +
  'a1.5 1.5 0 0 1-1.5-1.5V15a1.5 1.5 0 0 1 1.5-1.5Z' +
  'M30 22V29H36.5a3.5 3.5 0 0 0 0-7Z' +
  'M30 36.5V43.5H40a3.5 3.5 0 0 0 0-7Z';

// SVG completo (ficha + letra) para generar archivos.
export function marcaSvg({ tam = 512, fondo = MARCA_VERDE, letra = '#ffffff', margen = 0, radio = MARCA_RADIO } = {}) {
  const lado = 64 + margen * 2;
  const ficha = fondo ? `<rect x="${margen}" y="${margen}" width="64" height="64" rx="${radio}" fill="${fondo}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 ${lado} ${lado}">${ficha}<path transform="translate(${margen} ${margen})" fill="${letra}" fill-rule="evenodd" d="${MARCA_PATH}"/></svg>`;
}
