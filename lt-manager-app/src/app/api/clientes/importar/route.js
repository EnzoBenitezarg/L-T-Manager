import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { pedirJson, proveedorActivo } from '@/lib/agente/proveedores';
import { normalizarTelefono } from '@/lib/telefonos';
import { leerClientes, clasificar, MAX_FILAS } from '@/lib/importarClientes';

async function parsearConIA(texto) {
  const sistema = `Convertís listas de clientes pegadas de WhatsApp o notas en JSON estricto.
Reglas:
- Cada cliente: {"nombre": string, "telefono": string, "email": string}
- Telefono: conservá los dígitos como aparecen (puede traer +, espacios, guiones).
- Si una línea no tiene un nombre claro, omitila.
- No inventes emails que no aparezcan.
- Respondé ÚNICAMENTE con un objeto JSON, sin texto ni markdown:
{"clientes":[{"nombre": "...", "telefono": "...", "email": null}]}`;

  const respuesta = await pedirJson({ sistema, peticion: texto });
  const arr = respuesta?.clientes;
  if (!Array.isArray(arr)) throw new Error('Formato IA inválido');
  return arr
    .filter((c) => c && typeof c === 'object' && c.nombre && String(c.nombre).trim().length > 0)
    .map((c) => ({
      nombre: String(c.nombre).trim(),
      telefono: normalizarTelefono(c.telefono),
      email: c.email ? String(c.email).trim() : null,
    }));
}

// POST /api/clientes/importar
//   { texto, revisar: true }  -> lee la lista y dice qué se guardaría, sin guardar nada.
//   { clientes: [...] }        -> guarda lo que se revisó (se vuelve a controlar acá).
//   { texto }                  -> lee y guarda de una vez (compatibilidad).
// Una tabla de Excel o un CSV se leen sin IA. La IA se usa solo con `usarIA` y
// cuando el texto no tiene columnas (nombres sueltos pegados de WhatsApp).
export async function POST(request) {
  const ctxGuard = await exigirModulo('clientes');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;
  try {
    const body = await request.json();
    const texto = typeof body?.texto === 'string' ? body.texto : '';
    const revisar = body?.revisar === true;

    let items;
    let origen = 'revisado';
    let errorIa = null;
    if (Array.isArray(body?.clientes)) {
      items = body.clientes.slice(0, MAX_FILAS);
    } else {
      const leido = leerClientes(texto);
      items = leido.items;
      origen = leido.origen;
      if (origen === 'lineas' && body?.usarIA === true) {
        if (!proveedorActivo()) {
          errorIa = 'La IA no está configurada. Usé la lectura común.';
        } else {
          try {
            items = (await parsearConIA(texto)).slice(0, MAX_FILAS);
            origen = 'ia';
          } catch (e) {
            console.error('IA importación fallida:', e);
            errorIa = 'La IA no pudo interpretar el texto. Usé la lectura común.';
          }
        }
      }
    }

    const existentes = await prisma.cliente.findMany({
      where: { negocioId: negocio.id },
      select: { nombre: true, telefono: true },
    });
    const { nuevos, repetidos, sinTelefono } = clasificar(items, existentes);
    const total = nuevos.length + repetidos.length + sinTelefono.length;

    if (revisar) {
      return NextResponse.json({ revisado: true, origen, nuevos, repetidos, sinTelefono, total, errorIa });
    }

    const creados = nuevos.length
      ? await prisma.cliente.createMany({
          data: nuevos.map((c) => ({ ...c, negocioId: negocio.id })),
        })
      : { count: 0 };

    return NextResponse.json({
      origen,
      guardados: creados.count,
      nuevos,
      existentes: repetidos,
      invalidos: sinTelefono,
      total,
      errorIa,
    });
  } catch (error) {
    console.error('[clientes/importar]', error);
    return NextResponse.json({ error: 'Error al importar clientes' }, { status: 500 });
  }
}
