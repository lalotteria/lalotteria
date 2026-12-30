'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Zap } from '../../_catalog/Icons';
import { api } from '../../../lib/api';
import { ease } from './Modal';

interface Win { id: string; name: string; prize: string; company: string; is_ticket: boolean; at: string }

const POLL_MS = 15_000;
const ago = (iso: string) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'ora';
  if (s < 3600) return `${Math.floor(s / 60)}m fa`;
  if (s < 86400) return `${Math.floor(s / 3600)}h fa`;
  return `${Math.floor(s / 86400)}g fa`;
};

// Vincite reali più recenti (nomi abbreviati), aggiornate ogni pochi secondi con tab visibile
export default function LiveFeed({ refreshKey = 0 }: { refreshKey?: number }) {
  const [open, setOpen] = useState(true);
  const [feed, setFeed] = useState<Win[] | null>(null);

  const load = useCallback(() => {
    api<{ feed: Win[] }>('/feed').then((d) => setFeed(d.feed)).catch(() => setFeed((f) => f ?? []));
  }, []);

  useEffect(() => {
    if (!open) return;
    load();
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, POLL_MS);
    return () => clearInterval(id);
  }, [open, load, refreshKey]);

  return (
    <section aria-labelledby="feed-title" className="glass rounded-3xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="feed-body"
        className="w-full flex items-center justify-between px-6 py-5 hover:bg-white/5 transition"
      >
        <span id="feed-title" className="flex items-center gap-3 font-baloo font-bold text-xl">
          <Zap size={20} className="text-gold animate-pulse" /> Vincite live
        </span>
        <ChevronDown size={20} className="transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="feed-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-6 space-y-2 max-h-96 overflow-y-auto">
              {feed === null ? (
                <div className="h-16 rounded-2xl bg-white/5 animate-pulse" />
              ) : feed.length === 0 ? (
                <p className="text-xs text-muted text-center py-4">Nessuna vincita ancora: la prossima potresti essere tu!</p>
              ) : (
                <AnimatePresence mode="popLayout">
                  {feed.map((w) => (
                    <motion.div key={w.id} layout initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="rounded-2xl bg-white/5 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-gold truncate">{w.name}</p>
                          <p className="text-xs text-white leading-snug">
                            {w.is_ticket ? (
                              <>ha trovato un <span className="font-bold">biglietto</span> per l&apos;estrazione finale</>
                            ) : (
                              <>ha vinto <span className="font-bold">{w.prize}</span> da <span className="font-semibold text-gold">{w.company}</span></>
                            )}
                          </p>
                        </div>
                        <span className="text-xs text-muted shrink-0 whitespace-nowrap">{ago(w.at)}</span>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
