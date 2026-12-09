'use client';

import { useEffect, useState } from 'react';
import { Building2, Gift, Ticket, Clock3, Loader2, Copy, Check } from 'lucide-react';
import { api } from '../../../../lib/api';

interface AdminSummary {
  companies: number;
  active_prizes: number;
  active_codes: number;
  pending_requests: number;
}

interface PartnerCode {
  id: string;
  code: string;
  used_count: number;
  max_uses: number;
  usage_percentage: string;
  valid_until: string;
  is_active: boolean;
}

function AdminSummaryHub() {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ summary: AdminSummary }>('/admin/summary')
      .then((d) => setSummary(d.summary))
      .catch((err) => setError(err instanceof Error ? err.message : 'Errore nel caricamento'));
  }, []);

  const rows = [
    { icon: Building2, label: 'Aziende', value: summary?.companies, color: 'text-gold' },
    { icon: Gift, label: 'Premi attivi', value: summary?.active_prizes, color: 'text-orange' },
    { icon: Ticket, label: 'Codici sconto attivi', value: summary?.active_codes, color: 'text-gold' },
    { icon: Clock3, label: 'Richieste in attesa', value: summary?.pending_requests, color: 'text-orange' },
  ];

  return (
    <div className="glass rounded-3xl p-6">
      <h2 className="font-baloo font-bold text-lg mb-5">Riepilogo piattaforma</h2>
      {error && <p className="text-sm text-orange mb-4">{error}</p>}
      {!summary && !error ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 text-gold animate-spin" />
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3">
              <r.icon size={18} className={r.color} />
              <span className="flex-1 text-sm font-semibold">{r.label}</span>
              <span className="font-baloo font-bold text-lg">{r.value ?? '—'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PartnerCodesHub() {
  const [codes, setCodes] = useState<PartnerCode[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    api<{ codes: PartnerCode[] }>('/partner/codes')
      .then((d) => setCodes(d.codes))
      .catch((err) => setError(err instanceof Error ? err.message : 'Errore nel caricamento'));
  }, []);

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="glass rounded-3xl p-6">
      <h2 className="font-baloo font-bold text-lg mb-5">I tuoi codici sconto</h2>
      {error && <p className="text-sm text-orange mb-4">{error}</p>}
      {!codes && !error ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 text-gold animate-spin" />
        </div>
      ) : codes && codes.length > 0 ? (
        <div className="space-y-3">
          {codes.map((c) => (
            <div key={c.id} className="rounded-2xl bg-white/5 px-4 py-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <code className="bg-white/10 px-2 py-1 rounded-lg font-mono text-gold font-bold text-sm">{c.code}</code>
                  <button onClick={() => copyCode(c.code, c.id)} className="p-1 hover:bg-white/10 rounded-lg transition text-muted hover:text-white">
                    {copiedId === c.id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <span className={`text-xs font-semibold ${c.is_active ? 'text-green-400' : 'text-red-400'}`}>
                  {c.is_active ? 'Attivo' : 'Disattivo'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-muted mb-1">
                <span>Utilizzi: {c.used_count}/{c.max_uses}</span>
                <span>{c.usage_percentage}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-orange to-gold" style={{ width: `${Math.min(100, Number(c.usage_percentage) || 0)}%` }} />
              </div>
              <p className="text-xs text-muted mt-2">Scade il {new Date(c.valid_until).toLocaleDateString('it-IT')}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">Nessun codice sconto ancora assegnato.</p>
      )}
    </div>
  );
}

export default function RoleHub({ role }: { role: 'admin' | 'partner' }) {
  return role === 'admin' ? <AdminSummaryHub /> : <PartnerCodesHub />;
}
