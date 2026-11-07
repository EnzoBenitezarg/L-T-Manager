import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/health — para uptime checks. No expone datos del negocio.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: 'ok', fecha: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false, db: 'error' }, { status: 503 });
  }
}
