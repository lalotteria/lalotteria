'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Company } from '../../../lib/api';
import CompanyCard from '../../_catalog/CompanyCard';

// Dopo il login: invece di una ruota generica si sceglie con quale azienda giocare
export default function CompanyPicker({ companies, canSpin }: { companies: Company[]; canSpin: boolean }) {
  const flagged = companies.filter((c) => c.is_partner);
  const list = (flagged.length ? flagged : companies).slice(0, 6);
  return (
    <div className="w-full">
      <p className="text-center text-sm mb-5">
        {canSpin ? (
          <span className="text-gold font-semibold">Il tuo giro di oggi è disponibile: scegli con chi giocare.</span>
        ) : (
          <span className="text-muted">Hai già girato oggi. Intanto scopri le aziende: domani puoi giocare con quella che preferisci.</span>
        )}
      </p>
      {list.length === 0 ? (
        <p className="glass rounded-3xl p-8 text-center text-muted">Nessuna azienda disponibile al momento.</p>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {list.map((c, i) => <CompanyCard key={c.id} company={c} index={i} />)}
        </div>
      )}
      <div className="text-center mt-6">
        <Link href="/aziende" className="inline-flex items-center gap-2 rounded-full border border-white/20 hover:border-gold/60 px-6 py-3 font-bold transition">Cerca tra tutte le aziende <ArrowRight size={16} aria-hidden /></Link>
      </div>
    </div>
  );
}
