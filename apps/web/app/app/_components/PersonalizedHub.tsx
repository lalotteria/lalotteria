'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Zap } from '../../_catalog/Icons';
import { api } from '../../../lib/api';
import ShareReferral from '../../_catalog/ShareReferral';
import { ease } from './Modal';

// Hub personale: solo numeri veri dell'utente + invito amici (spin gratuite)
export default function PersonalizedHub({ available, bonusSpins, refreshKey = 0 }: { available: number; bonusSpins: number; refreshKey?: number }) {
  const [open, setOpen] = useState(true);
  const [stats, setStats] = useState<{ plays: number; wins: number } | null>(null);

  useEffect(() => {
    api<{ plays: number; wins: number }>('/user/stats').then(setStats).catch(() => setStats(null));
  }, [refreshKey]);

  const cell = (label: string, value: number | string) => (
    <div className="rounded-2xl bg-white/5 p-3 text-center">
      <p className="text-xs text-muted mb-1 uppercase font-semibold tracking-widest">{label}</p>
      <p className="font-baloo font-bold text-xl text-gold">{value}</p>
    </div>
  );

  return (
    <section aria-labelledby="hub-title" className="glass rounded-3xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="hub-body"
        className="w-full flex items-center justify-between px-6 py-5 hover:bg-white/5 transition"
      >
        <span id="hub-title" className="flex items-center gap-3 font-baloo font-bold text-xl">
          <Zap size={20} className="text-gold" /> Il Tuo Hub
        </span>
        <ChevronDown size={20} className="transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="hub-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-6 space-y-5">
              <div className="grid grid-cols-3 gap-2">
                {cell('Giri', stats?.plays ?? '–')}
                {cell('Vinti', stats?.wins ?? '–')}
                {cell('Da usare', available)}
              </div>
              {bonusSpins > 0 && (
                <p className="rounded-2xl border border-gold/40 bg-gold/10 text-gold text-sm font-semibold text-center px-4 py-2">
                  Hai {bonusSpins} {bonusSpins === 1 ? 'spin gratuita' : 'spin gratuite'} da usare!
                </p>
              )}
              <div className="rounded-2xl border border-white/10 p-4">
                <ShareReferral bare refreshKey={refreshKey} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
