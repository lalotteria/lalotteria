'use client';

import { useEffect, useMemo, useState } from 'react';
import { Handshake, History, Loader2, Search, Ticket, Trash2, Plus } from 'lucide-react';
import { api } from '../../../../lib/api';
import Modal from '../Modal';

type Rule = {
  contract_type: 'apparizione' | 'collaborazione' | 'sponsor' | 'scambio';
  code_prefix: string; code_style: 'random' | 'sequential'; code_length: number; code_group: number;
  serial_pad: number; serial_next: number; ttl_days: number;
  coupon_mode: 'none' | 'fixed' | 'list'; fixed_coupon: string | null; notes: string | null;
  custom_wheel?: boolean; custom_wheel_fee?: number | null;
};
type Item = {
  company: { id: string; name: string; logo_url: string | null; color: string | null };
  collaboration: (Rule & { updated_at?: string }) | null;
  sponsor_status: string | null; sponsor_start: string | null; sponsor_end: string | null; sponsor_fee: number | null;
  coupons: { free: number; assigned: number };
  unlock_requests?: number;
};
type Detail = {
  company: { id: string; name: string }; rule: Rule; saved: boolean;
  sponsor: { status: string | null; start: string | null; end: string | null; fee: number | null };
  coupons: { free: number; assigned: number; total: number }; wins: number; examples: string[];
  unlock_requests?: { id: string; contact: string | null; message: string | null; status: 'pending' | 'handled'; created_at: string }[];
  log: { id: number; action: string; detail: Record<string, unknown> | null; created_at: string; actor: { nome: string; cognome: string } | null }[];
};

const TYPES: { id: Rule['contract_type']; label: string; text: string }[] = [
  { id: 'apparizione', label: 'Apparizione', text: 'L\u2019azienda compare nella ruota e nella vetrina.' },
  { id: 'collaborazione', label: 'Collaborazione', text: 'Premi e codici concordati insieme, con convalida.' },
  { id: 'sponsor', label: 'Sponsor', text: 'Posizione in evidenza e priorità in vetrina.' },
  { id: 'scambio', label: 'Scambio merce', text: 'Premi in cambio di visibilità, senza compenso.' },
];
const typeLabel = (t?: string) => TYPES.find((x) => x.id === t)?.label ?? '—';
const input = 'w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm placeholder-muted focus:outline-none focus:border-gold/50';
const label = 'block text-xs font-semibold text-muted mb-1.5';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// stesso schema del server (buildCode in api/src/index.js), per l'anteprima dal vivo
function preview(rule: Rule, n: number): string {
  const prefix = rule.code_prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'LOT';
  if (rule.code_style === 'sequential') return `${prefix}-${String(n).padStart(rule.serial_pad, '0')}`;
  const chars = Array.from({ length: rule.code_length }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]);
  const g = rule.code_group;
  if (!g) return `${prefix}-${chars.join('')}`;
  const parts: string[] = [];
  for (let i = 0; i < chars.length; i += g) parts.push(chars.slice(i, i + g).join(''));
  return `${prefix}-${parts.join('-')}`;
}

