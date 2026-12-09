'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, OctagonAlert, RefreshCw } from 'lucide-react';
import { api } from '../../../../lib/api';

export interface Issue {
  severity: 'error' | 'warn' | 'info';
  text: string;
  section: string;
  company_id: string | null;
}
interface Stats {
  users: number | null;
  companies: number;
  partners: number;
  active_prizes: number;
  premi_total: number | null;
  plays_today: number;
  wins_today: number;
  win_rate_today: number | null;
  plays_7d: number;
  win_rate_7d: number | null;
  pending_requests: number | null;
}

const pct = (v: number | null) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);
const SEV = {
  error: { icon: OctagonAlert, cls: 'text-red-400 bg-red-500/10 border-red-500/30', label: 'Errore' },
  warn: { icon: AlertTriangle, cls: 'text-gold bg-gold/10 border-gold/30', label: 'Attenzione' },
  info: { icon: Info, cls: 'text-muted bg-white/5 border-white/10', label: 'Suggerimento' },
} as const;

export default function Overview({ onOpen, onError }: { onOpen: (issue: Issue) => void; onError: (e: string | null) => void }) {
  const [data, setData] = useState<{ stats: Stats; issues: Issue[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | Issue['severity']>('all');

  const load = async () => {
    try {
      setLoading(true);
      onError(null);
      setData(await api<{ stats: Stats; issues: Issue[] }>('/admin/overview'));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  if (loading && !data) return <div className="py-16 flex justify-center text-gold"><Loader2 className="animate-spin" size={32} aria-label="Caricamento" /></div>;
  if (!data) return null;
  const { stats, issues } = data;
  const counts = { error: 0, warn: 0, info: 0 };
  issues.forEach((i) => counts[i.severity]++);
  const shown = filter === 'all' ? issues : issues.filter((i) => i.severity === filter);

  const cards: { label: string; value: string | number; sub?: string }[] = [
    { label: 'Giocate oggi', value: stats.plays_today, sub: `${stats.wins_today} vincite · ${pct(stats.win_rate_today)}` },
    { label: 'Ultimi 7 giorni', value: stats.plays_7d, sub: `tasso di vincita ${pct(stats.win_rate_7d)}` },
    { label: 'Utenti', value: stats.users ?? '—' },
    { label: 'Aziende', value: stats.companies, sub: `${stats.partners} sponsor attivi` },
    { label: 'Premi attivi', value: stats.active_prizes, sub: `${stats.premi_total ?? 0} assegnati finora` },
    { label: 'Richieste partner', value: stats.pending_requests ?? 0, sub: 'in attesa' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="glass rounded-2xl p-4">
            <p className="text-xs uppercase tracking-widest text-muted mb-1">{c.label}</p>
            <p className="font-baloo font-bold text-3xl text-gold leading-none">{c.value}</p>
            {c.sub && <p className="text-xs text-muted mt-1.5">{c.sub}</p>}
          </div>
        ))}
      </div>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="font-baloo font-bold text-2xl">Da sistemare</h2>
          <div className="flex items-center gap-2 text-xs">
            {([['all', `Tutti (${issues.length})`], ['error', `Errori (${counts.error})`], ['warn', `Attenzione (${counts.warn})`], ['info', `Suggerimenti (${counts.info})`]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 font-semibold transition ${filter === k ? 'bg-gold text-black' : 'glass text-muted hover:text-white'}`}>{l}</button>
            ))}
            <button onClick={load} aria-label="Aggiorna" className="rounded-full glass p-2 text-muted hover:text-gold transition"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /></button>
          </div>
        </div>
        {shown.length === 0 ? (
          <div className="glass rounded-2xl p-6 flex items-center gap-3 text-sm text-muted"><CheckCircle2 className="text-green-400" size={22} /> Tutto in ordine, niente da sistemare.</div>
        ) : (
          <ul className="space-y-2">
            {shown.map((i, n) => {
              const S = SEV[i.severity];
              return (
                <li key={n}>
                  <button onClick={() => onOpen(i)} className={`w-full text-left flex items-start gap-3 rounded-xl border px-4 py-3 text-sm transition hover:brightness-125 ${S.cls}`}>
                    <S.icon size={18} className="mt-0.5 shrink-0" aria-label={S.label} />
                    <span className="flex-1 text-white/90">{i.text}</span>
                    <span className="text-xs font-semibold shrink-0">Apri →</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
