'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '../../../../lib/api';

interface Tier { tier: number; cap: number; prizes: number; unlimited: number; remaining: number; wins_today: number }
interface Cat { category_id: string | null; wheel_key?: string; kind?: 'sub' | 'altro' | 'none'; name: string; companies: number; prizes: number; tiers: Record<string, number>; below_min: boolean }
interface Status { settings: { min_companies: number; max_companies: number; enforce_limits: boolean }; tiers: Tier[]; categories: Cat[] }

const TIER_NAME = ['', 'Fascia 1 · comuni', 'Fascia 2 · buoni', 'Fascia 3 · rari', 'Fascia 4 · top'];

export default function WheelStatus({ onError }: { onError: (e: string | null) => void }) {
  const [data, setData] = useState<Status | null>(null);
  useEffect(() => {
    api<Status>('/admin/wheel-status').then(setData).catch((e) => onError((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!data) return <div className="py-16 flex justify-center text-gold"><Loader2 className="animate-spin" size={32} aria-label="Caricamento" /></div>;
  const capSum = data.tiers.reduce((s, t) => s + t.cap, 0);

  return (
    <div className="space-y-8">
      <section>
        <h2 className="font-baloo font-bold text-2xl mb-1">Fasce</h2>
        <p className="text-sm text-muted mb-4">Probabilità massima di ogni fascia, premi disponibili ora e scorte. Il sistema abbassa la probabilità quando le scorte non bastano per il resto del periodo. Probabilità massima di non vincere: {Math.round((1 - capSum) * 100)}% o più.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {data.tiers.map((t) => (
            <div key={t.tier} className="glass rounded-2xl p-4">
              <p className="text-xs uppercase tracking-widest text-muted mb-1">{TIER_NAME[t.tier]}</p>
              <p className="font-baloo font-bold text-3xl text-gold leading-none">{(t.cap * 100).toFixed(t.cap < 0.1 ? 1 : 0)}%</p>
              <p className="text-xs text-muted mt-2">{t.prizes} premi disponibili</p>
              <p className="text-xs text-muted">Scorte: {t.remaining}{t.unlimited ? ` + ${t.unlimited} illimitati` : ''}</p>
              <p className="text-xs text-muted">Vinti oggi: {t.wins_today}</p>
              {t.prizes === 0 && <p className="text-xs text-gold mt-1 flex items-center gap-1"><AlertTriangle size={12} aria-hidden /> nessun premio: la fascia non esce</p>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-baloo font-bold text-2xl mb-1">Ruote per sottocategoria</h2>
        <p className="text-sm text-muted mb-4">Ogni sottocategoria ha la sua ruota; le aziende con solo la categoria stanno nella ruota «Altro». Limiti consigliati: {data.settings.min_companies}–{data.settings.max_companies} aziende {data.settings.enforce_limits ? '(obbligatori)' : '(non obbligatori)'}.</p>
        <div className="glass rounded-2xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase tracking-widest text-muted text-left">
              <tr><th className="px-4 py-3">Ruota</th><th className="px-3 py-3">Aziende</th><th className="px-3 py-3">Premi</th><th className="px-3 py-3">F1</th><th className="px-3 py-3">F2</th><th className="px-3 py-3">F3</th><th className="px-3 py-3">F4</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.categories.map((c) => (
                <tr key={c.wheel_key || c.category_id || 'none'}>
                  <td className="px-4 py-3 font-semibold">{c.name}{c.below_min && <span className="ml-2 text-xs text-gold">sotto il minimo</span>}{c.kind === 'none' && <span className="ml-2 text-xs text-muted">pool unico delle aziende non categorizzate</span>}</td>
                  <td className="px-3 py-3">{c.companies}</td>
                  <td className="px-3 py-3">{c.prizes}</td>
                  {[1, 2, 3, 4].map((t) => <td key={t} className={`px-3 py-3 ${c.tiers[t] ? '' : 'text-muted'}`}>{c.tiers[t]}</td>)}
                </tr>
              ))}
              {data.categories.length === 0 && <tr><td className="px-4 py-6 text-muted" colSpan={7}>Nessun premio disponibile.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
