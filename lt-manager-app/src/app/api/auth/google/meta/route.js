import { NextResponse } from 'next/server';
import { googleConfigurado } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

// GET /api/auth/google/meta → el frontend decide si mostrar el botón
export async function GET() {
  return NextResponse.json({ habilitado: googleConfigurado });
}