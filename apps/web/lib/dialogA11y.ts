'use client';

import { useEffect } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// vero solo se `root` è il pop-up più in alto (nel documento ci possono essere più pop-up uno sopra l'altro)
export const isTopDialog = (root: HTMLElement | null) => {
  if (!root) return false;
  const all = document.querySelectorAll('[role="dialog"]');
  return all[all.length - 1] === root;
};

// Con un pop-up aperto Tab e Maiusc+Tab restano dentro al pop-up e non finiscono sulla pagina dietro
export function useFocusTrap(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const root = ref.current;
      if (!root || !isTopDialog(root)) return;
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) { e.preventDefault(); root.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const cur = document.activeElement as HTMLElement | null;
      if (!cur || !root.contains(cur)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
      if (e.shiftKey && (cur === first || cur === root)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [ref, active]);
}

// Blocco dello scorrimento della pagina: con più pop-up aperti si sblocca solo quando si chiude l'ultimo
let locks = 0;
let saved = '';
export function lockScroll() {
  if (locks++ === 0) { saved = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0) document.body.style.overflow = saved;
  };
}
