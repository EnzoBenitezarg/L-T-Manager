import { iniciarLoginGoogle } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

// GET /api/auth/google → redirige al consentimiento de Google
export async function GET(request) {
  return iniciarLoginGoogle(request);
}