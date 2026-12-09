'use client';

import { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { API_URL, api, getToken, type Company } from '../../../../lib/api';

const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-gold/50';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

export default function ExportManager({ onError }: { onError: (e: string | null) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [onlyWinners, setOnlyWinners] = useState(false);
  const [marketingOnly, setMarketingOnly] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ companies: Company[] }>('/companies').then((d) => setCompanies(d.companies)).catch(() => {});
  }, []);

  const presets = [
    { label: 'Oggi', f: iso(new Date()), t: iso(new Date()) },
    { label: 'Ultimi 7 giorni', f: daysAgo(6), t: iso(new Date()) },
    { label: 'Ultimi 30 giorni', f: daysAgo(29), t: iso(new Date()) },
    { label: 'Sempre', f: '', t: '' },
  ];

  const download = async () => {
    setBusy(true);
    onError(null);
    try {
      const qs = new URLSearchParams();
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      if (companyId) qs.set('company_id', companyId);
      if (onlyWinners) qs.set('only_winners', '1');
      if (marketingOnly) qs.set('marketing_only', '1');
      const res = await fetch(`${API_URL}/admin/export/users?${qs}`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Esportazione non riuscita');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `utenti-${iso(new Date())}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Esportazione non riuscita');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="text-sm text-muted mb-4">
        Scarica l&apos;elenco degli utenti registrati in Excel (admin e partner esclusi). Le colonne includono contatti, giocate, premi usati, aziende giocate, invitati e consenso marketing.
      </p>
      <div className="glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p.label} onClick={() => { setFrom(p.f); setTo(p.t); }}
              className="rounded-full border border-white/20 hover:border-gold/60 px-3 py-1.5 text-xs font-semibold transition">{p.label}</button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-xs text-muted flex flex-col gap-1">Registrati dal
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
          </label>
          <label className="text-xs text-muted flex flex-col gap-1">Registrati al
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} />
          </label>
          <label className="text-xs text-muted flex flex-col gap-1">Ha giocato con l&apos;azienda
            <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className={inputClass}>
              <option value="" className="text-black">Tutte</option>
              {companies.map((c) => <option key={c.id} value={c.id} className="text-black">{c.name}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={onlyWinners} onChange={(e) => setOnlyWinners(e.target.checked)} /> Solo chi ha giocato</label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={marketingOnly} onChange={(e) => setMarketingOnly(e.target.checked)} /> Solo con consenso marketing</label>
        </div>
        <button onClick={download} disabled={busy}
          className="inline-flex items-center gap-2 rounded-full bg-gold text-black font-bold px-6 py-2.5 disabled:opacity-60">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Scarica Excel
        </button>
      </div>
    </div>
  );
}
