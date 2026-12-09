'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Plus, Trash2, Dices, ExternalLink, X } from 'lucide-react';
import { api } from '../../../../lib/api';

interface DrawPrize { id: string; name: string; company: string; quantity: number | null; won: number }
interface Draw {
  id: string; name: string; prize_name: string; description: string | null; draw_at: string | null; status: 'open' | 'done';
  tickets: number; participants: number; winner_label: string | null; winner_ticket_code: string | null; drawn_at: string | null; prizes: DrawPrize[];
}
interface Winner { label: string; ticket_code: string; nome: string | null; cognome: string | null; email: string | null; phone: string | null }

const inputClass = 'w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm placeholder-muted focus:outline-none focus:border-gold/50';
const toLocalInput = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

export default function DrawsManager({ onError }: { onError: (e: string | null) => void }) {
  const [draws, setDraws] = useState<Draw[] | null>(null);
  const [form, setForm] = useState({ name: '', prize_name: '', draw_at: '' });
  const [busy, setBusy] = useState(false);
  const [winner, setWinner] = useState<{ id: string; w: Winner; tickets: number } | null>(null);
  const [tk, setTk] = useState<Record<string, { q: number; t: number }>>({});

  const load = async () => {
    try {
      const r = await api<{ draws: Draw[] }>('/admin/draws');
      setDraws(r.draws);
    } catch (e) {
      onError((e as Error).message);
      setDraws([]);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const act = async (fn: () => Promise<unknown>) => {
    try {
      setBusy(true);
      onError(null);
      await fn();
      await load();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const create = () => act(async () => {
    await api('/admin/draws', { method: 'POST', body: JSON.stringify({ name: form.name, prize_name: form.prize_name, draw_at: form.draw_at ? new Date(form.draw_at).toISOString() : null }) });
    setForm({ name: '', prize_name: '', draw_at: '' });
  });

  const run = (d: Draw) => {
    if (!confirm(`Estrarre ora il vincitore di "${d.name}"? Hai ${d.tickets} biglietti. L'operazione non si può annullare.`)) return;
    act(async () => {
      const r = await api<{ winner: Winner; tickets: number }>(`/admin/draws/${d.id}/run`, { method: 'POST' });
      setWinner({ id: d.id, w: r.winner, tickets: r.tickets });
    });
  };

  if (!draws) return <div className="py-16 flex justify-center text-gold"><Loader2 className="animate-spin" size={32} aria-label="Caricamento" /></div>;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-baloo font-bold text-2xl mb-1">Estrazione finale</h2>
        <p className="text-sm text-muted">Per i premi rari (es. MacBook): crei l&apos;estrazione, crei i <b>biglietti</b> (un premio speciale della ruota, con quantità e rarità a tua scelta) e, nel giorno scelto, premi &quot;Estrai&quot;. Chi trova più biglietti ha più possibilità.</p>
      </div>

      <div className="glass rounded-2xl p-4 grid sm:grid-cols-4 gap-3 items-end">
        <label className="text-xs text-muted sm:col-span-1">Nome estrazione<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Estrazione di Natale" className={`${inputClass} mt-1`} /></label>
        <label className="text-xs text-muted">Premio in palio<input value={form.prize_name} onChange={(e) => setForm({ ...form, prize_name: e.target.value })} placeholder="MacBook Pro" className={`${inputClass} mt-1`} /></label>
        <label className="text-xs text-muted">Data e ora<input type="datetime-local" value={form.draw_at} onChange={(e) => setForm({ ...form, draw_at: e.target.value })} className={`${inputClass} mt-1`} /></label>
        <button onClick={create} disabled={busy || !form.name.trim() || !form.prize_name.trim()} className="inline-flex items-center justify-center gap-2 rounded-full bg-orange px-5 py-2.5 text-sm font-bold btn-glow disabled:opacity-50"><Plus size={16} /> Crea</button>
      </div>

      {winner && (
        <div className="rounded-2xl border border-gold/40 bg-gold/10 p-5">
          <div className="flex justify-between"><p className="font-baloo font-bold text-2xl text-gold">Vincitore: {winner.w.label}</p><button onClick={() => setWinner(null)} aria-label="Chiudi"><X size={18} /></button></div>
          <p className="text-sm mt-2">{[winner.w.nome, winner.w.cognome].filter(Boolean).join(' ')} · {winner.w.email} {winner.w.phone ? `· ${winner.w.phone}` : ''}</p>
          <p className="text-xs text-muted mt-1">Biglietto {winner.w.ticket_code} · estratto tra {winner.tickets} biglietti. Contattalo tu per la consegna.</p>
        </div>
      )}

      {draws.length === 0 && <p className="text-sm text-muted">Nessuna estrazione creata.</p>}
      {draws.map((d) => (
        <div key={d.id} className="glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-baloo font-bold text-xl">{d.name} <span className="text-gold">· {d.prize_name}</span></p>
              <p className="text-xs text-muted">{d.draw_at ? `Prevista ${new Date(d.draw_at).toLocaleString('it-IT')}` : 'Data non impostata'} · {d.tickets} biglietti · {d.participants} partecipanti</p>
            </div>
            <div className="flex items-center gap-2">
              <Link href={`/estrazione/${d.id}`} target="_blank" className="inline-flex items-center gap-1.5 text-xs font-semibold glass rounded-full px-3 py-2 hover:text-gold transition">Pagina pubblica <ExternalLink size={13} /></Link>
              {d.status === 'open' ? (
                <button onClick={() => run(d)} disabled={busy || d.tickets === 0} className="inline-flex items-center gap-2 rounded-full bg-gold text-black px-4 py-2 text-sm font-bold disabled:opacity-50"><Dices size={16} /> Estrai</button>
              ) : (
                <span className="rounded-full bg-green-500/15 text-green-300 px-3 py-1.5 text-xs font-semibold">Estratto: {d.winner_label}</span>
              )}
              {d.status === 'open' && <button onClick={() => confirm('Eliminare questa estrazione?') && act(() => api(`/admin/draws/${d.id}`, { method: 'DELETE' }))} aria-label="Elimina" className="p-2 text-muted hover:text-red-400"><Trash2 size={16} /></button>}
            </div>
          </div>

          {d.status === 'open' && d.draw_at && (
            <label className="text-xs text-muted block max-w-xs">Cambia data e ora
              <input type="datetime-local" defaultValue={toLocalInput(d.draw_at)} onBlur={(e) => e.target.value && act(() => api(`/admin/draws/${d.id}`, { method: 'PATCH', body: JSON.stringify({ draw_at: new Date(e.target.value).toISOString() }) }))} className={`${inputClass} mt-1`} />
            </label>
          )}

          <div>
            <p className="text-xs uppercase tracking-widest text-muted mb-2">Biglietti in ruota</p>
            {d.prizes.length === 0 && <p className="text-sm text-muted mb-2">Nessun biglietto creato: senza biglietti nessuno può partecipare.</p>}
            <ul className="space-y-1 mb-2">
              {d.prizes.map((p) => (
                <li key={p.id} className="flex items-center justify-between text-sm">
                  <span><b>{p.name}</b> · {p.company} <span className="text-muted">({p.won}{p.quantity != null ? `/${p.quantity}` : ''} trovati)</span></span>
                  {d.status === 'open' && <button onClick={() => act(() => api(`/admin/draws/${d.id}/prizes/${p.id}`, { method: 'DELETE' }))} className="text-xs text-muted hover:text-red-400">Scollega</button>}
                </li>
              ))}
            </ul>
            {d.status === 'open' && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-muted">Quanti biglietti
                  <input type="number" min={1} value={tk[d.id]?.q ?? 100} onChange={(e) => setTk({ ...tk, [d.id]: { q: Number(e.target.value), t: tk[d.id]?.t ?? 3 } })} className={`${inputClass} mt-1 !w-28`} />
                </label>
                <label className="text-xs text-muted">Rarità
                  <select value={tk[d.id]?.t ?? 3} onChange={(e) => setTk({ ...tk, [d.id]: { q: tk[d.id]?.q ?? 100, t: Number(e.target.value) } })} className={`${inputClass} mt-1`}>
                    <option value={2} className="text-black">Fascia 2 · più facile da trovare</option>
                    <option value={3} className="text-black">Fascia 3 · raro</option>
                    <option value={4} className="text-black">Fascia 4 · molto raro</option>
                  </select>
                </label>
                <button disabled={busy} onClick={() => act(() => api(`/admin/draws/${d.id}/tickets`, { method: 'POST', body: JSON.stringify({ quantity: tk[d.id]?.q ?? 100, tier: tk[d.id]?.t ?? 3 }) }))} className="rounded-xl bg-gold text-black px-4 py-2 text-sm font-bold disabled:opacity-50">Crea biglietti</button>
                <p className="w-full text-xs text-muted">Crea il premio &quot;Biglietto: {d.prize_name}&quot; sull&apos;azienda La Lotteria. Compare nella ruota di tutte le categorie fino al giorno dell&apos;estrazione.</p>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
