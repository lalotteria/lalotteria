'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { companyColor, type Company } from '../../../lib/api';
import { CompanyLogo } from '../../_catalog/CompanyCard';
import { Gift } from '../../_catalog/Icons';

// Le ruote private come un mazzo di carte impilate: quella davanti è la scelta, le altre fanno capolino da dietro.
// Si scorre in modo ciclico (swipe, frecce, clic su una carta dietro) e parte da solo finché non ci si passa sopra.
const STEP = 104; // distanza orizzontale tra una carta e la successiva
const W = 272;

export default function PrivateWheelsDeck({ companies, canSpin }: { companies: Company[]; canSpin: boolean }) {
  const reduce = useReducedMotion();
  const n = companies.length;
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const dragged = useRef(false);

  const go = useCallback((d: number) => setIdx((i) => (i + d + n) % n), [n]);

  useEffect(() => {
    if (reduce || paused || n < 2) return;
    const t = setInterval(() => go(1), 4500);
    return () => clearInterval(t);
  }, [reduce, paused, n, go]);

  if (n === 0) return null;

  // posizione relativa alla carta davanti, nel giro più breve
  const rel = (i: number) => {
    let o = (i - idx + n) % n;
    if (o > n / 2) o -= n;
    return o;
  };

  const body = (c: Company, i: number) => (
    <div className="relative h-full overflow-hidden rounded-[1.75rem] p-5 flex flex-col text-left text-white bg-[#14328a] border border-white/20 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.65)]">
      {/* il logo dell'azienda, sfumato nel blu della card */}
      {c.logo_url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={c.logo_url} alt="" aria-hidden className="absolute -right-10 -top-10 h-56 w-56 object-cover blur-2xl opacity-60 pointer-events-none" />
        : <span aria-hidden className="absolute -right-10 -top-10 h-48 w-48 rounded-full blur-3xl opacity-50 pointer-events-none" style={{ backgroundColor: companyColor(c, i) }} />}
      <span aria-hidden className="absolute inset-0 bg-gradient-to-br from-transparent via-[#14328a]/60 to-[#0f2670]/90 pointer-events-none" />
      <div className="relative flex items-center gap-3">
        <span className="rounded-2xl bg-white p-0.5 shadow-md"><CompanyLogo company={c} index={i} size={52} /></span>
        <div className="min-w-0">
          <p className="font-baloo font-bold text-xl leading-tight truncate">{c.name}</p>
          <p className="text-sm text-white/75 inline-flex items-center gap-1"><Gift size={14} /> {c.prizes.length} {c.prizes.length === 1 ? 'premio certo' : 'premi certi'}</p>
        </div>
      </div>
      <span className="relative mt-auto inline-flex items-center justify-center gap-2 rounded-full bg-orange text-white px-5 py-2.5 text-sm font-bold">
        {canSpin ? 'Gira la sua ruota' : 'Apri la sua ruota'} <ArrowRight size={16} aria-hidden />
      </span>
    </div>
  );

  return (
    <div
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      role="group" aria-roledescription="carosello" aria-label="Ruote private"
    >
      <motion.div
        className="relative h-[216px] overflow-x-clip select-none touch-pan-y pt-2"
        drag={n > 1 ? 'x' : false} dragSnapToOrigin dragElastic={0.12}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={(_, info) => {
          if (info.offset.x < -50) go(1); else if (info.offset.x > 50) go(-1);
          setTimeout(() => { dragged.current = false; }, 60);
        }}
      >
        {companies.map((c, i) => {
          const o = rel(i);
          const a = Math.abs(o);
          const visible = a <= 2;
          const front = o === 0;
          return (
            <motion.div
              key={c.id}
              className="absolute top-3 left-1/2 h-[180px] origin-center"
              style={{ width: W, marginLeft: -W / 2, zIndex: 10 - a, pointerEvents: visible ? 'auto' : 'none' }}
              initial={false}
              animate={{ x: o * STEP, scale: 1 - a * 0.09, opacity: visible ? 1 - a * 0.1 : 0, filter: `brightness(${1 - a * 0.14})` }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 28 }}
              aria-hidden={!front}
            >
              {front ? (
                <Link href={`/gioca/${c.id}/personalizzata`} draggable={false} onClick={(e) => { if (dragged.current) e.preventDefault(); }} className="relative block h-full overflow-hidden rounded-[1.75rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                  {body(c, i)}
                </Link>
              ) : (
                <button type="button" tabIndex={-1} onClick={() => { if (!dragged.current) setIdx(i); }} aria-label={`Mostra ${c.name}`} className="relative block h-full w-full overflow-hidden rounded-[1.75rem] cursor-pointer">
                  {body(c, i)}
                </button>
              )}
            </motion.div>
          );
        })}
      </motion.div>

      {n > 1 && (
        <div className="flex items-center justify-center gap-4 mt-1">
          <button type="button" onClick={() => go(-1)} aria-label="Ruota precedente" className="w-9 h-9 rounded-full border border-white/20 hover:border-gold/60 flex items-center justify-center transition"><ArrowLeft size={16} aria-hidden /></button>
          <div className="flex items-center gap-1.5" aria-hidden>
            {companies.map((c, i) => <span key={c.id} className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-5 bg-gold' : 'w-1.5 bg-white/30'}`} />)}
          </div>
          <button type="button" onClick={() => go(1)} aria-label="Ruota successiva" className="w-9 h-9 rounded-full border border-white/20 hover:border-gold/60 flex items-center justify-center transition"><ArrowRight size={16} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
