'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { api } from '../../../../lib/api';

interface WheelPrize {
  id: string;
  name: string;
  tier: number;
  is_active: boolean;
  quantity: number | null;
  available_from: string | null;
  available_until: string | null;
  won: number;
}
interface WheelCompany {
  id: string;
  name: string;
  wheel_active: boolean;
  win_message: string;
  lose_message: string;
}
interface WheelData {
  missing_migration: boolean;
  company: WheelCompany & { lose_chance?: number };
  settings?: { min_prizes: number; max_prizes: number; enforce_limits: boolean };
  prizes: WheelPrize[];
}

export const TIER_LABELS: Record<number, string> = {
  1: 'Fascia 1 · piccolo sconto',
  2: 'Fascia 2 · sconto medio',
  3: 'Fascia 3 · prodotto o servizio gratis',
  4: 'Fascia 4 · premium',
};

const inputClass =
  'bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-sm placeholder-muted focus:outline-none focus:border-gold/50';

export default function WheelConfig({ companyId, onError, onSaved }: { companyId: string; onError: (e: string | null) => void; onSaved?: () => void }) {
  const [data, setData] = useState<WheelData | null>(null);
  const [co, setCo] = useState<WheelCompany | null>(null);
  const [prizes, setPrizes] = useState<WheelPrize[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<WheelData>(`/admin/companies/${companyId}/wheel`);
      setData(d);
      setCo(d.company);
      setPrizes(d.prizes);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel caricamento della ruota');
    }
  }, [companyId, onError]);

  useEffect(() => { load(); }, [load]);

  if (!data || !co) return <div className="h-24 rounded-xl bg-white/5 animate-pulse mt-4" />;

  const setPrize = (id: string, patch: Partial<WheelPrize>) =>
    setPrizes((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const active = prizes.filter((p) => p.is_active).length;
  const min = data.settings?.min_prizes ?? 5;
  const max = data.settings?.max_prizes ?? 10;

  const save = async () => {
    setSaving(true);
    setSaved(false);
    onError(null);
    try {
      await api(`/admin/companies/${companyId}/wheel`, {
        method: 'PATCH',
        body: JSON.stringify({ wheel_active: co.wheel_active, win_message: co.win_message, lose_message: co.lose_message }),
      });
      for (const p of prizes) {
        const orig = data.prizes.find((x) => x.id === p.id);
        if (!orig || JSON.stringify(orig) === JSON.stringify(p)) continue;
        await api(`/admin/prizes/${p.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            tier: p.tier,
            is_active: p.is_active,
            quantity: p.quantity,
            available_from: p.available_from,
            available_until: p.available_until,
          }),
        });
      }
      await load();
      setSaved(true);
      onSaved?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Salvataggio non riuscito');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-white/10">
      {data.missing_migration && (
        <p className="mb-3 rounded-xl border border-gold/30 bg-gold/10 p-3 text-sm">
          Per usare fasce, quantità e date esegui prima le migrazioni <code>007_wheel_config.sql</code> e <code>008_wheel_tiers.sql</code> su Supabase.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 mb-4">
        <label className="flex items-start gap-2 text-sm font-semibold cursor-pointer">
          <input type="checkbox" className="mt-1" checked={co.wheel_active} onChange={(e) => setCo({ ...co, wheel_active: e.target.checked })} />
          <span>
            Partecipa all&apos;estrazione
            <span className="block text-xs font-normal text-muted">
              {co.wheel_active ? 'I suoi premi possono uscire nella ruota della categoria.' : 'Resta nel catalogo ma i suoi premi non escono.'}
            </span>
          </span>
        </label>
        <p className={`text-xs ${active < min || active > max ? 'text-orange' : 'text-muted'}`}>
          Premi attivi: <b>{active}</b> (consigliato da {min} a {max}).
          {active < min && ' Sotto il minimo se i limiti sono attivi non entra nell\'estrazione.'}
        </p>
        <label className="block text-xs text-muted">Messaggio di vincita
          <input value={co.win_message} maxLength={300} onChange={(e) => setCo({ ...co, win_message: e.target.value })} placeholder="es. Mostra il codice in cassa" className={`${inputClass} w-full mt-1`} />
        </label>
        <label className="block text-xs text-muted">Messaggio se l&apos;utente non vince partendo da questa azienda
          <input value={co.lose_message} maxLength={300} onChange={(e) => setCo({ ...co, lose_message: e.target.value })} placeholder="es. Ritenta domani!" className={`${inputClass} w-full mt-1`} />
        </label>
      </div>

      {prizes.length === 0 ? (
        <p className="text-sm text-muted">Nessun premio: aggiungine uno dalla scheda azienda.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-1 pr-2 font-medium">Premio</th>
                <th className="py-1 pr-2 font-medium">Fascia di valore</th>
                <th className="py-1 pr-2 font-medium">Quantità</th>
                <th className="py-1 pr-2 font-medium">Dal</th>
                <th className="py-1 pr-2 font-medium">Al</th>
                <th className="py-1 font-medium">Attivo</th>
              </tr>
            </thead>
            <tbody>
              {prizes.map((p) => {
                const left = p.quantity != null ? Math.max(p.quantity - p.won, 0) : null;
                const needsStock = p.tier >= 3 && p.quantity == null && p.is_active;
                return (
                  <tr key={p.id} className="border-t border-white/5 align-top">
                    <td className="py-2 pr-2 font-semibold">{p.name}</td>
                    <td className="py-2 pr-2">
                      <select value={p.tier} onChange={(e) => setPrize(p.id, { tier: Number(e.target.value) })} className={inputClass}>
                        {[1, 2, 3, 4].map((t) => <option key={t} value={t} className="text-black">{TIER_LABELS[t]}</option>)}
                      </select>
                    </td>
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-2">
                        <input type="number" min={0} placeholder="∞" value={p.quantity ?? ''} onChange={(e) => setPrize(p.id, { quantity: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} className={`${inputClass} w-20`} />
                        <span className="text-xs text-muted whitespace-nowrap">vinti {p.won}{left !== null && ` · restano ${left}`}</span>
                      </div>
                      {needsStock && <p className="text-xs text-orange mt-1">Per le fasce 3 e 4 imposta una quantità.</p>}
                    </td>
                    <td className="py-2 pr-2"><input type="date" value={p.available_from ?? ''} onChange={(e) => setPrize(p.id, { available_from: e.target.value || null })} className={inputClass} /></td>
                    <td className="py-2 pr-2"><input type="date" value={p.available_until ?? ''} min={p.available_from ?? undefined} onChange={(e) => setPrize(p.id, { available_until: e.target.value || null })} className={inputClass} /></td>
                    <td className="py-2"><input type="checkbox" checked={p.is_active} onChange={(e) => setPrize(p.id, { is_active: e.target.checked })} aria-label={`Attiva ${p.name}`} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted mt-2">
        La probabilità di vincere non si decide per azienda: la fissa la piattaforma per fascia (tab «Ruota»). La scorta del premio viene distribuita nel tempo; senza data di fine si spalma su 30 giorni.
      </p>

      <div className="flex items-center gap-3 mt-4">
        <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-gold text-black font-bold px-5 py-2 text-sm disabled:opacity-60">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salva
        </button>
        {saved && <span className="text-sm text-green-400">Salvato</span>}
      </div>
    </div>
  );
}
