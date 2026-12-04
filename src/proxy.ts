import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_COOKIE_OPTIONS } from '@/lib/supabase/cookie-options';

/**
 * Refresca la sesión de Supabase en cada navegación y protege /app y /onboarding.
 * Es solo una primera barrera de UX: la seguridad real está en la RLS y en requireSession/requireAdmin.
 * Cloudflare (OpenNext): el proxy en Node es «experimental»; por eso nunca debe tumbar la página:
 * si Supabase no responde, se deja pasar y la propia página decide (requireSession redirige a /login).
 */
const PROTECTED = ['/app', '/onboarding'];
const isProtected = (p: string) => PROTECTED.some((root) => p === root || p.startsWith(`${root}/`));

export async function proxy(request: NextRequest) {
  // 19 · Id de petición: se propaga a la app (errores y logs) y se devuelve al navegador para soporte.
  const incoming = request.headers.get('x-request-id');
  const requestId = incoming && /^[A-Za-z0-9-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  request.headers.set('x-request-id', requestId);
  let response = NextResponse.next({ request });
  response.headers.set('x-request-id', requestId);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookieOptions: SUPABASE_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        response.headers.set('x-request-id', requestId);
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });

  const { pathname } = request.nextUrl;
  let isLoggedIn: boolean;
  try {
    const { data } = await supabase.auth.getClaims();
    isLoggedIn = Boolean(data?.claims?.sub);
  } catch {
    console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', event: 'proxy.session_check_failed', requestId }));
    return response;
  }

  if (!isLoggedIn && isProtected(pathname)) {
    const login = request.nextUrl.clone();
    login.pathname = '/login';
    login.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
    const redirect = NextResponse.redirect(login);
    redirect.headers.set('x-request-id', requestId);
    redirect.headers.set('Cache-Control', 'no-store');
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/health|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|woff2?)$).*)'],
};
