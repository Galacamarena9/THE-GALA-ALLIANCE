'use client';

import { useT } from '@/lib/i18n/client';
import { Pause, Play } from 'lucide-react';
import { useState } from 'react';

/** Pausa el vídeo de fondo y las animaciones de la portada (WCAG 2.2.2: todo lo que se mueve solo se puede parar). */
export function MotionToggle() {
  const tx = useT();
  const [paused, setPaused] = useState(false);
  function toggle() {
    const next = !paused;
    setPaused(next);
    document.documentElement.classList.toggle('motion-paused', next);
    document.querySelectorAll('video').forEach((v) => { if (next) v.pause(); else void v.play().catch(() => {}); });
  }
  return (
    <button type="button" onClick={toggle} aria-pressed={paused}
      className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[12px] font-semibold text-white/80 ring-1 ring-white/30 transition-colors hover:text-white hover:ring-white/60">
      {paused ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
      {paused ? tx('Reanudar movimiento') : tx('Pausar movimiento')}
    </button>
  );
}
