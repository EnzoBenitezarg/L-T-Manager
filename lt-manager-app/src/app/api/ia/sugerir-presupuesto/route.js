import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { pedirJson, proveedorActivo } from '@/lib/agente/proveedores';
import { limiteDeNegocio } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

// POST /api/ia/sugerir-presupuesto
// El dueño describe lo que quiere cotizar (ej: "corte + barba + una pomada")
// y la IA arma la lista de ítems con precios reales del negocio.
export async function POST(request) {
  const ctxGuard = await exigirModulo('ia');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;

  const tope = await limiteDeNegocio(negocio.id, 'ia:presupuesto', 30);
  if (tope) {
    return NextResponse.json(
      { error: 'Llegaste al tope de presupuestos por hora. Se reinicia en una hora.' },
      { status: 429, headers: { 'Retry-After': String(tope.reintentarEn) } }
    );
  }

  if (!proveedorActivo()) {
    return NextResponse.json({ error: 'El asistente no está configurado. Falta una clave de IA.' }, { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'La solicitud enviada no es válida.' }, { status: 400 });
  }
  const pedido = String(body?.pedido || '').trim();
  if (!pedido) return NextResponse.json({ error: 'Describí qué querés cotizar.' }, { status: 400 });

  const [servicios, productos, clientes] = await Promise.all([
    prisma.servicio.findMany({ where: { negocioId: negocio.id }, select: { nombre: true, precio: true, duracion: true } }),
    prisma.producto.findMany({ where: { negocioId: negocio.id }, select: { nombre: true, precio: true } }),
    prisma.cliente.findMany({ where: { negocioId: negocio.id }, select: { id: true, nombre: true }, orderBy: { nombre: 'asc' }, take: 200 }),
  ]);

  const catalogo = [
    ...servicios.map((s) => `${s.nombre} — $${s.precio}`),
    ...productos.map((p) => `${p.nombre} (producto) — $${p.precio}`),
  ].join(', ');

  const sistema = `Sos un asistente que arma presupuestos para ${negocio.nombre}. Convertís una descripción en ítems de cotización.

Catálogo de precios reales: ${catalogo || 'vacío'}.

Reglas:
- Usá SIEMPRE los precios del catálogo. Si algo no está en el catálogo, poné el precio que mejor lo estime en pesos argentinos.
- Si piden cantidad, respetala (default 1).
- Detectá el cliente si mencionás un nombre.
- Respuesta ÚNICAMENTE en JSON sin markdown:
{
  "cliente": "nombre del cliente o null",
  "items": [
    {"descripcion": "...", "cantidad": 1, "precioUnitario": 0}
  ],
  "notas": "condiciones resumidas o null"
}`;

  let sugerido;
  try {
    sugerido = await pedirJson({ sistema, peticion: pedido });
  } catch (error) {
    console.error('[ia/sugerir-presupuesto]', error);
    return NextResponse.json({ error: 'No se pudo conectar con el servicio de IA.' }, { status: 503 });
  }
  if (!sugerido) return NextResponse.json({ error: 'La IA no devolvió un presupuesto interpretable. Reformulá la descripción.' }, { status: 422 });

  const items = Array.isArray(sugerido.items)
    ? sugerido.items
        .filter((it) => it && it.descripcion)
        .map((it) => ({
          descripcion: String(it.descripcion).trim(),
          cantidad: Math.max(1, Number(it.cantidad) || 1),
          precioUnitario: Math.max(0, Number(it.precioUnitario) || 0),
        }))
    : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'La IA no encontró ítems para cotizar. Describí más el pedido.' }, { status: 422 });
  }

  let cliente = null;
  if (sugerido.cliente) {
    const nombre = String(sugerido.cliente).trim().toLowerCase();
    cliente = clientes.find((c) => c.nombre.toLowerCase() === nombre) || clientes.find((c) => c.nombre.toLowerCase().includes(nombre)) || null;
  }

  return NextResponse.json({
    ok: true,
    items,
    notas: sugerido.notas ? String(sugerido.notas).trim() : null,
    clienteId: cliente?.id ?? null,
    clienteNombre: cliente?.nombre ?? (sugerido.cliente ? String(sugerido.cliente).trim() : null),
  });
}