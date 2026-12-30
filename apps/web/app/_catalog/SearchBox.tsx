'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Store } from 'lucide-react';
import { Tag } from './Icons';
import type { Company } from '../../lib/api';
import { companyMatches, norm, type CatalogCategory } from '../../lib/catalog';

export default function SearchBox({ companies, categories, autoFocus = false }: { companies: Company[]; categories: CatalogCategory[]; autoFocus?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  const { matchedCompanies, matchedCats } = useMemo(() => {
    const needle = norm(q);
    if (!needle) return { matchedCompanies: [] as Company[], matchedCats: [] as CatalogCategory[] };
    return {
      matchedCompanies: companies.filter((c) => companyMatches(c, q, categories)).slice(0, 5),
      matchedCats: categories.flatMap((t) => [t, ...(t.children ?? [])]).filter((t) => norm(t.name).includes(needle)).slice(0, 3),
    };
  }, [q, companies, categories]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    if (q.trim()) router.push(`/aziende?q=${encodeURIComponent(q.trim())}`);
    else router.push('/aziende');
  };

  return (
    <div ref={box} className="relative w-full max-w-2xl">
      <form onSubmit={submit} role="search" className="relative">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-gold" size={22} aria-hidden />
        <input
          type="search"
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          placeholder="Cerca un'azienda… (es. Nike, pizzeria, palestra)"
          aria-label="Cerca un'azienda"
          className="w-full rounded-full bg-navy-dark/70 backdrop-blur-xl border border-white/15 focus:border-gold/70 outline-none pl-14 pr-32 py-4 md:py-5 text-base md:text-lg placeholder:text-muted/70 transition shadow-[0_10px_40px_-15px_rgba(0,0,0,0.6)]"
        />
        <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-orange px-5 py-2.5 md:py-3 font-bold btn-glow transition">Cerca</button>
      </form>

      {open && q.trim() && (
        <div className="absolute z-30 mt-2 w-full rounded-3xl border border-white/10 p-2 shadow-2xl text-left" style={{ background: 'rgba(10, 21, 64, 0.97)' }}>
          {matchedCompanies.length === 0 && matchedCats.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted">Nessun risultato per “{q.trim()}”.</p>
          )}
          {matchedCompanies.map((c) => (
            <Link key={c.id} href={`/azienda/${c.id}`} className="flex items-center gap-3 rounded-2xl px-4 py-3 hover:bg-white/10 transition">
              <Store size={18} className="text-gold shrink-0" aria-hidden />
              <span className="font-semibold">{c.name}</span>
            </Link>
          ))}
          {matchedCats.map((t) => (
            <Link key={t.id} href={`/aziende?cat=${t.parent_id ? categories.find((p) => p.id === t.parent_id)?.slug : t.slug}${t.parent_id ? `&sub=${t.slug}` : ''}`} className="flex items-center gap-3 rounded-2xl px-4 py-3 hover:bg-white/10 transition">
              <Tag size={18} className="text-orange shrink-0" aria-hidden />
              <span>Categoria <span className="font-semibold">{t.name}</span></span>
            </Link>
          ))}
          <Link href={`/aziende?q=${encodeURIComponent(q.trim())}`} className="block rounded-2xl px-4 py-3 text-sm font-bold text-gold hover:bg-white/10 transition">
            Vedi tutti i risultati →
          </Link>
        </div>
      )}
    </div>
  );
}
