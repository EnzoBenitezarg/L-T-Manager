import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio } from '@/lib/apiSegura';
import { puedeConsultarIA } from '@/lib/iaCuota';
import { construirContexto } from '@/lib/agente/contexto';

// Estado liviano para la burbuja: cuota, pendientes y si el negocio está vacío.
export async function GET() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  const { negocio } = ctx;

  const duenio = await prisma.usuario.findUnique({
    where: { id: negocio.usuarioId },
    select: { plan: true, iaConsultasMes: true, iaMes: true },
  });
  const cuota = puedeConsultarIA(duenio?.plan, duenio);
  const contexto = await construirContexto(negocio.id);

  return NextResponse.json({
    cuota: {
      usadas: cuota.usadas ?? 0,
      limite: cuota.limite ?? 0,
      restantes: cuota.restantes ?? 0,
    },
    pendientes: {
      turnos: contexto.turnosHoy || 0,
      deudas: contexto.deudas || 0,
      stock: Array.isArray(contexto.stockBajo) ? contexto.stockBajo.length : 0,
      porCobrar: Math.round(contexto.porCobrar || 0),
    },
    esNuevo: (contexto.clientes || 0) === 0,
  });
}
