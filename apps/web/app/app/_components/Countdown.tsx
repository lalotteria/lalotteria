'use client';

import { useEffect, useState } from 'react';

const pad = (n: number) => String(n).padStart(2, '0');

// "Prossimo giro tra HH:MM:SS"; chiama onDone quando scade (mezzanotte UTC)
export default function Countdown({ until, onDone }: { until: string; onDone: () => void }) {
  const [left, setLeft] = useState(() => new Date(until).getTime() - Date.now());

  useEffect(() => {
    const target = new Date(until).getTime();
    const tick = () => {
      const ms = target - Date.now();
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(id);
        onDone();
      }
    };
    const id = setInterval(tick, 1000);
    tick();
    return () => clearInterval(id);
  }, [until, onDone]);

  const s = Math.max(0, Math.floor(left / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const label = `${pad(h)}:${pad(m)}:${pad(s % 60)}`;

  return (
    <div className="text-center" role="timer" aria-label={`Prossimo giro tra ${h} ore e ${m} minuti`}>
      <p className="text-sm text-muted mb-1">Prossimo giro tra</p>
      <p className="font-baloo font-bold text-4xl tabular-nums text-gold" aria-hidden>{label}</p>
    </div>
  );
}
