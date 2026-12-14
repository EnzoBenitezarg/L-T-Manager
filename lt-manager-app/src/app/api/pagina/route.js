import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirNegocio, exigirDuenio } from '@/lib/apiSegura';
import { getMiembroActivo } from '@/lib/auth';
import { esDuenioDeNegocio } from '@/lib/permisos';
import { parseConfig, serializarConfig } from '@/lib/negocioConfig';
import { normalizarPagina, LARGO_DESCRIPCION, MAX_FOTOS } from '@/lib/paginaNegocio';
import { infoRubro } from '@/lib/rubros';
import { leerFotos } from '@/lib/fotosPagina';
import { planPaginaCompleta, maxFotosPagina } from '@/lib/planes';

async function estado(negocioId) {
  const negocio = await prisma.negocio.findUnique({
    where: { id: negocioId },
    select: { id: true, nombre: true, rubro: true, publico: true, config: true, usuarioId: true },
  });
  const duenio = await prisma.usuario.findUnique({ where: { id: negocio.usuarioId }, select: { plan: true } });
  const [servicios, productos, fotos] = await Promise.all([
    prisma.servicio.findMany({
      where: { negocioId },
      select: { id: true, nombre: true, descripcion: true, precio: true, duracion: true },
      orderBy: { nombre: 'asc' },
    }),
    prisma.producto.findMany({
      where: { negocioId },
      select: { id: true, nombre: true, precio: true, precioMayorista: true, unidad: true, stock: true },
      orderBy: { nombre: 'asc' },
    }),
    leerFotos(negocioId),
  ]);
  const config = parseConfig(negocio.config);
  const rubro = infoRubro(negocio.rubro);
  return {
    negocioId: negocio.id,
    nombre: negocio.nombre,
    publico: negocio.publico,
    rubro: { key: rubro.key, label: rubro.label, modo: rubro.modo, categoria: rubro.categoria, campos: rubro.campos },
    colorMarca: config.branding.color || null,
    descripcion: config.branding.sobreTexto || '',
    zona: config.branding.zona || '',
    pagina: normalizarPagina(config.pagina, negocio.rubro),
    plan: { completa: planPaginaCompleta(duenio?.plan), maxFotos: maxFotosPagina(duenio?.plan, MAX_FOTOS) },
    fotos,
    servicios,
    productos,
  };
}

// GET /api/pagina — lo que muestra la página pública del negocio. Lo ve todo el equipo.
export async function GET() {
  const ctx = await exigirNegocio();
  if (ctx instanceof Response) return ctx;
  try {
    const miembro = await getMiembroActivo(ctx.negocio.id);
    return NextResponse.json({ ...(await estado(ctx.negocio.id)), puedeEditar: esDuenioDeNegocio(ctx.usuario, ctx.negocio, miembro) });
  } catch (error) {
    console.error('[pagina]', error);
    return NextResponse.json({ error: 'No se pudo cargar tu página' }, { status: 500 });
  }
}

// PUT /api/pagina — solo el dueño. body: { descripcion, zona, pagina }
export async function PUT(request) {
  const ctx = await exigirDuenio();
  if (ctx instanceof Response) return ctx;
  const { negocio, usuario } = ctx;
  try {
    const body = await request.json();
    const actual = await prisma.negocio.findUnique({ where: { id: negocio.id }, select: { config: true, rubro: true } });
    const config = parseConfig(actual?.config);
    const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim().slice(0, LARGO_DESCRIPCION) : '';
    const zona = typeof body.zona === 'string' ? body.zona.trim().slice(0, 60) : '';

    await prisma.$transaction([
      prisma.negocio.update({
        where: { id: negocio.id },
        data: {
          config: serializarConfig({
            ...config,
            branding: { ...config.branding, sobreTexto: descripcion, zona },
            pagina: normalizarPagina(body.pagina, actual?.rubro),
          }),
        },
      }),
      prisma.auditoria.create({
        data: { negocioId: negocio.id, usuarioId: usuario.id, accion: 'CAMBIO_PAGINA', detalle: 'Actualizó la página pública.' },
      }),
    ]);
    return NextResponse.json({ ...(await estado(negocio.id)), puedeEditar: true });
  } catch (error) {
    console.error('[pagina]', error);
    return NextResponse.json({ error: 'No se pudo guardar tu página' }, { status: 500 });
  }
}
