import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { isWaitlistToken } from '@/lib/domain/waitlist';

/**
 * Baja de un clic para gestores de correo (cabecera List-Unsubscribe + List-Unsubscribe-Post, RFC 8058).
 * POST da de baja; GET lleva a la página /baja (con botón), para que un escáner de enlaces no dé de baja a nadie.
 */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');
  if (!isWaitlistToken(token) || !isSupabaseConfigured()) return new NextResponse('invalid', { status: 400 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('waitlist_unsubscribe', { p_token: token });
  if (error) return new NextResponse('error', { status: 500 });
  return new NextResponse(typeof data === 'string' ? data : 'invalid', { status: data === 'invalid' ? 400 : 200, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token');
  const url = new URL('/baja', req.nextUrl.origin);
  if (isWaitlistToken(token)) url.searchParams.set('token', token);
  return NextResponse.redirect(url, 303);
}
