import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin } from '@/lib/apiSegura';
import { comisionesPendientes } from '@/lib/reportes';

// GET /api/comisiones -> { pendientes, historial }
export async function GET() {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;

  try {
    const [pagos, miembros, cierres] = await Promise.all([
      prisma.pago.findMany({
        where: { negocioId: negocio.id, comision: { gt: 0 } },
        orderBy: { fecha: 'asc' },
      }),
      prisma.miembro.findMany({
        where: { negocioId: negocio.id },
        include: { usuario: { select: { nombre: true } } },
      }),
      prisma.cierreComision.findMany({
        where: { negocioId: negocio.id },
        orderBy: { creadoEn: 'desc' },
        take: 50,
        include: { miembro: { include: { usuario: { select: { nombre: true } } } } },
      }),
    ]);

    return NextResponse.json({
      pendientes: comisionesPendientes(pagos, miembros, cierres),
      historial: cierres.map((c) => ({
        id: c.id,
        miembroId: c.miembroId,
        miembro: c.miembro?.usuario?.nombre || 'Profesional',
        desde: c.desde,
        hasta: c.hasta,
        total: c.totalComision,
        cantidad: c.cantidadPagos,
        estado: c.estado,
        creadoEn: c.creadoEn,
      })),
    });
  } catch {
    return NextResponse.json({ error: 'Error al obtener comisiones' }, { status: 500 });
  }
}

// POST /api/comisiones { miembroId } -> cierra el período pendiente de ese profesional
export async function POST(request) {
  const ctx = await exigirAdmin();
  if (ctx instanceof Response) return ctx;
  const negocio = ctx.negocio;

  try {
    const body = await request.json();
    const miembroId = Number(body.miembroId);
    if (!miembroId) {
      return NextResponse.json({ error: 'Profesional inválido' }, { status: 400 });
    }

    const miembro = await prisma.miembro.findFirst({
      where: { id: miembroId, negocioId: negocio.id },
    });
    if (!miembro) {
      return NextResponse.json({ error: 'Profesional no encontrado' }, { status: 404 });
    }

    const ultimo = await prisma.cierreComision.findFirst({
      where: { negocioId: negocio.id, miembroId },
      orderBy: { hasta: 'desc' },
    });

    const hasta = new Date();
    let desde;
    let filtroFecha;
    if (ultimo) {
      desde = ultimo.hasta;
      filtroFecha = { gt: desde, lte: hasta };
    } else {
      const primero = await prisma.pago.findFirst({
        where: { negocioId: negocio.id, profesionalId: miembroId, comision: { gt: 0 } },
        orderBy: { fecha: 'asc' },
      });
      desde = primero ? primero.fecha : hasta;
      filtroFecha = { gte: desde, lte: hasta };
    }

    const pagos = await prisma.pago.findMany({
      where: {
        negocioId: negocio.id,
        profesionalId: miembroId,
        comision: { gt: 0 },
        fecha: filtroFecha,
      },
    });
    if (pagos.length === 0) {
      return NextResponse.json({ error: 'No hay comisiones pendientes' }, { status: 400 });
    }

    const totalComision = Math.round(pagos.reduce((a, p) => a + (Number(p.comision) || 0), 0) * 100) / 100;

    const cierre = await prisma.cierreComision.create({
      data: {
        negocioId: negocio.id,
        miembroId,
        desde,
        hasta,
        totalComision,
        cantidadPagos: pagos.length,
        estado: 'PAGADO',
        pagadoPorId: ctx.usuario?.id ?? null,
      },
    });

    return NextResponse.json({ cierre }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Error al cerrar comisiones' }, { status: 500 });
  }
}
