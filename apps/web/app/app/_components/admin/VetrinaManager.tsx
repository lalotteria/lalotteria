'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, type Company } from '../../../../lib/api';

interface Slot {
  id: string;
  position: number;
  company_id: string;
  starts_at: string | null;
  ends_at: string | null;
  note: string | null;
  company?: { id: string; name: string } | null;
  hidden_reason?: string | null;
}

const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm placeholder-muted focus:outline-none focus:border-gold/50';

const today = () => new Date().toISOString().slice(0, 10);
const fmt = (d: string | null) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('it-IT') : '—');

function status(s: Slot) {
  const t = today();
  if (s.starts_at && s.starts_at > t) return { label: 'Programmato', cls: 'text-sky-300' };
  if (s.ends_at && s.ends_at < t) return { label: 'Scaduto', cls: 'text-muted' };
  return { label: 'Attivo', cls: 'text-green-400' };
}

export default function VetrinaManager({ onError }: { onError: (e: string | null) => void }) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [current, setCurrent] = useState<{ id: string; name: string }[]>([]);
  const [position, setPosition] = useState(1);
  const [companyId, setCompanyId] = useState('');
  const [startsAt, setStartsAt] = useState(today());
  const [endsAt, setEndsAt] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const [v, c] = await Promise.all([
        api<{ slots: Slot[]; missing?: boolean; current?: { id: string; name: string }[] }>('/admin/vetrina'),
        api<{ companies: Company[] }>('/admin/companies'),
      ]);
      setSlots(v.slots);
      setCurrent(v.current || []);
      setMissing(!!v.missing);
      setCompanies(c.companies);
      onError(null);
    } catch (err) {
      setSlots([]);
      onError(err instanceof Error ? err.message : 'Errore nel caricamento della vetrina');
    }
  }, [onError]);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!companyId) return onError('Scegli un\'azienda');
    try {
      await api('/admin/vetrina', {
        method: 'POST',
        body: JSON.stringify({ position, company_id: companyId, starts_at: startsAt || null, ends_at: endsAt || null, note: note || null }),
      });
      setNote('');
      setEndsAt('');
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Operazione non riuscita');
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/admin/vetrina/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Operazione non riuscita');
    }
  };

  if (slots === null) return <div className="h-40 rounded-2xl bg-white/5 animate-pulse" />;

  return (
    <div>
      <p className="text-sm text-muted mb-4">
        La home mostra 4 aziende in vetrina. È l&apos;unico posto in cui si decide: programma qui chi occupa ogni posizione e per quanto tempo; le posizioni libere
        vengono riempite automaticamente con altre aziende visibili. Se due slot si sovrappongono sulla stessa posizione vince il più recente.
        Un&apos;azienda compare solo se lo sponsor è attivo, partecipa alla ruota e ha almeno un premio attivo.
      </p>
      <div className="glass rounded-2xl p-4 mb-6">
        <p className="text-xs uppercase tracking-widest text-muted mb-2">Adesso in homepage</p>
        {current.length === 0 ? <p className="text-sm text-muted">Nessuna azienda visibile.</p> : (
          <p className="text-sm font-semibold">{current.map((c, i) => `${i + 1}. ${c.name}`).join('  ·  ')}</p>
        )}
      </div>
      {missing && (
        <p className="mb-4 rounded-xl border border-gold/30 bg-gold/10 p-3 text-sm">
          Per programmare la vetrina esegui prima la migrazione <code>006_growth.sql</code> su Supabase.
        </p>
      )}

      <div className="glass rounded-2xl p-4 mb-6 grid gap-3 md:grid-cols-6 items-end">
        <label className="text-xs text-muted flex flex-col gap-1">Posizione
          <select value={position} onChange={(e) => setPosition(Number(e.target.value))} className={inputClass}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n} className="text-black">{n}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted flex flex-col gap-1 md:col-span-2">Azienda
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className={inputClass}>
            <option value="" className="text-black">Scegli…</option>
            {companies.map((c) => <option key={c.id} value={c.id} className="text-black">{c.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted flex flex-col gap-1">Dal
          <input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={inputClass} />
        </label>
        <label className="text-xs text-muted flex flex-col gap-1">Al (opzionale)
          <input type="date" value={endsAt} min={startsAt || undefined} onChange={(e) => setEndsAt(e.target.value)} className={inputClass} />
        </label>
        <button onClick={add} className="inline-flex items-center justify-center gap-2 rounded-full bg-gold text-black font-bold px-4 py-2 text-sm">
          <Plus size={16} /> Aggiungi
        </button>
        <label className="text-xs text-muted flex flex-col gap-1 md:col-span-6">Nota interna (opzionale)
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="es. campagna ottobre" className={inputClass} />
        </label>
      </div>

      {slots.length === 0 ? (
        <p className="text-sm text-muted">Nessuno slot programmato: la vetrina è riempita automaticamente.</p>
      ) : (
        <div className="space-y-2">
          {slots.map((s) => {
            const st = status(s);
            return (
              <div key={s.id} className="glass rounded-xl px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-baloo font-bold text-gold">#{s.position}</span>
                <span className="font-semibold">{s.company?.name ?? 'Azienda eliminata'}</span>
                <span className="text-sm text-muted">{fmt(s.starts_at)} → {s.ends_at ? fmt(s.ends_at) : 'senza fine'}</span>
                <span className={`text-xs font-bold ${st.cls}`}>{st.label}</span>
                {s.hidden_reason && <span className="text-xs text-red-300">⚠ Non visibile: {s.hidden_reason}</span>}
                {s.note && <span className="text-xs text-muted">{s.note}</span>}
                <button onClick={() => remove(s.id)} aria-label="Rimuovi slot" className="ml-auto p-2 rounded-full text-muted hover:text-red-400 hover:bg-white/5 transition">
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
