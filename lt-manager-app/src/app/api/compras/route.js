import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { idDelNegocio } from '@/lib/pertenencia';
import { exigirAdmin } from '@/lib/apiSegura';

export async function GET() {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const compras = await prisma.compra.findMany({
      where: { negocioId: negocio.id },
      orderBy: { fecha: 'desc' },
      include: { proveedor: true, items: true, abonos: { orderBy: { fecha: 'desc' } } },
    });
    return NextResponse.json(compras);
  } catch (error) {
    console.error('[compras]', error);
    return NextResponse.json({ error: 'Error al obtener compras' }, { status: 500 });
  }
}

export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;
  try {
    const body = await request.json();
    const { proveedorId, fecha, notas, items, credito, vencimiento } = body;
    const idProveedor = await idDelNegocio(prisma.proveedor, proveedorId, negocio.id);
    if (idProveedor === false) return NextResponse.json({ error: 'Ese proveedor no es de este negocio' }, { status: 400 });

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Faltan ítems' }, { status: 400 });
    }

    let venc = null;
    if (vencimiento) {
      venc = new Date(vencimiento);
      if (Number.isNaN(venc.getTime())) {
        return NextResponse.json({ error: 'Fecha de vencimiento inválida' }, { status: 400 });
      }
    }
    const esCredito = credito === true && venc !== null;

    for (const it of items) {
      const cantidad = Number(it.cantidad);
      const costo = Number(it.costoUnitario);
      if (!Number.isFinite(cantidad) || cantidad < 1) {
        return NextResponse.json({ error: 'Cantidad inválida' }, { status: 400 });
      }
      if (!Number.isFinite(costo) || costo < 0) {
        return NextResponse.json({ error: 'Costo unitario inválido' }, { status: 400 });
      }
    }

    const resultado = await prisma.$transaction(async (tx) => {
      const productosResueltos = [];
      for (const it of items) {
        const producto = await tx.producto.findFirst({
          where: { id: Number(it.productoId), negocioId: negocio.id },
        });
        if (!producto) throw new Error('Producto no encontrado');
        const cantidad = Math.floor(Number(it.cantidad));
        const costoUnitario = Number(it.costoUnitario);
        productosResueltos.push({
          productoId: producto.id,
          nombre: producto.nombre,
          cantidad,
          costoUnitario,
          stockPrevio: producto.stock,
          costoActual: producto.costo,
        });
      }

      const monto = productosResueltos.reduce((acc, it) => acc + it.cantidad * it.costoUnitario, 0);

      const compra = await tx.compra.create({
        data: {
          fecha: fecha ? new Date(fecha) : new Date(),
          monto,
          notas: notas || null,
          credito: esCredito,
          vencimiento: esCredito ? venc : null,
          estado: esCredito ? 'PENDIENTE' : 'PAGADA',
          saldo: esCredito ? monto : 0,
          proveedorId: idProveedor,
          negocioId: negocio.id,
          items: {
            create: productosResueltos.map((it) => ({
              productoId: it.productoId,
              nombre: it.nombre,
              cantidad: it.cantidad,
              costoUnitario: it.costoUnitario,
            })),
          },
        },
        include: { proveedor: true, items: true, abonos: true },
      });

      for (const it of productosResueltos) {
        const nuevoStock = it.stockPrevio + it.cantidad;
        await tx.producto.update({
          where: { id: it.productoId },
          data: { stock: nuevoStock, costo: it.costoUnitario },
        });
        await tx.movimientoStock.create({
          data: {
            tipo: 'COMPRA',
            cantidad: it.cantidad,
            stockResultante: nuevoStock,
            referencia: `Compra #${compra.id}`,
            negocioId: negocio.id,
            productoId: it.productoId,
          },
        });
      }

      return compra;
    });

    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    if (error?.message === 'Producto no encontrado') {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error al registrar compra' }, { status: 500 });
  }
}
