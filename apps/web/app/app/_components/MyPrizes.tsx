'use client';

import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Gift } from '../../_catalog/Icons';
import { copyText, formatDate, type UserPremio } from '../../../lib/api';
import { CopyButton } from './Modal';
import QrCode from './QrCode';

type Status = 'disponibile' | 'usato' | 'scaduto';
const statusOf = (p: UserPremio): Status =>
  p.used ? 'usato' : new Date(p.expires_at) < new Date() ? 'scaduto' : 'disponibile';

const BADGE: Record<Status, string> = {
  disponibile: 'bg-green-500/15 text-green-300 ring-green-400/30',
  usato: 'bg-white/10 text-muted ring-white/15',
  scaduto: 'bg-orange/15 text-orange ring-orange/30',
};

export default function MyPrizes({
  premi,
  loading,
  onToggleUsed,
}: {
  premi: UserPremio[] | null;
  loading: boolean;
  onToggleUsed: (id: string, used: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  const toggle = async (p: UserPremio) => {
    setBusy(p.id);
    try {
      await onToggleUsed(p.id, !p.used);
    } finally {
      setBusy(null);
    }
  };

  const openCode = (p: UserPremio) => {
    // La copia parte prima di aprire la nuova tab, finché la pagina ha ancora il focus
    void copyText(p.coupon_code || p.code);
    if (p.company.website) window.open(p.company.website, '_blank', 'noopener,noreferrer');
  };

  if (loading && !premi) {
    return <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-40 rounded-2xl bg-white/5 animate-pulse" />)}</div>;
  }
  if (!premi?.length) {
    return (
      <div className="text-center py-10">
        <Gift size={40} className="mx-auto text-gold mb-4" />
        <p className="font-bold mb-1">Nessun premio ancora</p>
        <p className="text-sm text-muted">Gira la ruota: si vince sempre!</p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {premi.map((p) => {
        const status = statusOf(p);
        return (
          <li key={p.id} className={`rounded-2xl bg-white/5 border border-white/10 p-5 ${status !== 'disponibile' ? 'opacity-70' : ''}`}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <p className="font-baloo font-bold text-lg leading-tight text-gold">{p.prize.name}</p>
                <p className="text-sm font-semibold">{p.company.name}</p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ring-1 capitalize ${BADGE[status]}`}>{status}</span>
            </div>

            <CopyButton text={p.code} className="w-full justify-between mb-3" />
            {p.coupon_code && (
              <div className="mb-3">
                <p className="text-xs text-muted mb-1.5">Codice sconto da usare nel negozio</p>
                <CopyButton text={p.coupon_code} className="w-full justify-between" />
              </div>
            )}
            {status === 'disponibile' && (
              <details className="mb-3 group">
                <summary className="cursor-pointer text-xs font-semibold text-gold hover:underline">Mostra il QR da far scansionare</summary>
                <div className="mt-3 flex justify-center"><QrCode code={p.code} size={140} /></div>
              </details>
            )}

            <dl className="grid grid-cols-2 gap-2 text-xs text-muted mb-4">
              <div><dt className="inline">Vinto il </dt><dd className="inline text-white">{formatDate(p.won_at)}</dd></div>
              <div className="text-right"><dt className="inline">Scade il </dt><dd className="inline text-white">{formatDate(p.expires_at)}</dd></div>
            </dl>

            <div className="flex gap-2">
              {status === 'disponibile' && (
                <button onClick={() => openCode(p)} className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-orange px-4 py-2.5 text-sm font-bold btn-glow transition">
                  Usa codice {p.company.website && <ExternalLink size={14} />}
                </button>
              )}
              {status !== 'scaduto' && (
                <button
                  onClick={() => toggle(p)}
                  disabled={busy === p.id}
                  className="flex-1 rounded-full border border-white/20 px-4 py-2.5 text-sm font-bold hover:border-gold/50 transition disabled:opacity-50"
                >
                  {p.used ? 'Segna disponibile' : 'Segna come usato'}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
