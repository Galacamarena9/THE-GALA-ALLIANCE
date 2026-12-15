import Link from 'next/link';

/**
 * Marca: monograma GA en verde sobre flúor, inclinado como un dorsal + THE GALA ALLIANCE en Archivo ancha.
 * `tone`: «theme» sigue el tema de la app; «light», blanco sobre los fondos negros de la web pública.
 */
export function Logo({ href = '/', tone = 'theme' }: { href?: string; tone?: 'theme' | 'light' }) {
  const text = tone === 'light' ? 'text-white' : 'text-paper';
  return (
    <Link href={href} className="group inline-flex shrink-0 items-center gap-2 min-[400px]:gap-2.5">
      {/* Sin aria-label: el nombre accesible es el texto visible (WCAG 2.5.3, etiqueta en el nombre). */}
      <span
        className="relative flex h-9 w-9 -skew-x-[10deg] items-center justify-center overflow-hidden bg-lime font-display text-[14px] text-night transition-transform duration-500 group-hover:-rotate-6"
        aria-hidden
      >
        GA
      </span>
      <span className={`whitespace-nowrap font-display text-[14px] tracking-[0.01em] min-[400px]:text-[17px] ${text}`}>
        THE GALA ALLIANCE
      </span>
    </Link>
  );
}
