'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { CalendarClock, ExternalLink, MapPin, ScanLine } from 'lucide-react';
import { Gift, Sparkles, Ticket } from '../_catalog/Icons';
import ShareReferral from '../_catalog/ShareReferral';
import Modal, { CopyButton, ease } from '../app/_components/Modal';
import { copyText, formatDate, type SpinLoss, type SpinResult } from '../../lib/api';
import QrCode from '../app/_components/QrCode';

const webUrl = (v: string) => (v.startsWith('http') ? v : `https://${v}`);

// coriandoli fissi nell'intestazione (nessuna immagine esterna)
const CONFETTI = [
  [8, 22, '#ffc01c', 10], [18, 70, '#ffffff', 6], [30, 14, '#fb621f', 8], [44, 78, '#ffc01c', 7], [58, 18, '#ffffff', 9],
  [70, 66, '#fb621f', 6], [82, 26, '#ffc01c', 10], [92, 74, '#ffffff', 7], [12, 48, '#fb621f', 5], [88, 48, '#ffc01c', 5],
] as const;

// colonna sinistra: sfondo a raggi con coriandoli, contenuto centrato
function Hero({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative overflow-hidden flex flex-col items-center justify-center text-center px-6 py-6 lg:px-8" style={{ background: 'radial-gradient(130% 90% at 50% 0%, #ffc01c 0%, #fb621f 38%, #5a1f2a 75%, #0a1540 100%)' }}>
      <motion.svg aria-hidden viewBox="-100 -100 200 200" className="absolute left-1/2 top-[18%] w-[560px] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-20" animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}>
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0 L-9 -100 L9 -100 Z" fill="#fff" transform={`rotate(${i * 22.5})`} opacity={i % 2 ? 0.4 : 0.9} />)}
      </motion.svg>
      {CONFETTI.map(([x, y, c, s], i) => (
        <motion.i key={i} aria-hidden className="absolute block rounded-sm" style={{ left: `${x}%`, top: `${y * 0.32}%`, width: s, height: s * 1.6, background: c, rotate: i * 37 }} initial={reduce ? false : { opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05, duration: 0.5, ease }} />
      ))}
      <div className="relative w-full flex flex-col items-center">{children}</div>
    </div>
  );
}

