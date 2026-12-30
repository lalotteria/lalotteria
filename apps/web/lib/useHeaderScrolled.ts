'use client';

import { useEffect, useState } from 'react';

// Stato "pagina scorsa" per l'header, senza sfarfallio:
// - isteresi: si accende oltre 56px e si spegne solo sotto i 12px, così vicino alla soglia non rimbalza
// - un solo aggiornamento per fotogramma (requestAnimationFrame)
export function useHeaderScrolled(on = 56, off = 12) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let frame = 0;
    let state = false;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const next = state ? y > off : y > on;
      if (next !== state) { state = next; setScrolled(next); }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [on, off]);
  return scrolled;
}

// Contenitore dell'header: altezza sempre identica (nessun salto di layout); cambia solo la larghezza
// e compare, in dissolvenza, il fondo a pillola con la sfocatura.
export const headerInner = 'relative isolate mx-auto flex items-center justify-between gap-4 h-14 md:h-16 transition-[max-width,padding] duration-300 ease-out will-change-[max-width]';
export const headerWide = 'max-w-7xl px-2 md:px-4';
export const headerPill = 'max-w-5xl px-4 md:px-6';
export const headerBackdrop = (scrolled: boolean) =>
  `pointer-events-none absolute inset-0 -z-10 rounded-full border border-white/10 bg-navy-dark/70 backdrop-blur-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] transition-opacity duration-300 ease-out ${scrolled ? 'opacity-100' : 'opacity-0'}`;
