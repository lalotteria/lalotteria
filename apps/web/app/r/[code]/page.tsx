'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { track } from '../../../lib/catalog';

// Link di invito: salva il codice e porta all'iscrizione
export default function ReferralLanding() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();

  useEffect(() => {
    const clean = String(code || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 20);
    try {
      if (clean) localStorage.setItem('ref', clean);
    } catch { /* ignora */ }
    track('visit', undefined, { ref: clean || undefined });
    router.replace(localStorage.getItem('token') ? '/aziende' : '/?auth=register');
  }, [code, router]);

  return (
    <div className="min-h-screen bg-royal-deep flex items-center justify-center text-gold">
      <Loader2 className="animate-spin" size={36} aria-label="Caricamento" />
    </div>
  );
}
