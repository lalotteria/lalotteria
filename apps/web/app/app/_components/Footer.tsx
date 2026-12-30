'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Trophy, Flame, Zap } from '../../_catalog/Icons';
import { ease } from './Modal';

interface LeaderboardEntry {
  position: number;
  name: string;
  value: number;
  type: 'spins' | 'prizes';
}

export default function Footer() {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<'spins' | 'prizes'>('spins');

  const leaderboardData: LeaderboardEntry[] = [
    { position: 1, name: 'Alex K.', value: 156, type: 'spins' },
    { position: 2, name: 'Sofia M.', value: 143, type: 'spins' },
    { position: 3, name: 'Marco R.', value: 128, type: 'spins' },
    { position: 4, name: 'Giulia P.', value: 95, type: 'spins' },
    { position: 5, name: 'Andrea V.', value: 87, type: 'spins' },
  ];

  const prizeLeaderboard: LeaderboardEntry[] = [
    { position: 1, name: 'Marco R.', value: 12, type: 'prizes' },
    { position: 2, name: 'Sofia M.', value: 11, type: 'prizes' },
    { position: 3, name: 'Giulia P.', value: 9, type: 'prizes' },
    { position: 4, name: 'Andrea V.', value: 8, type: 'prizes' },
    { position: 5, name: 'Luca B.', value: 7, type: 'prizes' },
  ];

  const displayData = tab === 'spins' ? leaderboardData : prizeLeaderboard;
  const medals = ['🥇', '🥈', '🥉'];

  return (
    <footer className="mt-16 pt-12 border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 md:px-7">
        {/* Collapsible Leaderboard Section */}
        <section className="mb-12 glass rounded-3xl overflow-hidden">
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="footer-leaderboard"
            className="w-full flex items-center justify-between px-6 py-5 hover:bg-white/5 transition"
          >
            <span className="flex items-center gap-3 font-baloo font-bold text-xl">
              <Trophy size={20} className="text-gold" /> Classifica Globale
            </span>
            <ChevronDown size={20} className="transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
          </button>

          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                id="footer-leaderboard"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease }}
                className="overflow-hidden"
              >
                <div className="px-6 pb-6">
                  {/* Tabs */}
                  <div role="tablist" aria-label="Tipo classifica" className="grid grid-cols-2 gap-1 p-1 rounded-full bg-navy-dark/60 mb-5">
                    {(['spins', 'prizes'] as const).map((t) => (
                      <button
                        key={t}
                        role="tab"
                        aria-selected={tab === t}
                        onClick={() => setTab(t)}
                        className={`relative py-2 rounded-full text-sm font-bold transition ${
                          tab === t ? 'text-navy-dark' : 'text-muted hover:text-white'
                        }`}
                      >
                        {tab === t && <motion.span layoutId="lb-pill" className="absolute inset-0 rounded-full bg-gold" transition={{ duration: 0.25, ease }} />}
                        <span className="relative">{t === 'spins' ? 'Spin totali' : 'Premi vinti'}</span>
                      </button>
                    ))}
                  </div>

                  {/* Leaderboard List */}
                  <motion.ol
                    key={tab}
                    role="tabpanel"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-2"
                  >
                    {displayData.map((entry, idx) => (
                      <li key={`${entry.name}-${idx}`} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3">
                        <span className="w-7 text-center font-baloo font-bold text-lg">{medals[idx] ?? entry.position}</span>
                        <div className="flex-1 flex items-center justify-between">
                          <span className="font-bold text-sm">{entry.name}</span>
                          <span className="text-gold font-bold text-sm">{entry.value} {tab === 'spins' ? 'spin' : 'premi'}</span>
                        </div>
                      </li>
                    ))}
                  </motion.ol>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Stats Grid */}
        <div className="grid md:grid-cols-3 gap-4 mb-12">
          <div className="glass rounded-3xl p-6 text-center">
            <Flame size={24} className="mx-auto text-orange mb-3" />
            <p className="text-xs text-muted uppercase font-semibold mb-2">Totale Spins</p>
            <p className="font-baloo font-bold text-3xl text-gold">24.5K</p>
          </div>
          <div className="glass rounded-3xl p-6 text-center">
            <Zap size={24} className="mx-auto text-gold mb-3" />
            <p className="text-xs text-muted uppercase font-semibold mb-2">Premi Distribuiti</p>
            <p className="font-baloo font-bold text-3xl text-gold">1.2K</p>
          </div>
          <div className="glass rounded-3xl p-6 text-center">
            <Trophy size={24} className="mx-auto text-gold mb-3" />
            <p className="text-xs text-muted uppercase font-semibold mb-2">Utenti Attivi</p>
            <p className="font-baloo font-bold text-3xl text-gold">892</p>
          </div>
        </div>

        {/* Links Section */}
        <div className="grid md:grid-cols-3 gap-8 py-8 border-t border-white/5">
          <div>
            <h3 className="font-baloo font-bold text-lg mb-4">Su La Lotteria</h3>
            <ul className="space-y-2 text-sm text-muted">
              <li><a href="#" className="hover:text-gold transition">Come funziona</a></li>
              <li><a href="#" className="hover:text-gold transition">I nostri partner</a></li>
              <li><a href="#" className="hover:text-gold transition">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h3 className="font-baloo font-bold text-lg mb-4">Legale</h3>
            <ul className="space-y-2 text-sm text-muted">
              <li><a href="#" className="hover:text-gold transition">Termini e Condizioni</a></li>
              <li><a href="#" className="hover:text-gold transition">Privacy Policy</a></li>
              <li><a href="#" className="hover:text-gold transition">Cookie Policy</a></li>
            </ul>
          </div>
          <div>
            <h3 className="font-baloo font-bold text-lg mb-4">Contatti</h3>
            <ul className="space-y-2 text-sm text-muted">
              <li><a href="mailto:info@lalotteria.it" className="hover:text-gold transition">info@lalotteria.it</a></li>
              <li><a href="#" className="hover:text-gold transition">Instagram</a></li>
              <li><a href="#" className="hover:text-gold transition">Twitter</a></li>
            </ul>
          </div>
        </div>

        {/* Copyright */}
        <div className="text-center py-6 text-xs text-muted border-t border-white/5">
          <p>&copy; 2026 La Lotteria. Tutti i diritti riservati.</p>
        </div>
      </div>
    </footer>
  );
}
