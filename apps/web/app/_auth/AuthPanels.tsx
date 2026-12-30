'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Loader2, ShieldCheck, Store, User, Users } from 'lucide-react';
import { Gift, Ticket } from '../_catalog/Icons';
import Wordmark from '../_catalog/Wordmark';

export type AsideMode = 'register' | 'login' | 'demo' | 'admin' | 'otp';

const COPY: Record<AsideMode, { title: string; lead: string; points: [React.ElementType, string][] }> = {
  register: {
    title: 'Un premio al giorno, tutti i giorni.',
    lead: 'Iscriviti gratis, gira la ruota della categoria che ti interessa e vinci sconti e premi dalle attività vicino a te.',
    points: [[Gift, 'Ogni giro vince un premio'], [Users, 'Invita 3 amici: giro in più'], [Ticket, 'Biglietti per l\u2019estrazione finale']],
  },
  login: {
    title: 'Bentornato.',
    lead: 'Il tuo giro di oggi ti aspetta. Entra e scopri che premio ti ha preparato la ruota.',
    points: [[Gift, 'I tuoi premi sempre con te'], [Ticket, 'I tuoi biglietti per l\u2019estrazione'], [Users, 'Spin gratuite dai tuoi inviti']],
  },
  demo: {
    title: 'Prova La Lotteria da dentro.',
    lead: 'Scegli un profilo ed entra con un clic: dati di esempio, nessuna registrazione.',
    points: [[User, 'Vivi il gioco da utente'], [Store, 'Guarda il portale di un\u2019azienda partner'], [ShieldCheck, 'L\u2019area admin è riservata']],
  },
  admin: {
    title: 'Area riservata.',
    lead: 'L\u2019accesso amministratore richiede le tue credenziali.',
    points: [[ShieldCheck, 'Ruote, aziende e percentuali'], [Store, 'CRM sponsor e vetrina'], [Ticket, 'Estrazione finale']],
  },
  otp: {
    title: 'Ci siamo quasi.',
    lead: 'Conferma la tua email per attivare l\u2019account.',
    points: [[ShieldCheck, 'Un controllo in più per la tua sicurezza']],
  },
};

// Pannello decorativo (solo da tablet in su): marchio, ruota stilizzata e vantaggi
export function AuthAside({ mode }: { mode: AsideMode }) {
  const reduce = useReducedMotion();
  const c = COPY[mode];
  return (
    <aside className="relative hidden md:flex flex-col justify-between overflow-hidden p-10 text-white bg-brand-panel">
      <motion.svg aria-hidden viewBox="-100 -100 200 200" className="absolute -right-44 -top-44 w-[460px] opacity-[0.12]" animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 90, repeat: Infinity, ease: 'linear' }}>
        {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0 L-52 -86 A100 100 0 0 1 52 -86 Z" transform={`rotate(${i * 30})`} fill={['#fb621f', '#ffc01c', '#ffffff'][i % 3]} />)}
        <circle r="24" fill="#050f3d" /><circle r="14" fill="#ffc01c" />
      </motion.svg>
      <div className="relative">
        <Wordmark size="lg" />
      </div>
      <div className="relative">
        <h2 className="font-baloo font-bold text-4xl leading-[1.05] mb-4">{c.title}</h2>
        <p className="text-white/70 leading-relaxed mb-8 max-w-xs">{c.lead}</p>
        <ul className="space-y-3">
          {c.points.map(([Icon, text]) => (
            <li key={text} className="flex items-center gap-3 text-sm font-semibold"><span className="w-9 h-9 rounded-xl bg-white/10 grid place-items-center text-gold"><Icon size={18} aria-hidden /></span>{text}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

// Scelta del profilo demo: solo titolo e nome, niente descrizioni
export function ProfileChooser({ busy, onPick, onAdmin }: { busy: string | null; onPick: (profile: 'utente' | 'partner' | 'base') => void; onAdmin: () => void }) {
  const rows: { id: 'utente' | 'partner' | 'base' | 'admin'; title: string; name?: string; Icon: React.ElementType; tone: string }[] = [
    { id: 'utente', title: 'Utente', name: 'Alessandro Cairo', Icon: User, tone: 'from-orange/35 to-gold/10' },
    { id: 'partner', title: 'Azienda partner', name: 'Cinquantasei 56', Icon: Store, tone: 'from-emerald-400/30 to-gold/10' },
    { id: 'base', title: 'Azienda non partner', name: 'Moda Urbana', Icon: Store, tone: 'from-sky-400/30 to-gold/10' },
    { id: 'admin', title: 'Amministratore', Icon: ShieldCheck, tone: 'from-fuchsia-400/30 to-gold/10' },
  ];
  return (
    <div className="space-y-3">
      {rows.map(({ id, title, name, Icon, tone }) => (
        <button key={id} type="button" disabled={busy !== null} onClick={() => (id === 'admin' ? onAdmin() : onPick(id))} className="group w-full flex items-center gap-4 text-left rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 hover:border-gold/60 hover:bg-white/[0.07] transition disabled:opacity-60">
          <span className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tone} ring-1 ring-gold/25 grid place-items-center shrink-0`}>
            {busy === id ? <Loader2 size={22} className="animate-spin text-gold" /> : <Icon size={22} className="text-gold" aria-hidden />}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-baloo font-bold text-xl leading-tight">{name ?? title}</span>
            {name && <span className="block text-sm text-muted">{title}</span>}
          </span>
          <ArrowRight size={18} className="text-muted group-hover:text-gold group-hover:translate-x-0.5 transition" aria-hidden />
        </button>
      ))}
    </div>
  );
}

const box = 'mt-0.5 h-4 w-4 shrink-0 accent-orange';

// Consensi richiesti in fase di iscrizione
export function ConsentFields() {
  return (
    <fieldset className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-muted leading-relaxed">
      <legend className="sr-only">Consensi</legend>
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" name="terms" required className={box} />
        <span>Ho letto e accetto i <Link href="/termini" target="_blank" className="text-gold hover:underline">Termini e condizioni</Link> e l&apos;<Link href="/privacy" target="_blank" className="text-gold hover:underline">Informativa privacy</Link>. <b className="text-white/80">(obbligatorio)</b></span>
      </label>
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" name="adult" required className={box} />
        <span>Dichiaro di avere almeno 18 anni. <b className="text-white/80">(obbligatorio)</b></span>
      </label>
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" name="partner_contact" className={box} />
        <span>Se vinco un premio, acconsento che l&apos;azienda che lo offre possa contattarmi (email o telefono) per consegnarlo o propormi altre promozioni. Posso revocare il consenso quando voglio.</span>
      </label>
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" name="marketing" className={box} />
        <span>Voglio ricevere novità e offerte da La Lotteria e dalle aziende partner.</span>
      </label>
    </fieldset>
  );
}
