'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Loader2, Trophy } from 'lucide-react';
import PageShell from '../../_catalog/PageShell';
import { api, ApiError } from '../../../lib/api';

interface Draw {
  id: string; name: string; prize_name: string; description: string | null; draw_at: string | null;
  status: 'open' | 'done'; tickets: number; participants: number; winner: string | null; drawn_at: string | null; names: string[];
}

export default function DrawPage() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<Draw | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState('');
  const [reveal, setReveal] = useState(false);
  const prev = useRef<'open' | 'done' | null>(null);

  useEffect(() => {
    let stop = false;
    const load = () =>
      api<Draw>(`/draws/${id}`)
        .then((r) => { if (!stop) setD(r); })
        .catch((e) => !stop && setError(e instanceof ApiError && e.status === 404 ? 'Estrazione non trovata.' : (e as Error).message));
    load();
    const t = setInterval(load, 4000);
    return () => { stop = true; clearInterval(t); };
  }, [id]);

  // nomi che scorrono mentre l'estrazione è aperta
  useEffect(() => {
    if (!d || d.status !== 'open' || d.names.length === 0) return;
    const t = setInterval(() => setShown(d.names[Math.floor(Math.random() * d.names.length)]), 90);
    return () => clearInterval(t);
  }, [d]);

  // effetto rivelazione quando l'estrazione passa da aperta a conclusa mentre la pagina è aperta
  useEffect(() => {
    if (!d) return;
    if (prev.current === 'open' && d.status === 'done') {
      setReveal(true);
      import('canvas-confetti').then(({ default: confetti }) => confetti({ particleCount: 220, spread: 110, origin: { y: 0.5 }, disableForReducedMotion: true }));
    }
    prev.current = d.status;
  }, [d]);

  if (error) return <PageShell><div className="max-w-md mx-auto px-7 py-20 text-center"><p className="font-baloo font-bold text-3xl mb-3">{error}</p><Link href="/" className="text-gold underline">Torna alla home</Link></div></PageShell>;
  if (!d) return <PageShell><div className="py-24 flex justify-center text-gold"><Loader2 className="animate-spin" size={36} aria-label="Caricamento" /></div></PageShell>;

  return (
    <PageShell>
      <div className="max-w-2xl mx-auto px-4 md:px-7 py-12 text-center">
        <p className="text-sm uppercase tracking-widest text-muted mb-2">Estrazione finale</p>
        <h1 className="font-baloo font-bold text-4xl md:text-6xl tracking-tight mb-2">{d.prize_name}</h1>
        <p className="text-muted mb-8">{d.name}{d.draw_at ? ` · ${new Date(d.draw_at).toLocaleString('it-IT', { dateStyle: 'long', timeStyle: 'short' })}` : ''}</p>
        {d.description && <p className="mb-8 text-muted">{d.description}</p>}

        {d.status === 'open' ? (
          <div className="glass rounded-3xl p-8">
            <div className="h-16 flex items-center justify-center font-baloo font-bold text-3xl text-gold" aria-live="off">{shown || '🎟️'}</div>
            <p className="mt-4 text-sm text-muted">{d.tickets} biglietti in gioco · {d.participants} partecipanti</p>
            <p className="mt-6 text-sm">Trova un biglietto nella ruota: più biglietti hai, più possibilità hai di vincere.</p>
            <Link href="/aziende" className="inline-block mt-5 rounded-full bg-orange px-6 py-3 font-bold btn-glow transition">Vai a giocare</Link>
          </div>
        ) : (
          <div className={`glass rounded-3xl p-8 border border-gold/40 ${reveal ? 'animate-pulse' : ''}`}>
            <Trophy size={48} className="mx-auto text-gold mb-3" />
            <p className="text-sm uppercase tracking-widest text-muted">Il vincitore è</p>
            <p className="font-baloo font-bold text-5xl text-gold my-2">{d.winner}</p>
            <p className="text-sm text-muted">Estratto tra {d.tickets} biglietti{d.drawn_at ? ` il ${new Date(d.drawn_at).toLocaleDateString('it-IT')}` : ''}.</p>
          </div>
        )}
      </div>
    </PageShell>
  );
}
