// Saca capturas reales de la app (cuenta demo) para la landing.
// Uso: con el server prendido (npm run dev), correr
//   node scripts/capturas-landing.mjs [--url=http://localhost:3000] [--crudo]
// Guarda WebP en src/components/landing/capturas/. Con --crudo guarda también
// la página completa en .debug/capturas/ para elegir recortes.
// Volver a correrlo cada vez que cambie el panel.
// Ojo: entrar a la demo corre las fechas de ejemplo (src/lib/demoViva.js).

import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'src/components/landing/capturas');
const crudo = path.join(raiz, '.debug/capturas');
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  })
);
const BASE = args.url || 'http://localhost:3000';

// Chromium de Playwright ya instalado en la máquina (ver AGENTS.md).
function buscarChromium() {
  const dir = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  if (!existsSync(dir)) return undefined;
  for (const sub of ['chromium-1248', 'chromium']) {
    const exe = path.join(dir, sub, 'chrome-win64', 'chrome.exe');
    if (existsSync(exe)) return exe;
  }
  return undefined;
}

// Cada toma: ruta, ancho de ventana, y qué recortar (selector o caja).
const TOMAS = [
  { nombre: 'panel', ruta: '/dashboard', ancho: 1440, alto: 900 },
  { nombre: 'caja', ruta: '/cobros', ancho: 1440, alto: 900 },
  // Milo: escribe el ejemplo de Juan y recorta su respuesta. No aprueba nada.
  {
    nombre: 'milo',
    ruta: '/ia',
    ancho: 1280,
    alto: 900,
    escribir: 'Brian Sosa se cortó, pagó la mitad y el resto lo debe',
  },
  { nombre: 'panel-movil', ruta: '/dashboard', ancho: 390, alto: 844, escala: 3 },
  { nombre: 'reserva-movil', ruta: 'PUBLICA', ancho: 390, alto: 844, escala: 3 },
];

async function preparar(pagina) {
  await pagina.addInitScript(() => {
    try {
      localStorage.setItem(
        'lt_consentimiento_cookies',
        JSON.stringify({ necesarias: true, analytics: false, version: 'cookies-2026-08-v1', fecha: new Date().toISOString() })
      );
      localStorage.setItem('lt-theme', 'light');
    } catch {
      /* sin almacenamiento */
    }
  });
}

// Oculta lo que no es producto: Milo flotante, avisos de desarrollo, toasts.
const LIMPIAR = `
  nextjs-portal, [data-nextjs-toast], [class*="bichito"], [class*="Bichito"],
  [class*="mascota"], [class*="Mascota"], [class*="toast"], [class*="__avisos"] { display: none !important; }
  *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }
`;

async function main() {
  mkdirSync(destino, { recursive: true });
  if (args.crudo) mkdirSync(crudo, { recursive: true });

  const browser = await chromium.launch({ executablePath: buscarChromium() });
  const contexto = await browser.newContext({ locale: 'es-AR', colorScheme: 'light' });
  const entrada = await contexto.request.post(`${BASE}/api/auth/demo`);
  if (!entrada.ok()) throw new Error(`No se pudo entrar a la demo (${entrada.status()}). ¿Está DEMO_ENABLED?`);

  // El link público sale del editor "Tu página".
  const buscar = await contexto.newPage();
  await buscar.goto(`${BASE}/tu-pagina`, { waitUntil: 'networkidle', timeout: 90000 });
  const publica = await buscar
    .locator('a[href^="/reservar/"]')
    .first()
    .getAttribute('href', { timeout: 15000 })
    .catch(() => null);
  await buscar.close();

  const sesion = await contexto.storageState();
  await contexto.close();

  for (const toma of TOMAS) {
    // Un contexto por toma: el tamaño y la densidad de pantalla son del contexto.
    const ctx = await browser.newContext({
      locale: 'es-AR',
      colorScheme: 'light',
      storageState: sesion,
      viewport: { width: toma.ancho, height: toma.alto },
      deviceScaleFactor: toma.escala || 2,
    });
    const pagina = await ctx.newPage();
    await preparar(pagina);

    let ruta = toma.ruta;
    if (ruta === 'PUBLICA') {
      if (!publica) throw new Error('No encontré el link de la página pública');
      ruta = publica;
    }
    await pagina.goto(`${BASE}${ruta}`, { waitUntil: 'networkidle', timeout: 90000 });
    if (toma.clic) {
      await pagina.getByRole('tab', { name: toma.clic }).or(pagina.getByRole('button', { name: toma.clic })).first().click();
      await pagina.waitForLoadState('networkidle');
    }
    await pagina.addStyleTag({ content: LIMPIAR });
    await pagina.evaluate(() => document.querySelectorAll('nextjs-portal').forEach((e) => e.remove()));
    await pagina.waitForTimeout(800);

    let recorte;
    if (toma.escribir) {
      const caja = pagina.locator('textarea').last();
      await caja.fill(toma.escribir);
      await caja.press('Enter');
      const aprobar = pagina.getByRole('button', { name: 'Aprobar' }).last();
      await aprobar.waitFor({ timeout: 60000 });
      await pagina.addStyleTag({ content: LIMPIAR });
      // Solo la tarjeta: el texto de la IA cambia en cada corrida.
      const tarjeta = await aprobar.evaluateHandle((b) => {
        let el = b;
        while (el.parentElement && !(el.innerText.includes('Queda debiendo') && el.innerText.includes('Cliente'))) {
          el = el.parentElement;
        }
        return el;
      });
      const caja2 = await tarjeta.asElement().boundingBox();
      recorte = { x: caja2.x - 2, y: caja2.y - 2, width: caja2.width + 4, height: caja2.height + 4 };
    }

    const archivo = path.join(destino, `${toma.nombre}.webp`);
    const png = await pagina.screenshot({ type: 'png', clip: recorte });
    await sharp(png).webp({ quality: 82 }).toFile(archivo);
    if (args.crudo) {
      await pagina.screenshot({ path: path.join(crudo, `${toma.nombre}-completa.png`), fullPage: true });
    }
    console.log('ok', toma.nombre, '->', path.relative(raiz, archivo));
    await ctx.close();
  }

  await browser.close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
