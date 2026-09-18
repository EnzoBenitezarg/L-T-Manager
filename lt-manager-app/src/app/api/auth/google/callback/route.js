import { callbackGoogle } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

// GET /api/auth/google/callback → canjea el código, abre sesión y redirige
export async function GET(request) {
  return callbackGoogle(request);
}