'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Trophy } from '../../_catalog/Icons';
import { api, type LeaderboardEntry, type LeaderboardType } from '../../../lib/api';
import { ease } from './Modal';

const POLL_MS = 10_000;
const MEDALS = ['🥇', '🥈', '🥉'];
const TABS: { id: LeaderboardType; label: string }[] = [
  { id: 'premi', label: 'Premi vinti' },
  { id: 'spin', label: 'Spin totali' },
];

// refreshKey cambia dopo ogni giro dell'utente: aggiorna subito senza aspettare il polling
export default function Leaderboard({ refreshKey }: { refreshKey: number }) {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<LeaderboardType>('premi');
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async (type: LeaderboardType, signal?: AbortSignal) => {
    try {
      const data = await api<{ entries: LeaderboardEntry[] }>(`/leaderboard?type=${type}`, { signal });
      setEntries(data.entries);
      setError(false);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setError(true);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setEntries(null);
    load(tab, ctrl.signal);
    // Polling solo con tab visibile
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(tab, ctrl.signal); }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') load(tab, ctrl.signal); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      ctrl.abort();
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [open, tab, load, refreshKey]);

  return (
    <section aria-labelledby="leaderboard-title" className="glass rounded-3xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="leaderboard-body"
        className="w-full flex items-center justify-between px-6 py-5 hover:bg-white/5 transition"
      >
        <span id="leaderboard-title" className="flex items-center gap-3 font-baloo font-bold text-xl">
          <Trophy size={20} className="text-gold" /> Classifica
        </span>
        <ChevronDown size={20} className="transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="leaderboard-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-6">
              <div role="tablist" aria-label="Tipo classifica" className="grid grid-cols-2 gap-1 p-1 rounded-full bg-navy-dark/60 mb-5">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={`relative py-2 rounded-full text-sm font-bold transition ${tab === t.id ? 'text-navy-dark' : 'text-muted hover:text-white'}`}
                  >
                    {tab === t.id && <motion.span layoutId="lb-pill" className="absolute inset-0 rounded-full bg-gold" transition={{ duration: 0.25, ease }} />}
                    <span className="relative">{t.label}</span>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.ol
                  key={tab}
                  role="tabpanel"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-2 min-h-[16rem]"
                >
                  {entries === null && !error && Array.from({ length: 5 }, (_, i) => (
                    <li key={i} className="h-12 rounded-2xl bg-white/5 animate-pulse" />
                  ))}
                  {error && <li className="text-sm text-muted py-6 text-center">Classifica non disponibile al momento.</li>}
                  {entries?.length === 0 && <li className="text-sm text-muted py-6 text-center">Nessuno in classifica. Il primo posto è tuo!</li>}
                  {entries?.map((e, i) => (
                    <li key={`${e.nome}-${i}`} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3">
                      <span className="w-7 text-center font-baloo font-bold text-lg" aria-label={`Posizione ${i + 1}`}>{MEDALS[i] ?? i + 1}</span>
                      <div className="min-w-0 flex-1 text-sm">
                        {'total_spins' in e ? (
                          <p className="flex justify-between gap-2">
                            <span className="font-bold truncate">{e.nome}</span>
                            <span className="text-gold font-bold shrink-0">{e.total_spins} spin</span>
                          </p>
                        ) : (
                          <p className="leading-snug">
                            <span className="font-bold">{e.nome}</span> <span className="text-muted">ha vinto</span>{' '}
                            <span className="text-gold font-bold">{e.prize_name}</span> <span className="text-muted">da</span> {e.company_name}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </motion.ol>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
