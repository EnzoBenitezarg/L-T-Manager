// Fotos de la página pública, guardadas en disco (sin base de datos).
// Cada foto se convierte a AVIF en dos tamaños:
//   g (grande, hasta 1600 px) para el carrusel y la vista a pantalla completa
//   c (chica, hasta 720 px) para el celular y las miniaturas
// Una foto de celular de 4 MB queda en ~150 KB + ~50 KB sin que se note la diferencia.
// La lista y el orden van en fotos.json dentro de la carpeta del negocio.
//
// Ojo en producción: Vercel no guarda archivos entre deploys. Ahí hay que pasar
// esta carpeta a un almacenamiento de objetos (R2, S3, Vercel Blob).

import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { MAX_FOTOS } from './paginaNegocio.js';

const RAIZ = path.join(process.cwd(), 'storage', 'paginas');
const ARCHIVO_OK = /^[a-f0-9]{16}-[gc]\.avif$/;
const TAMANIOS = { g: { lado: 1600, calidad: 55 }, c: { lado: 720, calidad: 50 } };

export class ErrorFoto extends Error {}

function carpeta(negocioId) {
  const id = Number(negocioId);
  if (!Number.isInteger(id) || id <= 0) throw new ErrorFoto('Negocio inválido');
  return path.join(RAIZ, String(id));
}

export function rutaArchivo(negocioId, archivo) {
  if (!ARCHIVO_OK.test(String(archivo))) return null;
  return path.join(carpeta(negocioId), archivo);
}

export async function leerFotos(negocioId) {
  try {
    const lista = JSON.parse(await readFile(path.join(carpeta(negocioId), 'fotos.json'), 'utf8'));
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

async function guardarLista(negocioId, lista) {
  const dir = carpeta(negocioId);
  await mkdir(dir, { recursive: true });
  // Se escribe aparte y se renombra: si algo se corta, la lista vieja queda entera.
  const tmp = path.join(dir, `fotos.${crypto.randomBytes(4).toString('hex')}.tmp`);
  await writeFile(tmp, JSON.stringify(lista, null, 1));
  await rename(tmp, path.join(dir, 'fotos.json'));
}

export async function agregarFoto(negocioId, buffer, textoAlt = '', maximo = MAX_FOTOS) {
  const lista = await leerFotos(negocioId);
  if (lista.length >= maximo) throw new ErrorFoto(`Tu plan permite ${maximo} fotos. Borrá alguna para subir otra.`);

  let meta;
  try {
    // sharp mira el contenido real del archivo, no la extensión ni lo que dice el navegador.
    meta = await sharp(buffer, { limitInputPixels: 60_000_000 }).metadata();
  } catch {
    throw new ErrorFoto('Ese archivo no es una imagen que podamos leer. Probá con JPG, PNG, WebP o AVIF.');
  }
  if (!['jpeg', 'png', 'webp', 'avif', 'heif', 'gif', 'tiff'].includes(meta.format)) {
    throw new ErrorFoto('Formato no soportado. Probá con JPG, PNG, WebP o AVIF.');
  }
  const ancho = meta.autoOrient?.width || meta.width;
  const alto = meta.autoOrient?.height || meta.height;
  if (Math.max(ancho, alto) < 500) throw new ErrorFoto('La foto es muy chica: tiene que medir al menos 500 px de lado.');

  const id = crypto.randomBytes(8).toString('hex');
  const dir = carpeta(negocioId);
  await mkdir(dir, { recursive: true });

  let grande;
  for (const [sufijo, t] of Object.entries(TAMANIOS)) {
    const { data, info } = await sharp(buffer, { limitInputPixels: 60_000_000 })
      .rotate() // respeta la orientación con la que se sacó la foto
      .resize({ width: t.lado, height: t.lado, fit: 'inside', withoutEnlargement: true })
      .avif({ quality: t.calidad, effort: 4, chromaSubsampling: '4:2:0' })
      .toBuffer({ resolveWithObject: true });
    await writeFile(path.join(dir, `${id}-${sufijo}.avif`), data);
    if (sufijo === 'g') grande = { ancho: info.width, alto: info.height, peso: data.length };
  }

  const foto = { id, texto: String(textoAlt || '').slice(0, 140), ...grande };
  await guardarLista(negocioId, [...lista, foto]);
  return foto;
}

export async function borrarFoto(negocioId, id) {
  const lista = await leerFotos(negocioId);
  if (!lista.some((f) => f.id === id)) throw new ErrorFoto('Esa foto ya no está.');
  await guardarLista(negocioId, lista.filter((f) => f.id !== id));
  for (const s of Object.keys(TAMANIOS)) {
    const ruta = rutaArchivo(negocioId, `${id}-${s}.avif`);
    if (ruta) await unlink(ruta).catch(() => {});
  }
}

// Cambia el orden (la primera es la portada) y los textos para lectores de pantalla.
export async function ordenarFotos(negocioId, ids, textos = {}) {
  const lista = await leerFotos(negocioId);
  const porId = new Map(lista.map((f) => [f.id, f]));
  const orden = (Array.isArray(ids) ? ids : []).filter((id) => porId.has(id));
  const resto = lista.filter((f) => !orden.includes(f.id)).map((f) => f.id);
  const nueva = [...orden, ...resto].map((id) => {
    const f = porId.get(id);
    return typeof textos[id] === 'string' ? { ...f, texto: textos[id].trim().slice(0, 140) } : f;
  });
  await guardarLista(negocioId, nueva);
  return nueva;
}
