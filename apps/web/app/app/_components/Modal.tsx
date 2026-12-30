'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { Check, Copy, X } from 'lucide-react';
import { copyText } from '../../../lib/api';
import { isTopDialog, lockScroll, useFocusTrap } from '../../../lib/dialogA11y';

export const ease = [0.22, 1, 0.36, 1] as const;

// Modale accessibile: Esc, click fuori, focus sul pannello all'apertura e ritorno al trigger alla chiusura.
// Disegnata nel <body> (portale) così nessun antenato con transform/filter può tagliare o sdoppiare lo sfondo;
// il pannello è opaco, il corpo scorre da solo e il piè di pagina (footer) resta fisso senza far vedere ciò che sta sotto.
export default function Modal({
  open,
  onClose,
  label,
  children,
  footer,
  className = '',
  flush = false,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    // Esc chiude solo il pop-up più in alto
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && isTopDialog(panel.current)) onCloseRef.current(); };
    window.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => {
      window.removeEventListener('keydown', onKey);
      unlock();
      trigger?.focus?.();
    };
  }, [open]);
  useFocusTrap(panel, open);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-[#030a2e]/80 backdrop-blur-md"
        >
          <motion.div
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.3, ease }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-h-[calc(100dvh-1.5rem)] sm:max-h-[min(92dvh,920px)] flex flex-col overflow-hidden rounded-3xl border border-gold/25 bg-brand-dialog shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_30px_90px_-20px_rgba(0,0,0,0.85)] outline-none ${className}`}
          >
            <button onClick={onClose} aria-label="Chiudi" className={`absolute top-4 right-4 z-20 h-9 w-9 grid place-items-center rounded-full transition ${flush ? 'bg-black/35 text-white hover:bg-black/55' : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'}`}>
              <X size={20} />
            </button>
            <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${flush ? '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'p-6 sm:p-8'}`}>{children}</div>
            {footer && <div className="shrink-0 border-t border-white/10 bg-ink px-6 sm:px-8 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function CopyButton({ text, className = '' }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={async () => setCopied(await copyText(text))}
      aria-label={copied ? 'Codice copiato' : `Copia codice ${text}`}
      className={`inline-flex items-center gap-2 rounded-xl bg-navy-dark/70 border border-gold/30 px-4 py-2.5 font-mono font-bold tracking-wider text-gold hover:border-gold transition ${className}`}
    >
      <span>{text}</span>
      {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} className="text-muted" />}
      <span className="sr-only" aria-live="polite">{copied ? 'Copiato' : ''}</span>
    </button>
  );
}
