'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Check, Copy, X } from 'lucide-react';
import { copyText } from '../../../lib/api';

export const ease = [0.22, 1, 0.36, 1] as const;

// Modale accessibile: Esc, click fuori, focus sul pannello all'apertura e ritorno al trigger alla chiusura
export default function Modal({
  open,
  onClose,
  label,
  children,
  className = '',
  flush = false,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      trigger?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-navy-dark/70 backdrop-blur-sm flex items-center justify-center p-4"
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
            className={`glass relative w-full max-h-[90vh] overflow-y-auto rounded-3xl border border-gold/20 ${flush ? 'p-0' : 'p-8'} outline-none ${className}`}
            style={{ background: 'rgba(10, 21, 64, 0.92)' }}
          >
            <button onClick={onClose} aria-label="Chiudi" className={`absolute top-5 right-5 z-10 p-1.5 transition ${flush ? 'rounded-full bg-black/30 text-white hover:bg-black/50' : 'text-muted hover:text-gold'}`}>
              <X size={22} />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
