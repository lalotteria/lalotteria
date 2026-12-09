'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, Save, X, Eye, MousePointerClick, Trophy, Mail, Phone, CalendarClock } from 'lucide-react';
import { api } from '../../../../lib/api';

type Status = 'lead' | 'trattativa' | 'attiva' | 'pausa' | 'scaduta';
interface Row {
  id: string; name: string; logo_url: string | null; color: string | null; is_partner: boolean;
  category_id: string | null; category_name: string | null; wheel_active: boolean; active_prizes: number; prizes_total: number;
  sponsor_status: Status; sponsor_package: string | null; sponsor_start: string | null; sponsor_end: string | null;
  sponsor_fee: number | null; contact_name: string | null; contact_email: string | null; contact_phone: string | null;
  next_followup: string | null; internal_notes: string | null;
  expiring: boolean; expired: boolean; followup_due: boolean; hidden_reason: string | null; in_vetrina: boolean;
  metrics_30d: { views: number; plays: number; wins: number; losses: number };
}

const STATUS: Record<Status, { label: string; cls: string }> = {
  lead: { label: 'Lead', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  trattativa: { label: 'Trattativa', cls: 'bg-gold/15 text-gold border-gold/30' },
  attiva: { label: 'Attiva', cls: 'bg-green-500/15 text-green-300 border-green-500/30' },
  pausa: { label: 'In pausa', cls: 'bg-white/10 text-muted border-white/20' },
  scaduta: { label: 'Scaduta', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
};
const inputClass = 'w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm placeholder-muted focus:outline-none focus:border-gold/50';
const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString('it-IT') : '—');

function Badge({ s }: { s: Status }) {
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS[s].cls}`}>{STATUS[s].label}</span>;
}

export default function CompanyCRM({ onError, onOpenPrizes, focusId }: { onError: (e: string | null) => void; onOpenPrizes: () => void; focusId?: string | null }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | Status>('all');
  const [cat, setCat] = useState('all');
  const [onlyTodo, setOnlyTodo] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = async () => {
    try {
      onError(null);
      const r = await api<{ companies: Row[]; missing_migration: boolean }>('/admin/crm/companies');
      setRows(r.companies);
      setMissing(r.missing_migration);
      const f = focusId ? r.companies.find((c) => c.id === focusId) : null;
      if (f) { setOpenId(f.id); setDraft({ ...f }); setQuery(''); setStatus('all'); setCat('all'); setOnlyTodo(false); }
    } catch (e) {
      onError((e as Error).message);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const cats = useMemo(() => Array.from(new Set((rows || []).map((r) => r.category_name).filter(Boolean))) as string[], [rows]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows?.length || 0 };
    (rows || []).forEach((r) => { c[r.sponsor_status] = (c[r.sponsor_status] || 0) + 1; });
    return c;
  }, [rows]);
  const revenue = useMemo(() => (rows || []).filter((r) => r.sponsor_status === 'attiva').reduce((s, r) => s + (r.sponsor_fee || 0), 0), [rows]);

  const visible = (rows || []).filter((r) => {
    if (status !== 'all' && r.sponsor_status !== status) return false;
    if (cat !== 'all' && r.category_name !== cat) return false;
    if (onlyTodo && !(r.expired || r.expiring || r.followup_due || r.active_prizes === 0 || !r.category_id)) return false;
    const q = query.trim().toLowerCase();
    return !q || [r.name, r.contact_name, r.contact_email, r.sponsor_package].some((v) => v?.toLowerCase().includes(q));
  });

  const open = (r: Row) => { setOpenId(r.id); setDraft({ ...r }); setSaved(false); };
  const close = () => { setOpenId(null); setDraft(null); };
  const set = <K extends keyof Row>(k: K, v: Row[K]) => { setDraft((d) => (d ? { ...d, [k]: v } : d)); setSaved(false); };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      onError(null);
      await api(`/admin/crm/companies/${draft.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          sponsor_status: draft.sponsor_status, sponsor_package: draft.sponsor_package, sponsor_start: draft.sponsor_start,
          sponsor_end: draft.sponsor_end, sponsor_fee: draft.sponsor_fee, contact_name: draft.contact_name,
          contact_email: draft.contact_email, contact_phone: draft.contact_phone, next_followup: draft.next_followup,
          internal_notes: draft.internal_notes,
        }),
      });
      setSaved(true);
      await load();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (r: Row, s: Status) => {
    try {
      onError(null);
      await api(`/admin/crm/companies/${r.id}`, { method: 'PATCH', body: JSON.stringify({ sponsor_status: s }) });
      setRows((all) => (all || []).map((x) => (x.id === r.id ? { ...x, sponsor_status: s } : x)));
    } catch (e) {
      onError((e as Error).message);
    }
  };

  if (!rows) return <div className="py-16 flex justify-center text-gold"><Loader2 className="animate-spin" size={32} aria-label="Caricamento" /></div>;

  return (
    <div className="space-y-5">
      {missing && <div className="rounded-xl border border-gold/30 bg-gold/10 p-4 text-sm text-gold">Per salvare i dati sponsor esegui su Supabase la migrazione <b>009_sponsor_crm.sql</b>.</div>}

      <div className="flex flex-wrap gap-2 text-xs">
        {(['all', 'lead', 'trattativa', 'attiva', 'pausa', 'scaduta'] as const).map((k) => (
          <button key={k} onClick={() => setStatus(k)} className={`rounded-full px-3 py-1.5 font-semibold transition ${status === k ? 'bg-gold text-black' : 'glass text-muted hover:text-white'}`}>
            {k === 'all' ? 'Tutte' : STATUS[k].label} ({counts[k] || 0})
          </button>
        ))}
        <span className="ml-auto self-center text-muted">Sponsor attivi: <b className="text-gold">€ {revenue.toLocaleString('it-IT')}</b></span>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca azienda, contatto, pacchetto…" className={`${inputClass} pl-9`} />
        </div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={`${inputClass} !w-auto`} aria-label="Categoria">
          <option value="all">Tutte le categorie</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-muted cursor-pointer"><input type="checkbox" checked={onlyTodo} onChange={(e) => setOnlyTodo(e.target.checked)} /> Solo da sistemare</label>
      </div>

      <div className="glass rounded-2xl overflow-hidden">
        {visible.length === 0 ? (
          <p className="p-6 text-sm text-muted">Nessuna azienda con questi filtri.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {visible.map((r) => (
              <li key={r.id} className={openId === r.id ? 'bg-white/5' : ''}>
                <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <button onClick={() => (openId === r.id ? close() : open(r))} className="flex items-center gap-3 flex-1 min-w-[220px] text-left">
                    {r.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.logo_url} alt="" className="w-10 h-10 rounded-xl object-cover bg-white/10" />
                    ) : (
                      <span className="w-10 h-10 rounded-xl grid place-items-center font-bold text-black" style={{ background: r.color || '#f5b301' }}>{r.name.slice(0, 1).toUpperCase()}</span>
                    )}
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">{r.name}{r.is_partner && <span className="ml-2 text-xs text-gold">★ partner</span>}</span>
                      {r.hidden_reason && <span className="block text-xs text-red-300 truncate">Nascosta al pubblico e fuori dalla ruota: {r.hidden_reason}</span>}
                      {r.in_vetrina && !r.hidden_reason && <span className="block text-xs text-gold truncate">⭐ In vetrina</span>}
                      <span className="block text-xs text-muted truncate">
                        {r.category_name || <span className="text-gold">senza categoria</span>} · {r.active_prizes} premi{r.sponsor_package ? ` · ${r.sponsor_package}` : ''}
                      </span>
                    </span>
                  </button>
                  <div className="hidden lg:flex items-center gap-4 text-xs text-muted" title="Ultimi 30 giorni">
                    <span className="flex items-center gap-1"><Eye size={13} aria-hidden /> {r.metrics_30d.views}</span>
                    <span className="flex items-center gap-1"><MousePointerClick size={13} aria-hidden /> {r.metrics_30d.plays}</span>
                    <span className="flex items-center gap-1"><Trophy size={13} aria-hidden /> {r.metrics_30d.wins}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {(r.expired || r.expiring) && <span className="rounded-full bg-red-500/15 text-red-300 px-2 py-0.5">{r.expired ? 'scaduta' : 'scade'} {fmtDate(r.sponsor_end)}</span>}
                    {r.followup_due && <span className="rounded-full bg-gold/15 text-gold px-2 py-0.5">follow-up</span>}
                    <select value={r.sponsor_status} onChange={(e) => quickStatus(r, e.target.value as Status)} aria-label={`Stato di ${r.name}`} className="bg-transparent border border-white/10 rounded-full px-2 py-1 text-xs">
                      {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s} className="text-black">{STATUS[s].label}</option>)}
                    </select>
                  </div>
                </div>

                {openId === r.id && draft && (
                  <div className="px-4 pb-5 pt-2 space-y-4 border-t border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap items-center gap-2"><Badge s={draft.sponsor_status} />
                        <span className="text-xs text-white/80">Categoria: <b>{draft.category_name || 'nessuna'}</b> · Premi attivi: <b>{draft.active_prizes}</b> su {draft.prizes_total}</span> <span className="text-xs text-muted">Ultimi 30 giorni: {draft.metrics_30d.views} visite scheda · {draft.metrics_30d.plays} clic su Gioca · {draft.metrics_30d.wins} vincite · {draft.metrics_30d.losses} non vinto</span></div>
                      <button onClick={close} aria-label="Chiudi" className="text-muted hover:text-white"><X size={18} /></button>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <label className="text-xs text-muted">Stato
                        <select value={draft.sponsor_status} onChange={(e) => set('sponsor_status', e.target.value as Status)} className={`${inputClass} mt-1`}>
                          {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s} className="text-black">{STATUS[s].label}</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-muted">Pacchetto / accordo
                        <input value={draft.sponsor_package || ''} onChange={(e) => set('sponsor_package', e.target.value)} placeholder="es. Vetrina + 5 premi" className={`${inputClass} mt-1`} />
                      </label>
                      <label className="text-xs text-muted">Importo (€)
                        <input type="number" min={0} step="0.01" value={draft.sponsor_fee ?? ''} onChange={(e) => set('sponsor_fee', e.target.value === '' ? null : Number(e.target.value))} className={`${inputClass} mt-1`} />
                      </label>
                      <label className="text-xs text-muted">Inizio
                        <input type="date" value={draft.sponsor_start || ''} onChange={(e) => set('sponsor_start', e.target.value || null)} className={`${inputClass} mt-1`} />
                      </label>
                      <label className="text-xs text-muted">Fine
                        <input type="date" value={draft.sponsor_end || ''} onChange={(e) => set('sponsor_end', e.target.value || null)} className={`${inputClass} mt-1`} />
                      </label>
                      <label className="text-xs text-muted flex flex-col">Prossimo follow-up
                        <span className="relative mt-1"><CalendarClock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input type="date" value={draft.next_followup || ''} onChange={(e) => set('next_followup', e.target.value || null)} className={`${inputClass} pl-9`} /></span>
                      </label>
                      <label className="text-xs text-muted">Referente
                        <input value={draft.contact_name || ''} onChange={(e) => set('contact_name', e.target.value)} className={`${inputClass} mt-1`} />
                      </label>
                      <label className="text-xs text-muted">Email
                        <span className="relative block mt-1"><Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input type="email" value={draft.contact_email || ''} onChange={(e) => set('contact_email', e.target.value)} className={`${inputClass} pl-9`} /></span>
                      </label>
                      <label className="text-xs text-muted">Telefono
                        <span className="relative block mt-1"><Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input value={draft.contact_phone || ''} onChange={(e) => set('contact_phone', e.target.value)} className={`${inputClass} pl-9`} /></span>
                      </label>
                    </div>
                    <label className="text-xs text-muted block">Note interne (visibili solo agli admin)
                      <textarea rows={3} value={draft.internal_notes || ''} onChange={(e) => set('internal_notes', e.target.value)} className={`${inputClass} mt-1`} />
                    </label>

                    <div className="flex flex-wrap items-center gap-3">
                      <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 text-sm font-bold btn-glow disabled:opacity-60">
                        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salva
                      </button>
                      {saved && <span className="text-sm text-green-400">Salvato</span>}
                      <button onClick={onOpenPrizes} className="text-sm font-semibold text-gold hover:underline ml-auto">Modifica dati, premi e ruota →</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
