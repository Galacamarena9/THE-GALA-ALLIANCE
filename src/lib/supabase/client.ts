'use client';

import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_COOKIE_OPTIONS } from './cookie-options';

/** Cliente del navegador (clave publicable). Solo para subir archivos a Storage: la RLS decide quién puede. */
export function createBrowserSupabase() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    // Mismas opciones que el servidor: si el navegador renueva la sesión, la cookie sigue siendo Secure en HTTPS.
    cookieOptions: { ...SUPABASE_COOKIE_OPTIONS, secure: typeof location !== 'undefined' ? location.protocol === 'https:' : SUPABASE_COOKIE_OPTIONS.secure },
  });
}
