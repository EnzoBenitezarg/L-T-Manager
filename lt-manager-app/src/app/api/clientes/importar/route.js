import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { normalizarTelefono } from '@/lib/telefonos';

const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

async function parsearConIA(texto) {
  const sistema = `Convertís listas de clientes pegadas de WhatsApp o notas en un array JSON estricto.
Reglas:
- Cada cliente: {"nombre": string, "telefono": string, "email": string}
- Telefono: conservá los dígitos como aparecen (puede traer +, espacios, guiones).
- Si una línea no tiene un nombre claro, omitila.
- No inventes emails que no aparezcan.
- Respondé ÚNICAMENTE con el JSON array, sin texto ni markdown:
[
  {"nombre": "...", "telefono": "...", "email": null},
  ...
]`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/${CLOUDFLARE_MODEL}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: sistema },
          { role: 'user', content: texto },
        ],
        max_tokens: 800,
        temperature: 0.2,
        stream: false,
      }),
      signal: controller.signal,
    }
  );
  clearTimeout(timeout);
  if (!res.ok) throw new Error('IA no disponible');
  const data = await res.json();
  const respuesta = data?.result?.response || data?.result?.text || '';
  const limpio = respuesta.replace(/```json/gi, '').replace(/```/g, '').trim();
  const inicio = limpio.indexOf('[');
  const fin = limpio.lastIndexOf(']');
  if (inicio === -1 || fin <= inicio) throw new Error('Formato IA inválido');
  const arr = JSON.parse(limpio.slice(inicio, fin + 1));
  if (!Array.isArray(arr)) throw new Error('Formato IA inválido');
  return arr
    .filter((c) => c && typeof c === 'object' && c.nombre && String(c.nombre).trim().length > 0)
    .map((c) => ({
      nombre: String(c.nombre).trim(),
      telefono: normalizarTelefono(c.telefono),
      email: c.email ? String(c.email).trim() : null,
    }));
}

function parsearLinea(linea) {
  const limpia = linea.trim().replace(/^[•\-\*\d.)]+\s*/, '');
  if (limpia.split(/\s+/).filter(Boolean).length === 1) return null;

  const primerNumero = limpia.match(/(\+?\d[\d\s\-().]{6,}\d)/);
  let nombre = limpia;
  let telefono = null;
  if (primerNumero) {
    const partes = limpia.split(primerNumero[0]);
    nombre = (partes[0] + (partes[1] || '')).trim();
    telefono = normalizarTelefono(primerNumero[0]);
  }
  if (!nombre) return null;
  return { nombre, telefono };
}

// POST /api/clientes/importar — importar varios clientes desde texto
export async function POST(request) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json();
    const texto = body?.texto || '';
    const usarIA = body?.usarIA === true;

    // Con IA: parseo estructurado del bloque (nombres sueltos, con o sin teléfono).
    // Sin IA (o sin credenciales): parser por línea bien amigo de copiar/pegar.
    let parseados;
    let errorIa = null;
    if (usarIA) {
      if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID) {
        errorIa = 'La IA no está configurada (faltan CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID). Usé el modo manual.';
      } else {
        try {
          parseados = await parsearConIA(texto);
        } catch (e) {
          console.error('IA importación fallida:', e);
          errorIa = 'La IA no pudo interpretar el texto. Usé el modo manual.';
        }
      }
    }
    if (!parseados) {
      parseados = texto
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map(parsearLinea)
        .filter((c) => c && c.nombre);
    }

    const nuevos = [];
    const existentes = [];
    const invalidos = [];

    for (const item of parseados) {
      const duplicadoNombre = await prisma.cliente.findFirst({
        where: { nombre: { equals: item.nombre, mode: 'insensitive' }, negocioId: negocio.id },
      });
      const duplicadoTel = item.telefono
        ? await prisma.cliente.findFirst({ where: { telefono: item.telefono, negocioId: negocio.id } })
        : null;

      if (duplicadoNombre || duplicadoTel) {
        existentes.push({ nombre: item.nombre, razon: 'Ya existe en tu agenda' });
        continue;
      }

      if (!item.telefono) {
        invalidos.push({ nombre: item.nombre, razon: 'Sin teléfono reconocible' });
        continue;
      }

      try {
        const c = await prisma.cliente.create({
          data: { nombre: item.nombre, telefono: item.telefono, email: item.email || null, negocioId: negocio.id },
        });
        nuevos.push(c);
      } catch {
        invalidos.push({ nombre: item.nombre, razon: 'Error al guardar' });
      }
    }

    return NextResponse.json({ nuevos, existentes, invalidos, total: parseados.length, errorIa });
  } catch (error) {
    return NextResponse.json({ error: 'Error al importar clientes' }, { status: 500 });
  }
}
