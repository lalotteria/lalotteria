'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Send, Share2 } from 'lucide-react';
import { Gift } from './Icons';
import { api, copyText } from '../../lib/api';
import { track } from '../../lib/catalog';

type Referral = { available: boolean; code?: string; invited?: number; goal?: number; progress?: number; bonus_spins?: number };

// copia in memoria: il riquadro compare subito, senza aspettare la rete ogni volta che si apre un pop-up
let cached: Referral | null = null;
export function prefetchReferral() {
  return api<Referral>('/referral/me').then((r) => { cached = r; return r; }).catch(() => null);
}

// "Vuoi una spin gratuita? Invita 3 amici": link univoco, condivisione e avanzamento
export default function ShareReferral({ refreshKey = 0, bare = false, compact = false }: { refreshKey?: number; bare?: boolean; compact?: boolean }) {
  const [info, setInfo] = useState<Referral | null>(cached);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    api<Referral>('/referral/me').then((r) => { cached = r; setInfo(r); }).catch(() => { if (!cached) setInfo({ available: false }); });
  }, [refreshKey]);
  useEffect(() => { setCanShare(typeof navigator !== 'undefined' && !!navigator.share); }, []);

  if (!info?.available || !info.code) return null;

  const goal = info.goal ?? 3;
  const link = `${window.location.origin}/r/${info.code}`;
  const text = 'Gira la ruota con me su La Lotteria: ogni giorno un premio dalle aziende partner!';
  const enc = encodeURIComponent;
  const channels = [
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${enc(`${text} ${link}`)}` },
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${enc(link)}&text=${enc(text)}` },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(link)}` },
  ];
  const chip = compact
    ? 'inline-flex items-center gap-1.5 rounded-full border border-white/20 hover:border-gold/60 px-3 py-1.5 text-xs font-semibold transition'
    : 'inline-flex items-center gap-2 rounded-full border border-white/20 hover:border-gold/60 px-4 py-2 text-sm font-semibold transition';

  if (compact) {
    return (
      <div className="text-left">
        <div className="flex items-center justify-between gap-3 mb-1">
          <p className="font-baloo font-bold text-lg leading-tight inline-flex items-center gap-2"><Gift className="text-gold" size={20} aria-hidden /> Vuoi una spin gratuita?</p>
          <div className="flex gap-1.5" role="img" aria-label={`${info.progress ?? 0} amici su ${goal}`}>
            {Array.from({ length: goal }, (_, i) => (
              <span key={i} className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i < (info.progress ?? 0) ? 'bg-gold text-navy-dark' : 'bg-white/10 text-muted'}`}>{i + 1}</span>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted mb-3">Invita <b className="text-white">{goal} amici</b>: quando si iscrivono ottieni un giro in più. {(info.bonus_spins ?? 0) > 0 && <span className="text-gold font-semibold">Hai {info.bonus_spins} {info.bonus_spins === 1 ? 'spin gratuita' : 'spin gratuite'} da usare!</span>}</p>
        <div className="flex flex-wrap gap-1.5">
          {channels.map((c) => (
            <a key={c.id} href={c.href} target="_blank" rel="noopener noreferrer" onClick={() => track('share', undefined, { channel: c.id })} className={chip}><Send size={12} aria-hidden /> {c.label}</a>
          ))}
          <button onClick={async () => { if (await copyText(link)) { setCopied(true); track('share', undefined, { channel: 'copy' }); setTimeout(() => setCopied(false), 1800); } }} className={chip}>
            {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />} {copied ? 'Copiato!' : 'Copia link'}
          </button>
          {canShare && (
            <button onClick={() => { navigator.share({ title: 'La Lotteria', text, url: link }).catch(() => {}); track('share', undefined, { channel: 'native' }); }} className={chip}><Share2 size={12} aria-hidden /> Altro</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={bare ? 'text-center' : 'glass rounded-3xl p-6 text-center border border-gold/20'}>
      <Gift className="mx-auto text-gold mb-2" size={28} aria-hidden />
      <p className="font-baloo font-bold text-xl mb-1">Vuoi una spin gratuita?</p>
      <p className="text-sm text-muted mb-4">Condividi La Lotteria con <b className="text-white">{goal} amici</b>: quando si iscrivono ottieni un giro in più.</p>

      <div className="flex justify-center gap-2 mb-1" role="img" aria-label={`${info.progress ?? 0} amici su ${goal}`}>
        {Array.from({ length: goal }, (_, i) => (
          <span key={i} className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${i < (info.progress ?? 0) ? 'bg-gold text-navy-dark' : 'bg-white/10 text-muted'}`}>{i + 1}</span>
        ))}
      </div>
      <p className="text-xs text-muted mb-4">
        {(info.bonus_spins ?? 0) > 0 ? <span className="text-gold font-semibold">Hai {info.bonus_spins} {info.bonus_spins === 1 ? 'spin gratuita' : 'spin gratuite'} da usare!</span> : `Amici iscritti: ${info.invited ?? 0}`}
      </p>

      <div className="flex flex-wrap justify-center gap-2">
        {channels.map((c) => (
          <a key={c.id} href={c.href} target="_blank" rel="noopener noreferrer" onClick={() => track('share', undefined, { channel: c.id })} className={chip}><Send size={14} aria-hidden /> {c.label}</a>
        ))}
        <button
          onClick={async () => { if (await copyText(link)) { setCopied(true); track('share', undefined, { channel: 'copy' }); setTimeout(() => setCopied(false), 1800); } }}
          className={chip}
        >
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? 'Copiato!' : 'Copia link'}
        </button>
        {canShare && (
          <button onClick={() => { navigator.share({ title: 'La Lotteria', text, url: link }).catch(() => {}); track('share', undefined, { channel: 'native' }); }} className={chip}><Share2 size={14} aria-hidden /> Altro</button>
        )}
      </div>
    </div>
  );
}
