// Saca las imágenes de la versión liviana de la portada desde la misma escena 3D.
// Uso: con el server prendido (npm run dev), correr
//   node scripts/posters-portada.mjs [--url=http://localhost:3000]
// Guarda src/components/landing/inicio/escena/posters/milo-<rubro>.webp (fondo transparente).
// Volver a correrlo si cambia la escena (Escena3D.jsx) o el pixel art de Milo.

import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'src/components/landing/inicio/escena/posters');
const arg = process.argv.find((a) => a.startsWith('--url='));
const BASE = arg ? arg.slice(6) : 'http://localhost:3000';
const RUBROS = [
  ['barberia', 'Barbería'],
  ['estetica', 'Estética'],
  ['gimnasio', 'Gimnasio'],
  ['comercio', 'Comercio'],
];

function buscarChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const dir = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  for (const sub of ['chromium-1248', 'chromium']) {
    const exe = path.join(dir, sub, 'chrome-win64', 'chrome.exe');
    if (existsSync(exe)) return exe;
  }
  return undefined;
}

const navegador = await chromium.launch({
  executablePath: buscarChromium(),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const pagina = await navegador.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1.5 });
await pagina.goto(`${BASE}/?escena=completa`, { waitUntil: 'networkidle' });
// Fondo transparente: solo queda lo que dibuja la escena.
await pagina.addStyleTag({
  content: `html, body, body *:not(canvas) { background: transparent !important; box-shadow: none !important; }
    section::before, [data-modo]::before { display: none !important; }
    header, [role="dialog"] { display: none !important; }`,
});
const cuadro = pagina.locator('[data-modo="completa"]');
await cuadro.locator('canvas').waitFor({ timeout: 30000 });
await pagina.waitForTimeout(3500); // que termine de armarse

for (const [id, nombre] of RUBROS) {
  await pagina.getByRole('button', { name: nombre, exact: true }).click();
  await pagina.mouse.move(640, 430); // puntero al centro: Milo mira de frente
  await pagina.waitForTimeout(2600);
  const png = await cuadro.screenshot({ omitBackground: true, animations: 'allow' });
  const archivo = path.join(destino, `milo-${id}.webp`);
  await sharp(png).resize({ width: 920 }).webp({ quality: 82, alphaQuality: 90 }).toFile(archivo);
  console.log('listo', path.relative(raiz, archivo));
}

await navegador.close();
