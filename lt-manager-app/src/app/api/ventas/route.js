import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';

// GET /api/ventas
export async function GET() {
  const ctx = await exigirModulo('ventas');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const ventas = await prisma.venta.findMany({
      where: { negocioId: negocio.id },
      orderBy: { fecha: 'desc' },
      include: {
        items: true,
        miembro: { include: { usuario: { select: { nombre: true } } } },
      },
    });
    return NextResponse.json(ventas);
  } catch (error) {
    console.error('[ventas]', error);
    return NextResponse.json({ error: 'Error al obtener ventas' }, { status: 500 });
  }
}

// POST /api/ventas — registrar venta de productos (sin turno asociado)
export async function POST(request) {
  const ctx = await exigirModulo('ventas');
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const body = await request.json();
    const { items, metodo, tipo, comboId, miembroId, clienteId } = body;

    // F10: vendedor de mostrador (comisión retail) — opcional, validado contra el negocio
    let vendedorId = null;
    if (miembroId != null && miembroId !== '') {
      const vendedor = await prisma.miembro.findFirst({
        where: { id: Number(miembroId), negocioId: negocio.id },
      });
      if (!vendedor) {
        return NextResponse.json({ error: 'Vendedor no encontrado' }, { status: 400 });
      }
      vendedorId = vendedor.id;
    }

    // F3: si el cliente es mayorista y el producto tiene precio mayorista, se usa ese precio
    let esMayorista = false;
    if (clienteId != null && clienteId !== '') {
      const cliente = await prisma.cliente.findFirst({
        where: { id: Number(clienteId), negocioId: negocio.id },
      });
      if (!cliente) {
        return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 400 });
      }
      esMayorista = !!cliente.esMayorista;
    }

    // Venta de combo: registra el combo como un item único (precio promocional)
    if (tipo === 'COMBO') {
      if (!comboId) return NextResponse.json({ error: 'Falta el combo' }, { status: 400 });
      const combo = await prisma.combo.findFirst({
        where: { id: Number(comboId), negocioId: negocio.id },
        include: { servicios: true },
      });
      if (!combo) return NextResponse.json({ error: 'Combo no encontrado' }, { status: 404 });
      const venta = await prisma.venta.create({
        data: {
          metodo: metodo || 'EFECTIVO',
          negocioId: negocio.id,
          miembroId: vendedorId,
          items: {
            create: [
              { nombre: `${combo.nombre} (combo)`, cantidad: 1, precio: combo.precio },
              ...combo.servicios.map((s) => ({ nombre: ` · ${s.nombre}`, cantidad: 1, precio: 0 })),
            ],
          },
        },
        include: { items: true, miembro: { include: { usuario: { select: { nombre: true } } } } },
      });
      return NextResponse.json(venta, { status: 201 });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Faltan productos' }, { status: 400 });
    }

    // Descontar stock y validar integridad del inventario y precios (server-side)
    const resultado = await prisma.$transaction(async (tx) => {
      const itemsResueltos = [];
      const movimientos = [];
      for (const it of items) {
        const producto = await tx.producto.findFirst({
          where: { id: Number(it.productoId), negocioId: negocio.id },
        });
        if (!producto) throw new Error('Producto no encontrado');

        const cantidad = Math.floor(Number(it.cantidad));
        if (!Number.isFinite(cantidad) || cantidad < 1) {
          throw new Error(`Cantidad inválida para ${producto.nombre}`);
        }
        // Descuento condicional: dos ventas simultáneas no pueden dejar stock negativo.
        const descontado = await tx.producto.updateMany({
          where: { id: producto.id, stock: { gte: cantidad } },
          data: { stock: { decrement: cantidad } },
        });
        if (descontado.count === 0) {
          throw new Error(`Stock insuficiente para ${producto.nombre} (disponible: ${producto.stock})`);
        }
        const { stock: nuevoStock } = await tx.producto.findUnique({
          where: { id: producto.id },
          select: { stock: true },
        });
        movimientos.push({
          tipo: 'VENTA',
          cantidad: -cantidad,
          stockResultante: nuevoStock,
          referencia: `Venta de ${producto.nombre}`,
          negocioId: negocio.id,
          productoId: producto.id,
        });
        // F4: % de descuento por ítem, clamped server-side (0..100)
        const descuentoNum = Number(it.descuento);
        const descuentoItem = Number.isFinite(descuentoNum) ? Math.min(100, Math.max(0, descuentoNum)) : 0;
        // F3: precio mayorista si el cliente es mayorista y el producto lo tiene
        const precioUnitario =
          esMayorista && Number(producto.precioMayorista) > 0
            ? Number(producto.precioMayorista)
            : Number(producto.precio);
        itemsResueltos.push({
          productoId: producto.id,
          nombre: producto.nombre,
          cantidad,
          precio: precioUnitario,
          descuento: descuentoItem,
          costo: producto.costo,
        });
      }
      const venta = await tx.venta.create({
        data: {
          metodo: metodo || 'EFECTIVO',
          negocioId: negocio.id,
          miembroId: vendedorId,
          items: { create: itemsResueltos },
        },
        include: { items: true, miembro: { include: { usuario: { select: { nombre: true } } } } },
      });
      if (movimientos.length > 0) {
        await tx.movimientoStock.createMany({ data: movimientos });
      }
      return venta;
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    if (error?.message === 'Producto no encontrado') {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 400 });
    }
    if (error?.message?.startsWith('Stock insuficiente para')) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error?.message?.startsWith('Cantidad inválida para')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al registrar venta' }, { status: 500 });
  }
}
