import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { parseConfig } from '@/lib/negocioConfig';
import { negocioPublico } from '@/lib/reservasPublicas';
import { normalizarReglas } from '@/lib/disponibilidad';
import {
  normalizarPagina,
  simplificarPagina,
  paginaParaCliente,
  serviciosParaCliente,
  productosParaCliente,
  MAX_FOTOS,
} from '@/lib/paginaNegocio';
import { infoRubro, accionDe, MODOS } from '@/lib/rubros';
import { planPaginaCompleta, maxFotosPagina } from '@/lib/planes';
import { leerFotos } from '@/lib/fotosPagina';
import { getNegocioActivo, getUsuario } from '@/lib/auth';

// Vista previa del panel: el dueño ve su página aunque todavía no esté publicada.
// Solo con su sesión y solo su negocio activo; para el resto, la ruta no cambia.
async function negocioParaVistaPrevia(id) {
  const [usuario, activo] = await Promise.all([getUsuario(), getNegocioActivo()]);
  if (!usuario || !activo || activo.id !== Number(id)) return null;
  const negocio = await prisma.negocio.findUnique({ where: { id: activo.id } });
  const duenio = await prisma.usuario.findUnique({ where: { id: negocio.usuarioId }, select: { plan: true } });
  return { ...negocio, planDuenio: duenio?.plan };
}

// GET /api/publico/[negocioId]/datos — info + servicios + horarios de un negocio público
export async function GET(request, { params }) {
  try {
    const { negocioId } = await params;
    const previa = new URL(request.url).searchParams.get('previa') === '1';
    const negocio = (await negocioPublico(negocioId)) || (previa ? await negocioParaVistaPrevia(negocioId) : null);
    if (!negocio) {
      return NextResponse.json({ error: 'Negocio no encontrado o sin reservas online' }, { status: 404 });
    }

    const rubro = infoRubro(negocio.rubro);
    const conCatalogo = rubro.modo === 'catalogo' || rubro.modo === 'mayorista';
    const [servicios, horarios, formulario, miembros, productos, fotos] = await Promise.all([
      prisma.servicio.findMany({ where: { negocioId: negocio.id }, orderBy: { nombre: 'asc' } }),
      prisma.horario.findMany({ where: { negocioId: negocio.id }, orderBy: { diaSemana: 'asc' } }),
      prisma.formulario.findFirst({
        where: { negocioId: negocio.id, activo: true },
        select: {
          id: true,
          nombre: true,
          preguntas: {
            orderBy: { id: 'asc' },
            select: { id: true, tipo: true, texto: true, opciones: true, obligatoria: true },
          },
        },
      }),
      prisma.miembro.findMany({
        where: { negocioId: negocio.id, activo: true },
        select: { id: true, color: true, usuario: { select: { nombre: true } } },
        orderBy: { id: 'asc' },
      }),
      conCatalogo
        ? prisma.producto.findMany({
            where: { negocioId: negocio.id },
            select: { id: true, nombre: true, precio: true, precioMayorista: true, unidad: true, stock: true },
            orderBy: { nombre: 'asc' },
          })
        : [],
      leerFotos(negocio.id),
    ]);

    const configPublica = parseConfig(negocio.config);
    const completa = planPaginaCompleta(negocio.planDuenio);
    const normal = normalizarPagina(configPublica.pagina, negocio.rubro);
    const pagina = completa ? normal : simplificarPagina(normal); // para servicios y productos ocultos
    const fotosVisibles = fotos.slice(0, maxFotosPagina(negocio.planDuenio, MAX_FOTOS));
    const reglas = normalizarReglas(configPublica.reservas);
    const hoy = new Date();
    const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    // Solo el nombre de pila de quien atiende, y solo si el dueño deja elegir.
    const online = reglas.profesionales ? miembros.filter((m) => reglas.profesionales.includes(m.id)) : miembros;
    const profesionales =
      reglas.elegirProfesional && online.length > 1
        ? online.map((m) => ({ id: m.id, nombre: String(m.usuario.nombre || '').split(' ')[0], color: m.color }))
        : [];
    return NextResponse.json({
      negocio: {
        id: negocio.id,
        nombre: negocio.nombre,
        rubro: negocio.rubro,
        logo: negocio.logo,
        branding: { color: configPublica.branding.color || null },
      },
      modo: rubro.modo,
      accion: accionDe(rubro.key),
      seccion: MODOS[rubro.modo].seccion,
      pagina: paginaParaCliente({
        pagina: normal,
        rubro: negocio.rubro,
        descripcion: configPublica.branding.sobreTexto || '',
        zona: configPublica.branding.zona || '',
        fotos: fotosVisibles,
        completa,
        hoyIso,
      }),
      productos: productosParaCliente(productos, pagina.productosOcultos, rubro.modo),
      servicios: serviciosParaCliente(servicios, pagina.serviciosOcultos),
      horarios: horarios.map((h) => ({ diaSemana: h.diaSemana, abierto: h.abierto, apertura: h.apertura, cierre: h.cierre })),
      reglas: {
        diasMax: reglas.diasMax,
        anticipacionMin: reglas.anticipacionMin,
        pausas: reglas.pausas,
        senia: reglas.senia,
        mensaje: reglas.mensaje,
      },
      profesionales,
      cancelaciones: configPublica.cancelaciones,
      formulario: formulario
        ? {
            id: formulario.id,
            nombre: formulario.nombre,
            preguntas: formulario.preguntas.map((p) => ({
              id: p.id,
              tipo: p.tipo,
              texto: p.texto,
              obligatoria: p.obligatoria,
              opciones: p.opciones ? JSON.parse(p.opciones) : null,
            })),
          }
        : null,
    });
  } catch (error) {
    console.error('publico/datos error', error);
    return NextResponse.json({ error: 'Error al obtener el negocio' }, { status: 500 });
  }
}