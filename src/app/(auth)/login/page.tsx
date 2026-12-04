import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { getT } from '@/lib/i18n/server-t';
import type { Metadata } from 'next';
import { publicMeta } from '@/lib/seo/page-meta';
import { LoginForm } from './LoginForm';
import { Notice } from '@/components/ui';
import { loginNotice } from '@/lib/domain/auth-flow';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({ title: tx('Entrar'), description: tx('Entra en tu espacio de The Gala Alliance.'), path: '/login', locale: tx.locale, robots: { index: false, follow: true } });
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const tx = await getT();
  const { next, error } = await searchParams;
  // Enlace del correo caducado, ya usado o abierto en otro navegador (ver /auth/callback).
  const notice = loginNotice(typeof error === 'string' ? error : null);
  return (
    <>
      <div className="mb-4 flex justify-end"><LanguageSwitcher current={tx.locale} /></div>
      <h1 className="text-3xl text-paper">{tx('Bienvenido de nuevo')}</h1>
      <p className="mb-8 mt-3 text-sm text-muted">{tx('Entra para seguir con tu proceso.')}</p>
      {notice && <div className="mb-5" role="status" data-testid="login-notice"><Notice tone="warn">{tx(notice)}</Notice></div>}
      <LoginForm next={next} />
    </>
  );
}
