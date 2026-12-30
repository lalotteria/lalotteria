'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Check, Copy, Lock, Download, Eye, ExternalLink, Loader2, Mail, MousePointerClick, Pencil, Phone, ScanLine, Search, Users } from 'lucide-react';
import { Sparkles, Gift } from '../../../_catalog/Icons';
import { api, copyText, formatDate } from '../../../../lib/api';
import Modal from '../Modal';
import ProfileEditor, { mediaSrc, type PartnerCompany } from './ProfileEditor';

type Overview = {
  kpi: { views_30d: number; plays_30d: number; wins_30d: number; wins_total: number; unique_winners: number; redeemed: number; pending: number; expired: number; redemption_rate: number; play_rate: number };
  series: { date: string; views: number; wins: number }[];
  top_prizes: { id: string; name: string; tier: number; won: number; quantity: number | null; left: number | null; active: boolean }[];
};
type Code = { id: string; code: string; discount_type: string; discount_value: number; used_count: number; max_uses: number; remaining: number | null; usage_percentage: string; valid_until: string | null; status: 'attivo' | 'disattivo' | 'scaduto' | 'esaurito' };
type Winner = { id: string; code: string; won_at: string; status: 'da riscattare' | 'riscattato' | 'scaduto'; prize: string; tier: number | null; nome: string | null; cognome: string | null; age: number | null; city: string | null; contactable: boolean; email: string | null; phone: string | null };
type Me = { company: PartnerCompany; completeness: { percent: number; missing: string[] }; category: { category: string | null; subcategory: string | null } | null };

const MISSING_LABEL: Record<string, string> = { logo_url: 'logo', cover_url: 'copertina', description: 'descrizione', address: 'indirizzo', city: 'città', phone: 'telefono', website: 'sito web', instagram: 'Instagram', opening_hours: 'orari', partner_tagline: 'frase di presentazione', partner_story: 'la tua storia', name: 'nome' };
const STATUS_STYLE: Record<string, string> = {
  attivo: 'text-green-400 bg-green-400/10', 'da riscattare': 'text-gold bg-gold/10', riscattato: 'text-green-400 bg-green-400/10',
  scaduto: 'text-muted bg-white/10', esaurito: 'text-orange bg-orange/10', disattivo: 'text-muted bg-white/10',
};

function Card({ title, action, children, className = '' }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`glass rounded-3xl p-5 md:p-6 ${className}`}>
      {(title || action) && <div className="flex items-center justify-between gap-3 mb-4">{title && <h2 className="font-baloo font-bold text-lg">{title}</h2>}{action}</div>}
      {children}
    </section>
  );
}

function Kpi({ icon: Icon, label, value, sub, tone = 'text-gold' }: { icon: React.ElementType; label: string; value: React.ReactNode; sub?: string; tone?: string }) {
  return (
    <div className="glass rounded-2xl p-4 md:p-5">
      <div className="flex items-center gap-2 text-xs font-semibold text-muted mb-2"><Icon size={16} className={tone} aria-hidden /> {label}</div>
      <p className="font-baloo font-bold text-3xl leading-none">{value}</p>
      {sub && <p className="text-xs text-muted mt-2">{sub}</p>}
    </div>
  );
}

// ---------- codici sconto + convalida ----------
type Collab = { configured: boolean; custom_wheel?: boolean; unlock_pending?: string | null; company_id?: string; contract_type: string; example: string; ttl_days: number; coupon_mode: 'none' | 'fixed' | 'list'; fixed_coupon: string | null; coupons_free: number | null; start: string | null; end: string | null };
const COLLAB_LABEL: Record<string, string> = { apparizione: 'Apparizione', collaborazione: 'Collaborazione', sponsor: 'Sponsor', scambio: 'Scambio merce' };

