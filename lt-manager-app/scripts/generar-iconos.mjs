// Genera los íconos de B&T Manager a partir de src/lib/marca.js.
// Uso: node scripts/generar-iconos.mjs  (correr de nuevo si cambia la marca)
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { marcaSvg, MARCA_PATH, MARCA_VERDE } from '../src/lib/marca.js';

const png = (svg, tam) => sharp(Buffer.from(svg)).resize(tam, tam).png({ compressionLevel: 9 }).toBuffer();

// Ícono "a sangre": fondo verde en todo el cuadrado y la letra dentro de la
// zona segura (Android recorta círculos o gotas; iOS redondea las esquinas).
function aSangre(tam, zona) {
  const lado = 64 / zona;
  const m = (lado - 64) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 ${lado} ${lado}"><rect width="${lado}" height="${lado}" fill="${MARCA_VERDE}"/><path transform="translate(${m} ${m})" fill="#fff" fill-rule="evenodd" d="${MARCA_PATH}"/></svg>`;
}

// .ico con PNG adentro (lo aceptan todos los navegadores actuales).
function ico(imagenes) {
  const cab = Buffer.alloc(6 + imagenes.length * 16);
  cab.writeUInt16LE(0, 0);
  cab.writeUInt16LE(1, 2);
  cab.writeUInt16LE(imagenes.length, 4);
  let desplazamiento = cab.length;
  imagenes.forEach(({ tam, datos }, i) => {
    const o = 6 + i * 16;
    cab.writeUInt8(tam >= 256 ? 0 : tam, o);
    cab.writeUInt8(tam >= 256 ? 0 : tam, o + 1);
    cab.writeUInt16LE(1, o + 4);
    cab.writeUInt16LE(32, o + 6);
    cab.writeUInt32LE(datos.length, o + 8);
    cab.writeUInt32LE(desplazamiento, o + 12);
    desplazamiento += datos.length;
  });
  return Buffer.concat([cab, ...imagenes.map((x) => x.datos)]);
}

const ficha = marcaSvg({ tam: 1024 });
const archivos = {
  'public/logo.png': await png(ficha, 512),
  'public/logo-1024.png': await png(ficha, 1024),
  'public/icono-maskable.png': await png(aSangre(512, 0.66), 512),
  'src/app/icon.png': await png(ficha, 192),
  'src/app/apple-icon.png': await png(aSangre(180, 0.8), 180),
  'src/app/favicon.ico': ico(await Promise.all([16, 32, 48].map(async (tam) => ({ tam, datos: await png(ficha, tam) })))),
};
for (const [ruta, datos] of Object.entries(archivos)) {
  await writeFile(new URL(`../${ruta}`, import.meta.url), datos);
  console.log(ruta, `${(datos.length / 1024).toFixed(1)} KB`);
}