function CompanyBadge({ name, logo, color }: { name: string; logo?: string | null; color?: string | null }) {
  return (
    <div className="w-20 h-20 rounded-[22px] bg-white ring-4 ring-[#0a1540]/80 shadow-2xl p-2.5 flex items-center justify-center">
      {logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt={`Logo ${name}`} className="max-w-full max-h-full object-contain" /> : <span className="font-baloo font-bold text-4xl leading-none" style={{ color: color || '#0a1540' }}>{name.charAt(0).toUpperCase()}</span>}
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
    <Modal open={open && (win !== null || loss !== null)} onClose={onClose} label={loss ? 'Nessuna vincita' : 'Hai vinto'} className="max-w-4xl" flush>
      {win && win.draw && (
        <div className="grid lg:grid-cols-[1fr_1fr]">
          <Hero>
            <Ticket size={52} className="text-white drop-shadow mb-4" aria-hidden />
            <h2 className="font-baloo font-bold text-4xl text-white mb-1">Hai trovato un biglietto!</h2>
            <p className="text-white font-baloo font-bold text-2xl leading-tight mb-3">Estrazione: {win.draw.prize_name}</p>
            <p className="text-white/85 max-w-sm">Ora hai <b>{win.draw.tickets}</b> {win.draw.tickets === 1 ? 'biglietto' : 'biglietti'}. Più ne trovi, più possibilità hai di vincere.</p>
          </Hero>
          <div className="p-5 lg:p-7 flex flex-col justify-center gap-3.5">
            <div className="grid sm:grid-cols-2 gap-2.5">
              <Link href={`/estrazione/${win.draw.id}`} className="rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-baloo font-bold text-center py-3 btn-glow transition">Vedi l&apos;estrazione</Link>
              <Link href="/aziende" className="rounded-full glass py-3 text-center font-bold hover:border-gold/50 transition">Scopri altre aziende</Link>
            </div>
            <ShareReferral refreshKey={shareKey} bare />
          </div>
        </div>
      )}

      {win && !win.draw && (
        <div className="grid lg:grid-cols-[1fr_1.05fr]">
          <Hero>
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1, duration: 0.5, ease }} className="inline-flex items-center gap-2 rounded-full bg-white/95 text-[#0a1540] px-4 py-1.5 font-baloo font-bold text-base shadow-xl mb-4">
              <Sparkles size={18} aria-hidden /> Hai vinto!
            </motion.div>
            <CompanyBadge name={win.company.name} logo={logo} />
            <p className="text-sm text-white/85 mt-3 mb-0.5">{win.company.name} ti regala</p>
            <h2 className="font-baloo font-bold text-2xl lg:text-3xl text-white leading-tight mb-1 drop-shadow">{win.prize.name}</h2>
            {win.message && <p className="text-sm text-white/80">{win.message}</p>}

            {/* biglietto con il codice */}
            <div className="relative mt-4 w-full max-w-sm rounded-2xl border border-dashed border-gold/60 bg-[#0a1540]/85 px-4 py-3 backdrop-blur">
              <p className="text-xs text-muted mb-1.5">Il tuo codice</p>
              <CopyButton text={win.code} className="w-full justify-between text-xl" />
              <div className="mt-3 flex items-center gap-3 text-left">
                <QrCode code={win.code} size={64} className="shrink-0" />
                <div className="min-w-0 text-xs text-muted">
                  <p className="inline-flex items-center gap-1.5"><CalendarClock size={14} aria-hidden /> Valido fino al <b className="text-white">{formatDate(win.expires_at)}</b></p>
                  {win.coupon_code
                    ? <p className="mt-1.5">Codice sconto: <button type="button" onClick={() => void copyText(win.coupon_code!)} className="font-mono font-bold text-gold hover:underline" title="Copia">{win.coupon_code}</button></p>
                    : <p className="mt-1.5">Mostra il QR o il codice al personale.</p>}
                </div>
              </div>
            </div>
          </Hero>

          <div className="p-5 lg:p-7 flex flex-col justify-center gap-3.5">
            <ol className="space-y-2">
              {STEPS.map(([Icon, title, text], i) => (
                <li key={title} className={`flex items-center gap-3 rounded-xl bg-white/5 px-3.5 py-2.5 ${i === 0 ? "mr-11" : ""}`}>
                  <span className="w-9 h-9 shrink-0 rounded-lg bg-gold/15 text-gold grid place-items-center"><Icon size={17} aria-hidden /></span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm leading-tight">{i + 1}. {title.replace('{company}', win.company.name)}</p>
                    <p className="text-xs text-muted leading-snug mt-0.5">{text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="grid grid-cols-2 gap-2">
              {win.company.website ? (
                <a href={webUrl(win.company.website)} target="_blank" rel="noopener noreferrer" className="col-span-2 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-baloo font-bold py-2.5 btn-glow transition">Visita {win.company.name} <ExternalLink size={16} aria-hidden /></a>
              ) : null}
              <Link href="/app" className="rounded-full glass py-2 text-center text-sm font-bold hover:border-gold/50 transition">I miei premi</Link>
              <Link href="/aziende" className="rounded-full glass py-2 text-center text-sm font-bold hover:border-gold/50 transition">Scopri altre aziende</Link>
            </div>

            <div className="rounded-2xl border border-gold/20 bg-white/[0.03] p-3.5 empty:hidden"><ShareReferral refreshKey={shareKey} bare compact /></div>
            <p className="text-[11px] leading-snug text-muted text-center">{win.company.name} potrà contattarti per consegnarti il premio, se hai dato il consenso in fase di iscrizione.</p>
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