// il tuo accordo: solo lettura, le regole dei codici le gestisce La Lotteria
function CollabInfo() {
  const [c, setC] = useState<Collab | null>(null);
  useEffect(() => { api<Collab>('/partner/collaboration').then(setC).catch(() => setC(null)); }, []);
  if (!c) return null;
  return (
    <Card title="Il tuo accordo">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
        <div><dt className="text-xs text-muted">Tipo</dt><dd className="font-semibold">{COLLAB_LABEL[c.contract_type] ?? c.contract_type}</dd></div>
        <div><dt className="text-xs text-muted">Validità premi</dt><dd className="font-semibold">{c.ttl_days} giorni</dd></div>
        <div><dt className="text-xs text-muted">Formato codici</dt><dd className="font-mono font-bold text-gold">{c.example}</dd></div>
        <div><dt className="text-xs text-muted">Codice sconto</dt><dd className="font-semibold">{c.coupon_mode === 'fixed' ? <span className="font-mono text-gold">{c.fixed_coupon}</span> : c.coupon_mode === 'list' ? `elenco (${c.coupons_free ?? 0} liberi)` : 'nessuno'}</dd></div>
        {(c.start || c.end) && <div className="col-span-2"><dt className="text-xs text-muted">Periodo</dt><dd className="font-semibold">{c.start ? formatDate(c.start) : '—'} → {c.end ? formatDate(c.end) : 'senza scadenza'}</dd></div>}
      </dl>
      <p className="text-xs text-muted mt-3">Le regole dei codici sono definite con La Lotteria alla firma dell&apos;accordo. Per cambiarle, contattaci.</p>
    </Card>
  );
}

// ruota personalizzata: bloccata (da sbloccare con La Lotteria) oppure attiva
const SUPPORT_EMAIL = 'lalotteriaitalianaa@gmail.com';
const WHEEL_COLORS = ['#f97316', '#eab308', '#ec4899', '#8b5cf6', '#06b6d4', '#22c55e', '#f43f5e', '#3b82f6'];

function WheelPreview({ locked }: { locked: boolean }) {
  const n = 8;
  const pt = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return [100 + r * Math.sin(a), 100 - r * Math.cos(a)]; };
  return (
    <div className="relative w-44 h-44 shrink-0">
      <svg viewBox="0 0 200 200" className={`w-full h-full ${locked ? 'opacity-40 grayscale blur-[1.5px]' : ''}`} aria-hidden>
        {Array.from({ length: n }, (_, i) => {
          const [x0, y0] = pt((360 / n) * i, 94);
          const [x1, y1] = pt((360 / n) * (i + 1), 94);
          return <path key={i} d={`M100 100 L${x0} ${y0} A94 94 0 0 1 ${x1} ${y1} Z`} fill={WHEEL_COLORS[i % WHEEL_COLORS.length]} stroke="#0a1540" strokeWidth="2" />;
        })}
        <circle cx="100" cy="100" r="16" fill="#0a1540" stroke="#ffc01c" strokeWidth="3" />
      </svg>
      {locked && <span className="absolute inset-0 grid place-items-center"><span className="w-14 h-14 rounded-full bg-navy/90 ring-2 ring-gold/60 grid place-items-center"><Lock size={26} className="text-gold" aria-hidden /></span></span>}
    </div>
  );
}

