import { Suspense } from 'react';
import { Logo } from '@/components/Logo';
import { navModeFor } from '@/lib/domain/navigation';
import type { AppRole } from '@/lib/types';
import { Sidebar } from '@/app/app/Sidebar';
import { MobileNav } from '@/app/app/MobileNav';
import { CommandPalette, type SearchEntity } from '@/app/app/CommandPalette';
import { Breadcrumbs } from '@/app/app/Breadcrumbs';
import { PageHeader } from '@/components/ui';
import type { RemoteResults } from '@/lib/domain/universal-search';

/** Shell de la app (barra lateral, raíl de tablet, móvil, búsqueda y migas) con datos ficticios: pruebas de teclado y diseño. */
export function ShellPreview({ role, people = [], demo }: { role: AppRole; people?: SearchEntity[]; demo?: RemoteResults }) {
  const mode = navModeFor({ roles: [role], primaryRole: role });
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:pl-0">
          <div className="app-brand w-auto shrink-0 lg:w-[260px] lg:px-6"><Logo href="/" /></div>
          <div className="flex min-w-0 flex-1 justify-end md:justify-start"><CommandPalette mode={mode} people={people} remote={false} demo={demo} /></div>
        </div>
      </header>
      <div className="flex">
        <aside className="night-scope sticky top-16 hidden h-[calc(100dvh-4rem)] w-[72px] shrink-0 bg-night py-4 md:block lg:hidden" aria-label="Navegación compacta">
          <Suspense><Sidebar mode={mode} compact /></Suspense>
        </aside>
        <aside className="night-scope sticky top-16 hidden h-[calc(100dvh-4rem)] w-[260px] shrink-0 overflow-y-auto bg-night px-3 py-5 lg:block">
          <Suspense><Sidebar mode={mode} /></Suspense>
        </aside>
        <main id="main-content" className="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-8 sm:pt-6 md:pb-12 lg:px-10 lg:pt-8">
          <div className="mx-auto max-w-6xl">
            <Suspense><Breadcrumbs mode={mode} /></Suspense>
            <PageHeader kicker={mode.label} title={mode.label} description={`Shell de ejemplo (datos ficticios): ${mode.primary.length} destinos${mode.more.length ? ' + Más' : ''}.`} />
          </div>
        </main>
      </div>
      <Suspense><MobileNav mode={mode} /></Suspense>
    </div>
  );
}
