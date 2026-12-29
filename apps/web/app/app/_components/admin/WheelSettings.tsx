'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { api } from '../../../../lib/api';
import { TIER_LABELS } from './WheelConfig';

interface Settings {
  tier_caps: Record<string, number>;
  min_companies: number;
  max_companies: number;
  min_prizes: number;
  max_prizes: number;
  enforce_limits: boolean;
}

const inputClass =
  'bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-gold/50';

export default function WheelSettings({ onError }: { onError: (e: string | null) => void }) {
  const [s, setS] = useState<Settings | null>(null);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ settings: Settings; missing_migration: boolean }>('/admin/wheel-settings');
      setS(d.settings);
      setMissing(d.missing_migration);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel caricamento');
    }
  }, [onError]);

  useEffect(() => { load(); }, [load]);

  if (!s) return <div className="h-40 rounded-2xl bg-white/5 animate-pulse" />;

  const pct = (t: number) => Math.round((s.tier_caps[String(t)] ?? 0) * 1000) / 10;
  // fasce 2-4 si impostano a mano; la fascia 1 è sempre il resto, così il totale fa 100% e ogni giro vince
  const others = [2, 3, 4].reduce((a, t) => a + pct(t), 0);
  const tier1 = Math.round((100 - others) * 10) / 10;
  const total = Math.round((tier1 + others) * 10) / 10;
  const setCap = (t: number, v: number) => {
    const caps = { ...s.tier_caps, [String(t)]: Math.max(0, Math.min(100, v)) / 100 };
    const rest = [2, 3, 4].reduce((a, k) => a + (caps[String(k)] ?? 0), 0);
    caps['1'] = Math.round((1 - rest) * 10000) / 10000;
    setS({ ...s, tier_caps: caps });
  };

  const save = async () => {
    setSaving(true);
    setSaved(false);
    onError(null);
    try {
      await api('/admin/wheel-settings', { method: 'PATCH', body: JSON.stringify(s) });
      await load();
      setSaved(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Salvataggio non riuscito');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p className="text-sm text-muted mb-4">
        Regole uguali per tutte le ruote. <b>Ogni giro vince sempre un premio</b>: a ogni giro si estrae prima la fascia, poi l&apos;azienda della ruota e infine il premio.
        Le percentuali dicono quante vincite devono andare a ogni fascia. Se la scorta di una fascia alta non basta per i giri attesi, la sua probabilità si abbassa da sola e la differenza va alla fascia 1.
      </p>
      {missing && (
        <p className="mb-4 rounded-xl border border-gold/30 bg-gold/10 p-3 text-sm">
          Esegui prima la migrazione <code>008_wheel_tiers.sql</code> su Supabase: finché manca vengono usati i valori di default e le modifiche non si salvano.
        </p>
      )}

      <div className="glass rounded-2xl p-5 mb-6">
        <h3 className="font-baloo font-bold text-lg mb-3">Percentuale di vincite per fascia</h3>
        <div className="space-y-3">
          {[1, 2, 3, 4].map((t) => (
            <label key={t} className="flex items-center gap-3 text-sm">
              <span className="w-72 max-w-[55%]">{TIER_LABELS[t]}{t === 1 && <span className="block text-xs text-muted">Calcolata da sola: è il resto delle altre fasce</span>}</span>
              {t === 1 ? (
                <span className={`${inputClass} w-24 inline-block text-center font-bold ${tier1 < 0 ? 'text-orange' : 'text-gold'}`}>{tier1}</span>
              ) : (
                <input type="number" min={0} max={100} step={0.5} value={pct(t)} onChange={(e) => setCap(t, Number(e.target.value))} className={`${inputClass} w-24`} />
              )}
              <span className="text-muted">%</span>
              <span className="hidden sm:block flex-1 h-2 rounded-full bg-white/10 overflow-hidden"><span className="block h-full bg-gradient-to-r from-orange to-gold" style={{ width: `${Math.max(0, Math.min(100, t === 1 ? tier1 : pct(t)))}%` }} /></span>
            </label>
          ))}
          <p className={`text-sm font-semibold pt-1 ${tier1 < 0 ? 'text-orange' : 'text-gold'}`}>
            Totale {total}% {tier1 < 0 ? '(le fasce 2, 3 e 4 insieme non possono superare il 100%)' : '· ogni giro vince un premio'}
          </p>
        </div>
      </div>

      <div className="glass rounded-2xl p-5 mb-6">
        <h3 className="font-baloo font-bold text-lg mb-3">Limiti</h3>
        <div className="grid gap-3 sm:grid-cols-2 mb-4">
          {([
            ['min_companies', 'Aziende per categoria (minimo)'],
            ['max_companies', 'Aziende per categoria (massimo)'],
            ['min_prizes', 'Premi per azienda (minimo)'],
            ['max_prizes', 'Premi per azienda (massimo)'],
          ] as const).map(([k, label]) => (
            <label key={k} className="text-xs text-muted flex flex-col gap-1">{label}
              <input type="number" min={1} value={s[k]} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })} className={`${inputClass} w-28`} />
            </label>
          ))}
        </div>
        <label className="flex items-start gap-2 text-sm cursor-pointer">
          <input type="checkbox" className="mt-1" checked={s.enforce_limits} onChange={(e) => setS({ ...s, enforce_limits: e.target.checked })} />
          <span>
            Applica i limiti
            <span className="block text-xs text-muted">
              Attivi: non si possono superare il massimo di premi per azienda e di aziende per categoria, e un&apos;azienda con meno premi del minimo non entra nell&apos;estrazione. Tienili spenti finché non hai caricato abbastanza aziende e premi.
            </span>
          </span>
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={save} disabled={saving || tier1 < 0} className="inline-flex items-center gap-2 rounded-full bg-gold text-black font-bold px-5 py-2 text-sm disabled:opacity-60">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salva impostazioni
        </button>
        {saved && <span className="text-sm text-green-400">Salvato</span>}
      </div>
    </div>
  );
}