function CustomWheelCard() {
  const [c, setC] = useState<Collab | null>(null);
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => { api<Collab>('/partner/collaboration').then(setC).catch(() => setC(null)); }, []);
  useEffect(() => { load(); }, [load]);
  if (!c) return null;

  const send = async () => {
    setBusy(true); setErr(null);
    try { await api('/partner/wheel-unlock', { method: 'POST', body: JSON.stringify({ contact, message }) }); setOpen(false); setContact(''); setMessage(''); load(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  if (c.custom_wheel) {
    return (
      <section aria-label="Ruota personalizzata" className="w-full rounded-3xl border border-gold/40 bg-gradient-to-br from-gold/10 to-orange/10 p-6 md:p-8 flex flex-col sm:flex-row items-center gap-6">
        <WheelPreview locked={false} />
        <div className="text-center sm:text-left">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-green-400 mb-1"><Check size={14} aria-hidden /> Attiva</p>
          <h3 className="font-baloo font-bold text-2xl mb-2">La tua ruota personalizzata</h3>
          <p className="text-sm text-muted mb-4">Chi sceglie la tua azienda gira una ruota fatta solo dei tuoi premi e vince da te. La trovi nella tua scheda e in vetrina con il badge dedicato.</p>
          {c.company_id && <Link href={`/gioca/${c.company_id}/personalizzata`} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-bold px-6 py-3 btn-glow transition">Provala <ExternalLink size={16} aria-hidden /></Link>}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Ruota personalizzata" className="w-full rounded-3xl border border-white/15 bg-white/[0.04] p-6 md:p-8 flex flex-col sm:flex-row items-center gap-6">
      <WheelPreview locked />
      <div className="text-center sm:text-left">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-gold mb-1"><Sparkles size={14} aria-hidden /> Pacchetto Ruota personalizzata</p>
        <h3 className="font-baloo font-bold text-2xl mb-2">Sblocca la tua ruota personalizzata</h3>
        <p className="text-sm text-muted mb-4">Una ruota tutta tua, con solo i tuoi premi: chi ti sceglie gira la tua ruota e vince da te. Più visibilità in vetrina e un pulsante dedicato nella tua scheda. Per attivarla ti contatta il nostro team.</p>
        {c.unlock_pending ? (
          <p className="inline-flex items-center gap-2 rounded-full bg-gold/15 text-gold text-sm font-semibold px-4 py-2"><Check size={16} aria-hidden /> Richiesta inviata il {formatDate(c.unlock_pending)}: ti ricontattiamo presto.</p>
        ) : (
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-bold px-6 py-3 btn-glow transition"><Lock size={16} aria-hidden /> Richiedi lo sblocco</button>
            <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Ruota personalizzata')}`} className="inline-flex items-center gap-2 text-sm font-bold text-gold hover:underline"><Mail size={16} aria-hidden /> Scrivi al supporto</a>
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} label="Richiesta di sblocco" className="max-w-md" footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          {err && <p role="alert" className="mr-auto text-sm text-orange">{err}</p>}
          <button type="button" onClick={() => setOpen(false)} className="rounded-full px-5 py-2.5 text-sm font-semibold text-muted hover:text-white transition">Annulla</button>
          <button type="button" onClick={send} disabled={busy} className="rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-bold px-7 py-2.5 btn-glow transition disabled:opacity-60 inline-flex items-center gap-2">{busy && <Loader2 size={16} className="animate-spin" />} Invia richiesta</button>
        </div>
      }>
        <h2 className="font-baloo font-bold text-2xl pr-10 mb-1">Sblocca la ruota personalizzata</h2>
        <p className="text-sm text-muted mb-5">Lasciaci un recapito: il team ti contatta per spiegarti il pacchetto e attivarlo.</p>
        <label className="block text-xs font-semibold text-muted mb-1.5" htmlFor="wu-contact">Telefono o email (facoltativo)</label>
        <input id="wu-contact" value={contact} maxLength={120} onChange={(e) => setContact(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm mb-4 focus:outline-none focus:border-gold/50" />
        <label className="block text-xs font-semibold text-muted mb-1.5" htmlFor="wu-msg">Messaggio (facoltativo)</label>
        <textarea id="wu-msg" value={message} maxLength={1000} rows={4} onChange={(e) => setMessage(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-gold/50" />
      </Modal>
    </section>
  );
}

function CodesPanel() {
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<{ codes: Code[] }>('/partner/codes').then((d) => setCodes(d.codes)).catch((e) => setError(e.message)); }, []);
  const copy = async (code: string) => { if (await copyText(code)) { setCopied(code); setTimeout(() => setCopied(null), 1800); } };
  const label = (c: Code) => (c.discount_type === 'percentage' ? `-${Number(c.discount_value)}%` : `-${Number(c.discount_value)} €`);
  const used = codes?.reduce((a, c) => a + (c.used_count || 0), 0) ?? 0;

  return (
    <Card title="Codici sconto" action={codes && <span className="text-xs text-muted">{used} utilizzi totali</span>}>
      {error && <p className="text-sm text-orange">{error}</p>}
      {!codes && !error && <div className="py-10 flex justify-center"><Loader2 className="animate-spin text-gold" /></div>}
      {codes && !codes.length && <p className="text-sm text-muted">Nessun codice sconto ancora attivo. Il nostro team può crearne per te.</p>}
      <ul className="space-y-3">
        {codes?.map((c) => {
          const pct = Math.min(100, Number(c.usage_percentage) || 0);
          return (
            <li key={c.id} className="rounded-2xl bg-white/5 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-baloo font-bold text-xl text-gold shrink-0">{label(c)}</span>
                  <code className="truncate font-mono text-xs bg-white/10 rounded-lg px-2 py-1">{c.code}</code>
                  <button onClick={() => copy(c.code)} aria-label={`Copia ${c.code}`} className="p-1 rounded-lg text-muted hover:text-white hover:bg-white/10 transition">{copied === c.code ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}</button>
                </div>
                <span className={`text-[11px] font-bold rounded-full px-2.5 py-1 capitalize ${STATUS_STYLE[c.status]}`}>{c.status}</span>
              </div>
              <div className="flex justify-between text-xs text-muted mt-3 mb-1.5">
                <span><b className="text-white">{c.used_count}</b> usati{c.max_uses ? ` su ${c.max_uses}` : ''}</span>
                <span>{c.valid_until ? `fino al ${formatDate(c.valid_until)}` : 'senza scadenza'}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-orange to-gold" style={{ width: `${pct}%` }} /></div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function RedeemBox({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState(() => (typeof window === 'undefined' ? '' : (new URLSearchParams(window.location.search).get('redeem') || '').toUpperCase()));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // il codice arrivato dal QR si usa una volta: tolto dall'indirizzo, un aggiornamento non lo rimette
  const clearParam = () => { try { const u = new URL(window.location.href); if (u.searchParams.has('redeem')) { u.searchParams.delete('redeem'); window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } } catch { /* ignora */ } };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ prize: string | null; player: string | null }>('/partner/redeem', { method: 'POST', body: JSON.stringify({ code }) });
      setMsg({ ok: true, text: `Premio consegnato${r.player ? ` a ${r.player}` : ''}: ${r.prize ?? ''}` });
      setCode(''); clearParam(); onDone();
    } catch (err) { setMsg({ ok: false, text: err instanceof Error ? err.message : 'Errore' }); }
    finally { setBusy(false); }
  };
  return (
    <Card title="Convalida un premio">
      <p className="text-sm text-muted mb-3">Il cliente ti mostra il codice che ha vinto (o il QR: inquadralo col telefono e il codice compare qui). Conferma per segnare il premio come consegnato.</p>
      <form onSubmit={submit} className="flex gap-2">
        <div className="relative flex-1"><ScanLine size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setMsg(null); }} placeholder="Codice premio" aria-label="Codice premio" className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-navy-dark/60 border border-white/10 outline-none focus:border-gold text-sm font-mono tracking-wide" /></div>
        <button disabled={busy || !code.trim()} className="rounded-full bg-orange px-5 py-2.5 text-sm font-bold btn-glow transition disabled:opacity-50 inline-flex items-center gap-2">{busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeCheck size={15} />} Convalida</button>
      </form>
      {msg && <p role="status" className={`text-sm mt-3 ${msg.ok ? 'text-green-400' : 'text-orange'}`}>{msg.text}</p>}
    </Card>
  );
}

// ---------- numeri ----------
function Chart({ series }: { series: Overview['series'] }) {
  const max = Math.max(1, ...series.map((s) => Math.max(s.views, s.wins)));
  const W = 560; const H = 150; const bw = W / series.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full" role="img" aria-label="Visite e premi vinti negli ultimi 14 giorni">
        {series.map((s, i) => {
          const hv = (s.views / max) * H; const hw = (s.wins / max) * H;
          return (
            <g key={s.date}>
              <rect x={i * bw + 4} y={H - hv} width={bw * 0.42} height={hv} rx={3} fill="rgba(255,255,255,0.28)" />
              <rect x={i * bw + 4 + bw * 0.44} y={H - hw} width={bw * 0.42} height={hw} rx={3} fill="#ffc01c" />
              {i % 2 === 0 && <text x={i * bw + bw / 2} y={H + 16} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.5)">{s.date.slice(8)}/{s.date.slice(5, 7)}</text>}
            </g>
          );
        })}
      </svg>
      <div className="flex gap-5 text-xs text-muted mt-1"><span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-white/30" /> Visite alla tua scheda</span><span className="inline-flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-gold" /> Premi vinti</span></div>
    </div>
  );
}

function Numbers({ data }: { data: Overview | null }) {
  if (!data) return <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gold" /></div>;
  const k = data.kpi;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Eye} label="Visite alla tua scheda" value={k.views_30d} sub="ultimi 30 giorni" />
        <Kpi icon={MousePointerClick} label="Hanno cliccato Gioca" value={k.plays_30d} sub={`${k.play_rate}% di chi ti ha visitato`} tone="text-orange" />
        <Kpi icon={Gift} label="Premi vinti" value={k.wins_total} sub={`${k.wins_30d} negli ultimi 30 giorni`} />
        <Kpi icon={Users} label="Clienti raggiunti" value={k.unique_winners} sub="persone diverse che hanno vinto da te" tone="text-orange" />
      </div>
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <Card title="Ultimi 14 giorni"><Chart series={data.series} /></Card>
        <Card title="Dal premio al negozio">
          <div className="space-y-4">
            {[['Da riscattare', k.pending, 'bg-gold'], ['Riscattati', k.redeemed, 'bg-green-400'], ['Scaduti', k.expired, 'bg-white/30']].map(([l, v, c]) => {
              const total = Math.max(1, k.wins_total);
              return (
                <div key={l as string}>
                  <div className="flex justify-between text-sm mb-1.5"><span>{l}</span><b>{v as number}</b></div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className={`h-full rounded-full ${c}`} style={{ width: `${((v as number) / total) * 100}%` }} /></div>
                </div>
              );
            })}
            <p className="text-xs text-muted pt-1">Il <b className="text-white">{k.redemption_rate}%</b> dei premi vinti è già stato riscattato.</p>
          </div>
        </Card>
      </div>
      <Card title="I tuoi premi">
        <div className="grid sm:grid-cols-2 gap-3">
          {data.top_prizes.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white/5 px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0"><p className="font-semibold truncate">{p.name}</p><p className="text-xs text-muted">{p.left == null ? 'Disponibile senza limiti' : `${p.left} ancora disponibili`}</p></div>
              <div className="text-right shrink-0"><p className="font-baloo font-bold text-xl leading-none">{p.won}</p><p className="text-[11px] text-muted">vinti</p></div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ---------- chi ha vinto ----------
const csvEscape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

function Winners({ winners, totals, reload }: { winners: Winner[] | null; totals: { all: number; contactable: number; to_redeem: number; redeemed: number } | null; reload: () => void }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'tutti' | Winner['status']>('tutti');
  const [copied, setCopied] = useState<string | null>(null);
  const list = useMemo(() => (winners || []).filter((w) => (status === 'tutti' || w.status === status) && (!q.trim() || `${w.nome} ${w.cognome} ${w.city} ${w.prize} ${w.email}`.toLowerCase().includes(q.trim().toLowerCase()))), [winners, q, status]);

  const exportCsv = () => {
    const rows = (winners || []).filter((w) => w.contactable);
    const head = ['Nome', 'Cognome', 'Età', 'Città', 'Email', 'Telefono', 'Premio', 'Data vincita', 'Stato'];
    const csv = [head, ...rows.map((w) => [w.nome, w.cognome, w.age, w.city, w.email, w.phone, w.prize, formatDate(w.won_at), w.status])].map((r) => r.map(csvEscape).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'clienti-la-lotteria.csv';
    a.click();
  };
  const copy = async (v: string) => { if (await copyText(v)) { setCopied(v); setTimeout(() => setCopied(null), 1500); } };

  return (
    <Card
      title="Chi ha vinto i tuoi premi"
      action={totals && totals.contactable > 0 && <button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs font-bold hover:border-gold transition"><Download size={14} /> Esporta contatti (CSV)</button>}
    >
      {totals && (
        <p className="text-sm text-muted mb-4">
          <b className="text-white">{totals.all}</b> vincite · <b className="text-white">{totals.contactable}</b> clienti che hanno dato il consenso a essere contattati · <b className="text-white">{totals.to_redeem}</b> premi ancora da consegnare
        </p>
      )}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-52"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome, città, premio…" aria-label="Cerca" className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-navy-dark/60 border border-white/10 outline-none focus:border-gold text-sm" /></div>
        <div className="flex gap-1.5 flex-wrap">
          {(['tutti', 'da riscattare', 'riscattato', 'scaduto'] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={`rounded-full px-3.5 py-2 text-xs font-bold capitalize transition ${status === s ? 'bg-gold text-navy-dark' : 'bg-white/5 hover:bg-white/10'}`}>{s}</button>
          ))}
        </div>
      </div>
      {!winners ? <div className="py-10 flex justify-center"><Loader2 className="animate-spin text-gold" /></div> : !list.length ? (
        <p className="text-sm text-muted py-6 text-center">Nessun risultato.</p>
      ) : (
        <div className="overflow-x-auto -mx-2">
          <table className="w-full text-sm min-w-[760px]">
            <thead><tr className="text-left text-xs text-muted">
              <th className="px-2 py-2 font-semibold">Cliente</th><th className="px-2 py-2 font-semibold">Premio</th><th className="px-2 py-2 font-semibold">Vinto il</th><th className="px-2 py-2 font-semibold">Stato</th><th className="px-2 py-2 font-semibold">Contatti</th>
            </tr></thead>
            <tbody>
              {list.map((w) => (
                <tr key={w.id} className="border-t border-white/5 align-top">
                  <td className="px-2 py-3"><p className="font-semibold">{w.nome} {w.cognome}</p><p className="text-xs text-muted">{[w.age != null && `${w.age} anni`, w.city].filter(Boolean).join(' · ') || '—'}</p></td>
                  <td className="px-2 py-3"><p>{w.prize}</p><p className="text-[11px] text-muted font-mono">{w.code}</p></td>
                  <td className="px-2 py-3 text-muted whitespace-nowrap">{formatDate(w.won_at)}</td>
                  <td className="px-2 py-3"><span className={`text-[11px] font-bold rounded-full px-2.5 py-1 capitalize whitespace-nowrap ${STATUS_STYLE[w.status]}`}>{w.status}</span></td>
                  <td className="px-2 py-3">
                    {w.contactable ? (
                      <div className="space-y-1">
                        {w.email && <button onClick={() => copy(w.email!)} className="flex items-center gap-1.5 text-xs hover:text-gold transition text-left"><Mail size={13} className="text-muted shrink-0" aria-hidden /> {w.email} {copied === w.email && <Check size={12} className="text-green-400" />}</button>}
                        {w.phone && <a href={`tel:${w.phone.replace(/\s/g, '')}`} className="flex items-center gap-1.5 text-xs hover:text-gold transition"><Phone size={13} className="text-muted shrink-0" aria-hidden /> {w.phone}</a>}
                        {!w.email && !w.phone && <span className="text-xs text-muted">Nessun recapito</span>}
                      </div>
                    ) : <span className="text-xs text-muted">Non ha acconsentito a essere contattato</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[11px] text-muted mt-4">I contatti dei clienti sono forniti nel rispetto dell&apos;informativa privacy accettata all&apos;iscrizione: usali solo per consegnare il premio o proporre promozioni a chi ha dato il consenso.</p>
    </Card>
  );
}

// ---------- pagina ----------
export default function PartnerPortal({ profileOpen, setProfileOpen, onCompany, wheelSlot }: { profileOpen: boolean; setProfileOpen: (v: boolean) => void; onCompany?: (c: PartnerCompany) => void; wheelSlot?: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [winners, setWinners] = useState<{ winners: Winner[]; totals: { all: number; contactable: number; to_redeem: number; redeemed: number } } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWinners = useCallback(() => {
    api<{ winners: Winner[]; totals: { all: number; contactable: number; to_redeem: number; redeemed: number } }>('/partner/winners').then(setWinners).catch((e) => setError(e.message));
    api<Overview>('/partner/overview').then(setOverview).catch(() => {});
  }, []);

  useEffect(() => {
    api<Me>('/partner/me').then((d) => { setMe(d); onCompany?.(d.company); }).catch((e) => setError(e.message));
    loadWinners();
  }, [loadWinners, onCompany]);

  if (error && !me) return <div className="glass rounded-3xl p-8 text-center max-w-lg mx-auto"><p className="font-bold mb-2">Impossibile caricare il tuo spazio partner</p><p className="text-sm text-muted">{error}</p></div>;
  if (!me) return <div className="py-24 flex justify-center"><Loader2 className="animate-spin text-gold" size={28} /></div>;

  const c = me.company;
  const missing = me.completeness.missing.map((k) => MISSING_LABEL[k]).filter(Boolean);

  return (
    <div className="space-y-8 overflow-x-clip">
      {/* Intestazione azienda */}
      <section className="glass rounded-3xl overflow-hidden">
        <div className="h-32 md:h-44" style={{ background: c.cover_url ? `center / cover no-repeat url(${mediaSrc(c.cover_url)})` : 'linear-gradient(135deg, rgba(255,192,28,0.25), rgba(251,98,31,0.08))' }} />
        <div className="px-5 md:px-8 pb-6 -mt-10 flex flex-wrap items-end gap-5">
          <div className="w-24 h-24 rounded-2xl bg-white ring-4 ring-navy overflow-hidden flex items-center justify-center shrink-0">
            {c.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={mediaSrc(c.logo_url)} alt={`Logo ${c.name}`} className="w-full h-full object-contain" /> : <span className="text-navy-dark font-baloo font-bold text-3xl">{c.name.charAt(0)}</span>}
          </div>
          <div className="flex-1 min-w-56 pt-10 sm:pt-0">
            <h1 className="font-baloo font-bold text-3xl md:text-4xl tracking-tight">{c.name}</h1>
            <p className="text-sm text-muted">{[me.category?.category, me.category?.subcategory, [c.address, c.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setProfileOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-bold px-5 py-2.5 text-sm btn-glow transition"><Pencil size={15} /> Modifica profilo</button>
            <Link href={`/azienda/${c.id}`} target="_blank" className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold hover:border-gold transition">La tua scheda pubblica <ExternalLink size={14} aria-hidden /></Link>
          </div>
        </div>
        {me.completeness.percent < 100 && (
          <div className="mx-5 md:mx-8 mb-6 rounded-2xl bg-white/5 px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-3 min-w-48"><div className="w-28 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-gradient-to-r from-orange to-gold" style={{ width: `${me.completeness.percent}%` }} /></div><span className="text-sm font-bold">{me.completeness.percent}%</span></div>
            <p className="text-sm text-muted flex-1">Profilo da completare: aggiungi {missing.slice(0, 4).join(', ')}{missing.length > 4 ? '…' : ''}. Più è curato, più gli utenti si fidano.</p>
            <button onClick={() => setProfileOpen(true)} className="text-sm font-bold text-gold hover:underline">Completa ora</button>
          </div>
        )}
      </section>

      {/* Codici e convalida */}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_400px] gap-6 lg:gap-8 items-start">
        <section aria-label="La ruota" className="flex flex-col items-center">
          <h2 className="font-baloo font-bold text-2xl md:text-3xl text-center mb-1">La ruota dove compare <span className="text-gold">{c.name}</span></h2>
          <p className="text-muted text-center text-sm mb-6">Così la vedono i giocatori: ogni giro vince sempre un premio di una delle aziende della ruota.</p>
          {wheelSlot}
          <div className="w-full mt-8"><CustomWheelCard /></div>
        </section>
        <div className="space-y-6"><RedeemBox onDone={loadWinners} /><CollabInfo /><CodesPanel /></div>
      </div>

      <Numbers data={overview} />

      <Winners winners={winners?.winners ?? null} totals={winners?.totals ?? null} reload={loadWinners} />

      <ProfileEditor key={profileOpen ? 'open' : 'closed'} open={profileOpen} onClose={() => setProfileOpen(false)} company={c} onSaved={(nc) => { setMe((m) => (m ? { ...m, company: { ...m.company, ...nc } } : m)); onCompany?.({ ...c, ...nc }); api<Me>('/partner/me').then(setMe).catch(() => {}); }} />
    </div>
  );
}
