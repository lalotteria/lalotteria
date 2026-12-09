'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Power, CheckCircle2 } from 'lucide-react';
import { API_URL } from '../../lib/api';

// Pulsante "Sveglia il server": sui piani gratuiti l'API si addormenta dopo qualche minuto.
// Controlla all'apertura; se non risponde subito mostra il pulsante, poi riprova finché è pronta.
type State = 'checking' | 'ok' | 'asleep' | 'waking' | 'ready';

const ping = async (ms: number) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${API_URL}/demo/status`, { signal: ctl.signal, cache: 'no-store' });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
};

export default function ApiWake() {
  const local = /localhost|127\.0\.0\.1/.test(API_URL);
  const [state, setState] = useState<State>('checking');
  const [secs, setSecs] = useState(0);
  const wasAsleep = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    if (local) return;
    ping(3000).then((ok) => { if (alive.current) setState(ok ? 'ok' : 'asleep'); });
    return () => { alive.current = false; };
  }, [local]);

  const wake = async () => {
    wasAsleep.current = true;
    setState('waking'); setSecs(0);
    const timer = setInterval(() => setSecs((s) => s + 1), 1000);
    for (let i = 0; i < 24 && alive.current; i++) {
      if (await ping(5000)) {
        clearInterval(timer);
        setState('ready');
        setTimeout(() => window.location.reload(), 1200); // ricarica: ora la demo e i dati compaiono
        return;
      }
    }
    clearInterval(timer);
    if (alive.current) setState('asleep');
  };

  // all'apertura, se l'API dormiva, parte da sola: non serve nemmeno cliccare
  useEffect(() => { if (state === 'asleep' && !wasAsleep.current) void wake(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [state]);

  if (local || state === 'checking' || state === 'ok') return null;
  return (
    <div role="status" aria-live="polite" className="fixed bottom-4 left-4 z-50 max-w-[calc(100vw-2rem)]">
      <div className="glass rounded-2xl border border-gold/30 px-4 py-3 flex items-center gap-3 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.6)]">
        {state === 'ready' ? (
          <><CheckCircle2 size={20} className="text-green-400 shrink-0" /><span className="text-sm font-semibold">Server pronto, ricarico…</span></>
        ) : state === 'waking' ? (
          <><Loader2 size={20} className="animate-spin text-gold shrink-0" /><span className="text-sm"><b>Sto svegliando il server…</b> <span className="text-muted">{secs}s (può servire fino a 1 minuto)</span></span></>
        ) : (
          <>
            <span className="text-sm text-muted">Il server è in pausa.</span>
            <button onClick={wake} className="inline-flex items-center gap-2 rounded-full bg-orange px-4 py-2 text-sm font-bold btn-glow transition"><Power size={16} /> Sveglia il server</button>
          </>
        )}
      </div>
    </div>
  );
}
