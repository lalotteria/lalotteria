'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { api } from '../../../../lib/api';

interface Log { id: number; type: 'api_error' | 'admin_action'; user: string | null; meta: { method?: string; path?: string; status?: number; message?: string } | null; created_at: string }

export default function LogsViewer({ onError }: { onError: (e: string | null) => void }) {
  const [kind, setKind] = useState<'all' | 'errors' | 'admin'>('all');
  const [data, setData] = useState<{ errors_24h: number; logs: Log[] } | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      onError(null);
      setData(await api(`/admin/logs?kind=${kind}`));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [kind, onError]);
  useEffect(() => { load(); }, [load]);

  if (!data) return <div className="py-16 flex justify-center text-gold"><Loader2 className="animate-spin" size={32} aria-label="Caricamento" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {([['all', 'Tutto'], ['errors', 'Errori'], ['admin', 'Azioni admin']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)} className={`rounded-full px-3 py-1.5 font-semibold transition ${kind === k ? 'bg-gold text-black' : 'glass text-muted hover:text-white'}`}>{l}</button>
        ))}
        <span className="text-muted ml-2">Errori ultime 24 ore: <b className={data.errors_24h ? 'text-red-400' : 'text-green-400'}>{data.errors_24h}</b></span>
        <button onClick={load} aria-label="Aggiorna" className="ml-auto rounded-full glass p-2 text-muted hover:text-gold transition"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /></button>
      </div>
      <div className="glass rounded-2xl divide-y divide-white/5">
        {data.logs.length === 0 && <p className="p-6 text-sm text-muted">Niente da mostrare. Il registro si riempie da adesso in poi.</p>}
        {data.logs.map((l) => (
          <div key={l.id} className="px-4 py-3 text-sm flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${l.type === 'api_error' ? 'bg-red-500/15 text-red-300' : 'bg-white/10 text-muted'}`}>{l.type === 'api_error' ? `Errore ${l.meta?.status ?? ''}` : 'Azione'}</span>
            <code className="text-xs text-white/80">{l.meta?.method} {l.meta?.path}</code>
            {l.meta?.message && <span className="text-red-300/90">{l.meta.message}</span>}
            <span className="text-xs text-muted ml-auto">{l.user ? `${l.user} · ` : ''}{new Date(l.created_at).toLocaleString('it-IT')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
