import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';

// GET /api/productos
export async function GET(request) {
  const ctx = await exigirModulo('productos');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const url = new URL(request.url);
    const soloProximos = url.searchParams.get('proximoVencer') === '1';
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const limite = new Date(hoy.getTime() + 30 * 86400000);

    const where = { negocioId: negocio.id };
    if (soloProximos) {
      where.vencimiento = { not: null };
    }
    const productos = await prisma.producto.findMany({ where, orderBy: soloProximos ? { vencimiento: 'asc' } : { nombre: 'asc' } });
    return NextResponse.json(productos.map((p) => {
      const vencido = p.vencimiento ? p.vencimiento < hoy : false;
      const porVencer = p.vencimiento && p.vencimiento < limite;
      if (soloProximos && !vencido && !porVencer) return null;
      return {
        ...p,
        stockBajo: p.stock <= p.stockMinimo && p.stockMinimo > 0,
        vencido,
        diasParaVencer: p.vencimiento
          ? Math.round((p.vencimiento.getTime() - hoy.getTime()) / 86400000)
          : null,
      };
    }).filter(Boolean));
  } catch (error) {
    console.error('[productos]', error);
    return NextResponse.json({ error: 'Error al obtener productos' }, { status: 500 });
  }
}

// POST /api/productos
export async function POST(request) {
  const ctx = await exigirModulo('productos');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const body = await request.json();
    const { nombre, precio, stock, stockMinimo, vencimiento, iva, precioMayorista, unidad } = body;
    if (!nombre?.trim() || precio == null) {
      return NextResponse.json({ error: 'Faltan datos requeridos' }, { status: 400 });
    }
    const precioMayoristaNum = Number(precioMayorista);
    const unidades = ['unidad', 'kg', 'docena', 'pack'];
    const producto = await prisma.producto.create({
      data: {
        nombre: nombre.trim(),
        precio: Number(precio),
        stock: Number(stock) || 0,
        stockMinimo: Number(stockMinimo) || 0,
        iva: Math.max(0, Number(iva) || 0),
        precioMayorista: Number.isFinite(precioMayoristaNum) ? Math.max(0, precioMayoristaNum) : 0,
        unidad: unidades.includes(String(unidad || '')) ? String(unidad) : 'unidad',
        vencimiento: vencimiento ? new Date(`${String(vencimiento).slice(0, 10)}T12:00:00`) : null,
        negocioId: negocio.id,
      },
    });
    return NextResponse.json(producto, { status: 201 });
  } catch (error) {
    console.error('[productos]', error);
    return NextResponse.json({ error: 'Error al crear producto' }, { status: 500 });
  }
}
