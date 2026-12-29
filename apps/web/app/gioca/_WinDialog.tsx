'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { CalendarClock, ExternalLink, Gift, MapPin, ScanLine, Sparkles, Ticket } from 'lucide-react';
import ShareReferral from '../_catalog/ShareReferral';
import Modal, { CopyButton, ease } from '../app/_components/Modal';
import { formatDate, type SpinLoss, type SpinResult } from '../../lib/api';

const webUrl = (v: string) => (v.startsWith('http') ? v : `https://${v}`);

// coriandoli fissi nell'intestazione (nessuna immagine esterna)
const CONFETTI = [
  [8, 22, '#ffc01c', 10], [18, 70, '#ffffff', 6], [30, 14, '#fb621f', 8], [44, 78, '#ffc01c', 7], [58, 18, '#ffffff', 9],
  [70, 66, '#fb621f', 6], [82, 26, '#ffc01c', 10], [92, 74, '#ffffff', 7], [12, 48, '#fb621f', 5], [88, 48, '#ffc01c', 5],
] as const;

function Banner({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative h-44 md:h-52 overflow-hidden" style={{ background: 'radial-gradient(120% 140% at 50% 0%, #ffc01c 0%, #fb621f 45%, #7a2a1a 100%)' }}>
      <motion.svg aria-hidden viewBox="-100 -100 200 200" className="absolute left-1/2 top-1/2 w-[520px] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-25" animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}>
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0 L-9 -100 L9 -100 Z" fill="#fff" transform={`rotate(${i * 22.5})`} opacity={i % 2 ? 0.4 : 0.9} />)}
      </motion.svg>
      {CONFETTI.map(([x, y, c, s], i) => (
        <motion.i key={i} aria-hidden className="absolute block rounded-sm" style={{ left: `${x}%`, top: `${y}%`, width: s, height: s * 1.6, background: c, rotate: i * 37 }} initial={reduce ? false : { opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05, duration: 0.5, ease }} />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0a1540] via-transparent to-transparent" />
      {children}
    </div>
  );
}

function CompanyBadge({ name, logo, color }: { name: string; logo?: string | null; color?: string | null }) {
  return (
    <div className="absolute left-1/2 -bottom-10 -translate-x-1/2 w-24 h-24 rounded-3xl bg-white ring-4 ring-[#0a1540] shadow-2xl overflow-hidden flex items-center justify-center">
      {logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt={`Logo ${name}`} className="w-full h-full object-contain" /> : <span className="font-baloo font-bold text-4xl" style={{ color: color || '#0a1540' }}>{name.charAt(0).toUpperCase()}</span>}
    </div>
  );
}

const STEPS = [
  [ScanLine, 'Mostra il codice', 'In negozio o online, quando ti viene richiesto.'],
  [MapPin, 'Vai da {company}', 'Il premio è valido presso l\u2019attività che lo offre.'],
  [Gift, 'Ritira il premio', 'Il personale lo convalida e il premio è tuo.'],
] as const;

export default function WinDialog({ open, onClose, win, loss, shareKey, logo }: { open: boolean; onClose: () => void; win: SpinResult | null; loss: SpinLoss | null; shareKey: number; logo?: string | null }) {
  return (
    <Modal open={open && (win !== null || loss !== null)} onClose={onClose} label={loss ? 'Nessuna vincita' : 'Hai vinto'} className="max-w-xl" flush>
      {win && win.draw && (
        <div>
          <Banner>
            <div className="absolute inset-x-0 bottom-6 text-center"><Ticket size={46} className="mx-auto text-white drop-shadow" aria-hidden /></div>
          </Banner>
          <div className="px-6 md:px-10 pt-8 pb-8 text-center">
            <h2 className="font-baloo font-bold text-4xl text-white mb-1">Hai trovato un biglietto!</h2>
            <p className="text-gold font-baloo font-bold text-2xl leading-tight mb-3">Estrazione: {win.draw.prize_name}</p>
            <p className="text-muted mb-6">Ora hai <b className="text-white">{win.draw.tickets}</b> {win.draw.tickets === 1 ? 'biglietto' : 'biglietti'}. Più ne trovi, più possibilità hai di vincere.</p>
            <div className="flex flex-col gap-2.5">
              <Link href={`/estrazione/${win.draw.id}`} className="rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-baloo font-bold text-lg py-3.5 btn-glow transition">Vedi l&apos;estrazione</Link>
              <Link href="/aziende" className="rounded-full py-3 font-bold text-muted hover:text-white transition">Scopri altre aziende</Link>
            </div>
            <div className="mt-6 text-left"><ShareReferral refreshKey={shareKey} /></div>
          </div>
        </div>
      )}

      {win && !win.draw && (
        <div>
          <Banner>
            <div className="absolute inset-x-0 top-7 text-center">
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1, duration: 0.5, ease }} className="inline-flex items-center gap-2 rounded-full bg-white/95 text-[#0a1540] px-5 py-2 font-baloo font-bold text-lg shadow-xl">
                <Sparkles size={18} aria-hidden /> Hai vinto!
              </motion.div>
            </div>
            <CompanyBadge name={win.company.name} logo={logo} />
          </Banner>

          <div className="px-6 md:px-10 pt-14 pb-8 text-center">
            <p className="text-sm text-muted mb-1">{win.company.name} ti regala</p>
            <h2 className="font-baloo font-bold text-3xl md:text-4xl text-gold leading-tight mb-2">{win.prize.name}</h2>
            {win.message && <p className="text-sm text-muted mb-2">{win.message}</p>}

            {/* biglietto con il codice */}
            <div className="relative my-6 rounded-2xl border border-dashed border-gold/50 bg-white/5 px-5 py-5">
              <i aria-hidden className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#0a1540] border-r border-gold/40" />
              <i aria-hidden className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#0a1540] border-l border-gold/40" />
              <p className="text-xs uppercase tracking-[0.2em] text-muted mb-2">Il tuo codice</p>
              <CopyButton text={win.code} className="w-full justify-between text-xl md:text-2xl" />
              <p className="mt-3 inline-flex items-center gap-2 text-sm text-muted"><CalendarClock size={15} aria-hidden /> Valido fino al <b className="text-white">{formatDate(win.expires_at)}</b></p>
            </div>

            <ol className="grid sm:grid-cols-3 gap-3 text-left mb-7">
              {STEPS.map(([Icon, title, text], i) => (
                <li key={title} className="rounded-2xl bg-white/5 p-4">
                  <span className="w-9 h-9 rounded-xl bg-gold/15 text-gold grid place-items-center mb-3"><Icon size={18} aria-hidden /></span>
                  <p className="font-bold text-sm mb-1">{i + 1}. {title.replace('{company}', win.company.name)}</p>
                  <p className="text-xs text-muted leading-relaxed">{text}</p>
                </li>
              ))}
            </ol>

            <div className="flex flex-col gap-2.5">
              {win.company.website && (
                <a href={webUrl(win.company.website)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-baloo font-bold text-lg py-3.5 btn-glow transition">Visita {win.company.name} <ExternalLink size={16} aria-hidden /></a>
              )}
              <div className="grid sm:grid-cols-2 gap-2.5">
                <Link href="/app" className="rounded-full glass py-3 font-bold hover:border-gold/50 transition">I miei premi</Link>
                <Link href="/aziende" className="rounded-full glass py-3 font-bold hover:border-gold/50 transition">Scopri altre aziende</Link>
              </div>
            </div>
            <p className="text-[11px] text-muted mt-5">{win.company.name} potrà contattarti per consegnarti il premio, se hai dato il consenso in fase di iscrizione.</p>
            <div className="mt-6 text-left"><ShareReferral refreshKey={shareKey} /></div>
          </div>
        </div>
      )}

      {loss && (
        <div className="px-6 md:px-10 py-10 text-center">
          <h2 className="font-baloo font-bold text-3xl leading-tight mb-2">Giro non riuscito</h2>
          <p className="text-sm text-muted mb-6">{loss.message || 'Non è stato possibile assegnare un premio. Riprova tra poco.'}</p>
          <Link href="/aziende" className="inline-block rounded-full bg-orange px-6 py-3 font-bold btn-glow transition">Scopri altre aziende</Link>
        </div>
      )}
    </Modal>
  );
}