function Num({ id, value, min, max, onChange }: { id: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return <input id={id} type="number" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className={input} />;
}

export default function CollaborationsManager({ onError }: { onError: (e: string | null) => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = async () => {
    try {
      onError(null);
      const r = await api<{ items: Item[]; missing_migration: boolean }>('/admin/collaborations');
      setItems(r.items); setMissing(r.missing_migration);
    } catch (e) { onError((e as Error).message); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => (items || []).filter((i) => i.company.name.toLowerCase().includes(query.trim().toLowerCase())), [items, query]);

  return (
    <div>
      <div className="mb-5">
        <h2 className="font-baloo font-bold text-2xl flex items-center gap-2"><Handshake size={22} className="text-gold" aria-hidden /> Collaborazioni</h2>
        <p className="text-sm text-muted mt-1 max-w-2xl">Qui si decide, alla firma dell&apos;accordo, il tipo di collaborazione e come vengono scritti i codici premio dell&apos;azienda. Il partner vede le regole ma non può modificarle.</p>
      </div>
      {missing && <p className="rounded-xl border border-gold/30 bg-gold/10 text-gold text-sm px-4 py-3 mb-4">Manca la migrazione 015: viene applicata da Claude sul database.</p>}

      <div className="relative mb-4 max-w-sm">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca azienda" aria-label="Cerca azienda" className={`${input} pl-10`} />
      </div>

      {!items ? <div className="h-40 rounded-2xl bg-white/5 animate-pulse" /> : (
        <ul className="grid md:grid-cols-2 gap-3">
          {shown.map((i) => {
            const c = i.collaboration;
            return (
              <li key={i.company.id}>
                <button onClick={() => setOpenId(i.company.id)} className="w-full text-left glass rounded-2xl p-4 hover:border-gold/40 transition flex items-center gap-4">
                  <span className="w-12 h-12 shrink-0 rounded-xl bg-white grid place-items-center overflow-hidden font-baloo font-bold text-xl" style={{ color: i.company.color || '#0a1540' }}>
                    {i.company.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.company.logo_url} alt="" className="w-full h-full object-contain p-1" /> : i.company.name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold truncate">{i.company.name}</span>
                    {c ? (
                      <span className="block text-xs text-muted truncate">{typeLabel(c.contract_type)} · codici {c.code_prefix}-{c.code_style === 'sequential' ? 'seriali' : 'casuali'}{c.coupon_mode !== 'none' ? ` · sconto ${c.coupon_mode === 'fixed' ? 'fisso' : `da elenco (${i.coupons.free} liberi)`}` : ''}</span>
                    ) : <span className="block text-xs text-gold">Da impostare (usa il formato standard LOT)</span>}
                  </span>
                  <span className="flex flex-col items-end gap-1 shrink-0">
                    {!!i.unlock_requests && <span className="rounded-full bg-orange/20 text-orange text-[11px] font-bold px-2 py-0.5">Richiesta sblocco</span>}
                    {c?.custom_wheel && <span className="rounded-full bg-gold/15 text-gold text-[11px] font-bold px-2 py-0.5">Ruota personalizzata</span>}
                    <span className="text-xs font-bold text-gold">Gestisci</span>
                  </span>
                </button>
              </li>
            );
          })}
          {!shown.length && <li className="text-sm text-muted">Nessuna azienda trovata.</li>}
        </ul>
      )}

      {openId && <Editor key={openId} companyId={openId} onClose={() => setOpenId(null)} onSaved={load} onError={onError} />}
    </div>
  );
}

function Editor({ companyId, onClose, onSaved, onError }: { companyId: string; onClose: () => void; onSaved: () => void; onError: (e: string | null) => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [rule, setRule] = useState<Rule | null>(null);
  const [sp, setSp] = useState({ start: '', end: '', fee: '' });
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [paste, setPaste] = useState('');
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [seed, setSeed] = useState(0);
  // modifiche non salvate: si confronta con la fotografia presa all'ultimo caricamento/salvataggio
  const [base, setBase] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const dirty = !!rule && base !== null && JSON.stringify({ rule, sp }) !== base;
  const requestClose = () => { if (dirty && !saving) setConfirmClose(true); else onClose(); };

  const load = async () => {
    try {
      const r = await api<Detail>(`/admin/collaborations/${companyId}`);
      const nsp = { start: r.sponsor.start || '', end: r.sponsor.end || '', fee: r.sponsor.fee != null ? String(r.sponsor.fee) : '' };
      setD(r); setRule(r.rule); setSp(nsp); setBase(JSON.stringify({ rule: r.rule, sp: nsp })); setConfirmClose(false);
    } catch (e) { setErr((e as Error).message); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);

  const set = <K extends keyof Rule>(k: K, v: Rule[K]) => { setRule((r) => (r ? { ...r, [k]: v } : r)); setSaved(false); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const examples = useMemo(() => (rule ? [0, 1, 2].map((n) => preview(rule, rule.serial_next + n)) : []), [rule?.code_prefix, rule?.code_style, rule?.code_length, rule?.code_group, rule?.serial_pad, rule?.serial_next, seed]);

  const save = async () => {
    if (!rule) return;
    setSaving(true); setErr(null);
    try {
      await api(`/admin/collaborations/${companyId}`, { method: 'PUT', body: JSON.stringify({ ...rule, sponsor_start: sp.start || null, sponsor_end: sp.end || null, sponsor_fee: sp.fee === '' ? null : sp.fee }) });
      setSaved(true); onSaved(); onError(null); await load();
    } catch (e) { setErr((e as Error).message); }
    finally { setSaving(false); }
  };

  const markHandled = async (rid: string) => {
    try { await api(`/admin/collaborations/${companyId}/unlock-requests/${rid}/handled`, { method: 'POST' }); onSaved(); await load(); }
    catch (e) { setErr((e as Error).message); }
  };

  const addCoupons = async () => {
    setCouponMsg(null);
    try {
      const r = await api<{ added: number; skipped: number }>(`/admin/collaborations/${companyId}/coupons`, { method: 'POST', body: JSON.stringify({ codes: paste }) });
      setCouponMsg(`${r.added} codici aggiunti${r.skipped ? `, ${r.skipped} già presenti` : ''}.`); setPaste(''); onSaved(); await load();
    } catch (e) { setCouponMsg((e as Error).message); }
  };
  const clearCoupons = async () => {
    if (!window.confirm('Rimuovo tutti i codici sconto non ancora assegnati? Quelli già consegnati ai vincitori restano.')) return;
    try { await api(`/admin/collaborations/${companyId}/coupons`, { method: 'DELETE' }); setCouponMsg('Codici liberi rimossi.'); onSaved(); await load(); }
    catch (e) { setCouponMsg((e as Error).message); }
  };

  const footer = (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {err && <p role="alert" className="mr-auto text-sm text-orange">{err}</p>}
      {saved && !err && !dirty && <span className="text-sm text-green-400">Salvato</span>}
      {confirmClose && (
        <span className="mr-auto inline-flex flex-wrap items-center gap-3 text-sm text-gold" role="alert">
          Hai modifiche non salvate.
          <button type="button" onClick={() => setConfirmClose(false)} className="font-bold underline">Continua a modificare</button>
          <button type="button" onClick={onClose} className="font-bold underline text-orange">Chiudi senza salvare</button>
        </span>
      )}
      <button type="button" onClick={requestClose} className="rounded-full px-5 py-2.5 text-sm font-semibold text-muted hover:text-white transition">Chiudi</button>
      <button type="button" onClick={save} disabled={saving || !rule} className="rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-bold px-7 py-2.5 btn-glow transition disabled:opacity-60 inline-flex items-center gap-2">
        {saving && <Loader2 size={16} className="animate-spin" />} Salva accordo
      </button>
    </div>
  );

  return (
    <Modal open onClose={requestClose} label="Collaborazione" className="max-w-3xl" footer={footer}>
      {!d || !rule ? <div className="h-60 rounded-2xl bg-white/5 animate-pulse" /> : (
        <div className="space-y-8">
          <div className="pr-12">
            <h2 className="font-baloo font-bold text-2xl">{d.company.name}</h2>
            <p className="text-sm text-muted mt-1">{d.saved ? 'Accordo attivo: le modifiche valgono per i premi vinti da ora in poi.' : 'Nessun accordo salvato: finché non lo imposti, i codici hanno il formato standard LOT-XXXX-XXXX.'} Premi già vinti: {d.wins}.</p>
          </div>

          <section aria-labelledby="c-tipo">
            <h3 id="c-tipo" className="font-baloo font-bold text-lg mb-3">Tipo di accordo</h3>
            <div className="grid sm:grid-cols-2 gap-2.5 mb-4">
              {TYPES.map((t) => (
                <button key={t.id} type="button" onClick={() => set('contract_type', t.id)} aria-pressed={rule.contract_type === t.id}
                  className={`text-left rounded-xl border px-4 py-3 transition ${rule.contract_type === t.id ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>
                  <span className="block font-bold text-sm">{t.label}</span>
                  <span className="block text-xs text-muted mt-0.5">{t.text}</span>
                </button>
              ))}
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div><label className={label} htmlFor="c-start">Inizio</label><input id="c-start" type="date" value={sp.start} onChange={(e) => { setSp({ ...sp, start: e.target.value }); setSaved(false); }} className={`${input} [color-scheme:dark]`} /></div>
              <div><label className={label} htmlFor="c-end">Fine</label><input id="c-end" type="date" value={sp.end} onChange={(e) => { setSp({ ...sp, end: e.target.value }); setSaved(false); }} className={`${input} [color-scheme:dark]`} /></div>
              <div><label className={label} htmlFor="c-fee">Compenso (€)</label><input id="c-fee" type="number" min={0} step="0.01" value={sp.fee} onChange={(e) => { setSp({ ...sp, fee: e.target.value }); setSaved(false); }} className={input} placeholder="Nessuno" /></div>
            </div>
          </section>

          <section aria-labelledby="c-wheel">
            <h3 id="c-wheel" className="font-baloo font-bold text-lg mb-1">Ruota personalizzata</h3>
            <p className="text-xs text-muted mb-3">Pacchetto a pagamento: l&apos;azienda ha una ruota tutta sua, con solo i suoi premi, e chi la sceglie vince da lei. Senza pacchetto resta nella ruota generica.</p>
            <div className="grid sm:grid-cols-[1fr_1fr] gap-3 mb-3">
              <div>
                <span className={label}>Stato</span>
                <div className="grid grid-cols-2 gap-2">
                  {([false, true] as const).map((on) => (
                    <button key={String(on)} type="button" onClick={() => set('custom_wheel', on)} aria-pressed={!!rule.custom_wheel === on} className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${!!rule.custom_wheel === on ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>{on ? 'Attiva' : 'Bloccata'}</button>
                  ))}
                </div>
              </div>
              <div><label className={label} htmlFor="c-wfee">Compenso del pacchetto (€)</label><input id="c-wfee" type="number" min={0} step="0.01" value={rule.custom_wheel_fee ?? ''} onChange={(e) => set('custom_wheel_fee', e.target.value === '' ? null : Number(e.target.value))} className={input} placeholder="Nessuno" /></div>
            </div>
            {d.unlock_requests && d.unlock_requests.length > 0 && (
              <ul className="space-y-2">
                {d.unlock_requests.map((r) => (
                  <li key={r.id} className="rounded-xl bg-white/5 px-4 py-3 text-sm flex items-start gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{r.status === 'pending' ? 'Richiesta di sblocco' : 'Richiesta gestita'} · <span className="text-muted font-normal">{new Date(r.created_at).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}</span></span>
                      {r.contact && <span className="block text-muted">Contatto: {r.contact}</span>}
                      {r.message && <span className="block text-muted whitespace-pre-line">{r.message}</span>}
                    </span>
                    {r.status === 'pending' && <button type="button" onClick={() => markHandled(r.id)} className="shrink-0 rounded-full border border-gold/50 text-gold text-xs font-bold px-3 py-1.5 hover:bg-gold/10 transition">Segna gestita</button>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="c-code">
            <h3 id="c-code" className="font-baloo font-bold text-lg mb-1">Codice premio (convalida)</h3>
            <p className="text-xs text-muted mb-3">Ogni vincita ha un codice unico: è quello che il cliente mostra o che si legge dal QR. Il partner lo convalida dal suo portale.</p>
            <div className="grid sm:grid-cols-2 gap-3 mb-3">
              <div><label className={label} htmlFor="c-prefix">Prefisso (2–8 lettere o numeri)</label><input id="c-prefix" value={rule.code_prefix} maxLength={8} onChange={(e) => set('code_prefix', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} className={`${input} font-mono`} /></div>
              <div>
                <span className={label}>Come si scrive il resto</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['random', 'sequential'] as const).map((st) => (
                    <button key={st} type="button" onClick={() => set('code_style', st)} aria-pressed={rule.code_style === st} className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${rule.code_style === st ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>{st === 'random' ? 'Casuale' : 'Seriale (numerato)'}</button>
                  ))}
                </div>
              </div>
            </div>
            {rule.code_style === 'random' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                <div><label className={label} htmlFor="c-len">Caratteri</label><Num id="c-len" value={rule.code_length} min={4} max={16} onChange={(n) => set('code_length', n)} /></div>
                <div><label className={label} htmlFor="c-grp">Gruppi da (0 = nessuno)</label><Num id="c-grp" value={rule.code_group} min={0} max={8} onChange={(n) => set('code_group', n)} /></div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                <div><label className={label} htmlFor="c-pad">Cifre del numero</label><Num id="c-pad" value={rule.serial_pad} min={3} max={10} onChange={(n) => set('serial_pad', n)} /></div>
                <div><label className={label} htmlFor="c-next">Prossimo numero</label><Num id="c-next" value={rule.serial_next} min={1} max={2000000000} onChange={(n) => set('serial_next', n)} /></div>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              <div><label className={label} htmlFor="c-ttl">Validità del premio (giorni)</label><Num id="c-ttl" value={rule.ttl_days} min={1} max={730} onChange={(n) => set('ttl_days', n)} /></div>
            </div>
            <div className="rounded-2xl border border-dashed border-gold/40 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-muted">Anteprima</span>
                {rule.code_style === 'random' && <button type="button" onClick={() => setSeed((s) => s + 1)} className="text-xs text-gold hover:underline">Altri esempi</button>}
              </div>
              <ul className="space-y-1.5">{examples.map((x, i) => <li key={`${x}${i}`} className="font-mono font-bold tracking-wider text-gold">{x}</li>)}</ul>
            </div>
          </section>

          <section aria-labelledby="c-sconto">
            <h3 id="c-sconto" className="font-baloo font-bold text-lg mb-1 flex items-center gap-2"><Ticket size={18} className="text-gold" aria-hidden /> Codice sconto per il negozio</h3>
            <p className="text-xs text-muted mb-3">Facoltativo. È il codice che il cliente userà nello shop dell&apos;azienda: compare accanto al codice premio.</p>
            <div className="grid sm:grid-cols-3 gap-2 mb-4">
              {([['none', 'Nessuno', 'Basta il codice premio.'], ['fixed', 'Codice fisso', 'Uno uguale per tutti (es. SALDI10).'], ['list', 'Elenco di codici', 'Uno diverso per ogni vincita.']] as const).map(([id, t, s]) => (
                <button key={id} type="button" onClick={() => set('coupon_mode', id)} aria-pressed={rule.coupon_mode === id} className={`text-left rounded-xl border px-4 py-3 transition ${rule.coupon_mode === id ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>
                  <span className="block font-bold text-sm">{t}</span><span className="block text-xs text-muted mt-0.5">{s}</span>
                </button>
              ))}
            </div>
            {rule.coupon_mode === 'fixed' && (
              <div className="max-w-xs"><label className={label} htmlFor="c-fixed">Codice sconto</label><input id="c-fixed" value={rule.fixed_coupon || ''} maxLength={40} onChange={(e) => set('fixed_coupon', e.target.value.toUpperCase())} className={`${input} font-mono`} placeholder="SALDI10" /></div>
            )}
            {rule.coupon_mode === 'list' && (
              <div>
                <p className="text-sm mb-2"><b className="text-gold">{d.coupons.free}</b> liberi · {d.coupons.assigned} già consegnati ai vincitori{d.coupons.free < 10 && <span className="text-orange"> · stanno per finire</span>}</p>
                <label className={label} htmlFor="c-paste">Aggiungi codici (uno per riga, anche incollati da un file)</label>
                <textarea id="c-paste" rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} className={`${input} font-mono`} placeholder={'SALDI-0001\nSALDI-0002'} />
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  <button type="button" onClick={addCoupons} disabled={!paste.trim()} className="rounded-full border border-gold/50 text-gold px-4 py-2 text-sm font-bold hover:bg-gold/10 transition disabled:opacity-40 inline-flex items-center gap-1.5"><Plus size={15} aria-hidden /> Aggiungi</button>
                  <button type="button" onClick={clearCoupons} disabled={!d.coupons.free} className="text-sm text-muted hover:text-orange transition disabled:opacity-40 inline-flex items-center gap-1.5"><Trash2 size={14} aria-hidden /> Svuota i liberi</button>
                  {couponMsg && <span role="status" className="text-sm text-muted">{couponMsg}</span>}
                </div>
              </div>
            )}
          </section>

          <section aria-labelledby="c-note">
            <h3 id="c-note" className="font-baloo font-bold text-lg mb-2">Note interne</h3>
            <textarea rows={3} value={rule.notes || ''} onChange={(e) => set('notes', e.target.value)} className={input} placeholder="Condizioni concordate, contatti, scadenze…" />
          </section>

          {d.log.length > 0 && (
            <section aria-labelledby="c-log">
              <h3 id="c-log" className="font-baloo font-bold text-lg mb-2 flex items-center gap-2"><History size={18} className="text-gold" aria-hidden /> Modifiche recenti</h3>
              <ul className="space-y-1.5 text-sm text-muted">
                {d.log.map((l) => <li key={l.id}><span className="text-white">{l.action}</span> · {new Date(l.created_at).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}{l.actor ? ` · ${l.actor.nome} ${l.actor.cognome}` : ''}</li>)}
              </ul>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
