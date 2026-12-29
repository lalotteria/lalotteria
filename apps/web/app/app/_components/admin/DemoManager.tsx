'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { api } from '../../../../lib/api';

type Status = { enabled: boolean; seeded: boolean; error?: string };

// Gestione dei dati demo: ricarica (azzera e ricrea) oppure elimina. Tocca solo i dati marcati come demo.
export default function DemoManager({ onError }: { onError: (e: string | null) => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'seed' | 'wipe' | null>(null);

  const resetSpins = async () => {
    setBusy('spins'); setMsg(null); onError(null);
    try {
      const r = await api<{ users: number }>('/demo/reset-spins', { method: 'POST', body: JSON.stringify({ scope: 'demo' }) });
      setMsg(`Giri di oggi azzerati per ${r.users} profili demo: possono girare di nuovo.`);
    } catch (e) { onError((e as Error).message); } finally { setBusy(null); }
  };

  const load = () => api<Status>('/demo/status').then(setStatus).catch((e: Error) => onError(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (kind: 'seed' | 'wipe') => {
    setBusy(kind); setMsg(null); onError(null); setConfirm(null);
    try {
      if (kind === 'seed') {
        const r = await api<{ companies: number; users: number; prizes: number }>('/demo/seed', { method: 'POST' });
        setMsg(`Demo ricaricata: ${r.companies} aziende, ${r.prizes} premi, ${r.users} utenti.`);
      } else {
        const r = await api<{ companies: number; users: number }>('/demo', { method: 'DELETE' });
        setMsg(`Dati demo eliminati (${r.companies} aziende, ${r.users} utenti).`);
      }
      await load();
    } catch (e) { onError((e as Error).message); } finally { setBusy(null); }
  };

  if (!status) return <div className="py-16 flex justify-center text-gold"><Loader2 className="animate-spin" size={32} aria-label="Caricamento" /></div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="font-baloo font-bold text-2xl mb-1">Modalità demo</h2>
        <p className="text-sm text-muted">Dati di esempio (aziende, premi, utenti, vincite) per mostrare la piattaforma. Sono marcati come demo: azzerarli non tocca i dati veri.</p>
      </div>
      {!status.enabled ? (
        <p className="glass rounded-2xl p-5 text-sm text-muted">La demo non è attiva su questo ambiente. Per attivarla imposta <code>DEMO_MODE=true</code> nel file .env dell&apos;API e riavviala.</p>
      ) : (
        <>
          <div className="glass rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
            <p className="text-sm">Stato: <b className={status.seeded ? 'text-green-400' : 'text-muted'}>{status.seeded ? 'dati demo presenti' : 'nessun dato demo'}</b></p>
            <Link href="/demo" className="text-sm font-semibold text-gold hover:underline">Apri la pagina /demo (accesso ai profili)</Link>
          </div>
          <div className="glass rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <p className="font-semibold text-sm">Resetta i giri di oggi</p>
              <p className="text-xs text-muted">Per fare più prove di fila: tutti i profili demo tornano a poter girare la ruota.</p>
            </div>
            <button onClick={resetSpins} disabled={busy !== null || !status.seeded} className="inline-flex items-center gap-2 rounded-full bg-gold text-navy-dark px-5 py-2.5 text-sm font-bold disabled:opacity-50">{busy === 'spins' && <Loader2 size={16} className="animate-spin" />} Resetta i giri</button>
          </div>
          {msg && <p className="rounded-xl border border-gold/30 bg-gold/10 p-4 text-sm text-gold">{msg}</p>}
          <div className="flex flex-wrap gap-3">
            {confirm === 'seed' ? (
              <>
                <span className="text-sm self-center">Azzero e ricreo i dati demo?</span>
                <button onClick={() => run('seed')} className="rounded-full bg-orange px-5 py-2.5 text-sm font-bold btn-glow">Sì, ricarica</button>
                <button onClick={() => setConfirm(null)} className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold">Annulla</button>
              </>
            ) : confirm === 'wipe' ? (
              <>
                <span className="text-sm self-center">Elimino tutti i dati demo?</span>
                <button onClick={() => run('wipe')} className="rounded-full bg-red-500/80 px-5 py-2.5 text-sm font-bold">Sì, elimina</button>
                <button onClick={() => setConfirm(null)} className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold">Annulla</button>
              </>
            ) : (
              <>
                <button onClick={() => setConfirm('seed')} disabled={busy !== null} className="inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 text-sm font-bold btn-glow disabled:opacity-60">{busy === 'seed' && <Loader2 size={16} className="animate-spin" />} {status.seeded ? 'Ricarica i dati demo' : 'Carica i dati demo'}</button>
                {status.seeded && <button onClick={() => setConfirm('wipe')} disabled={busy !== null} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold hover:border-red-400/60 disabled:opacity-60">{busy === 'wipe' && <Loader2 size={16} className="animate-spin" />} Elimina i dati demo</button>}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
