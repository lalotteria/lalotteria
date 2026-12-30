'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { api, type Company } from '../../lib/api';
import { categoryLabel, companyMatches, track, type CatalogCategory } from '../../lib/catalog';
import PageShell from '../_catalog/PageShell';
import CompanyCard from '../_catalog/CompanyCard';
import CategoryIcon from '../_catalog/CategoryIcon';

function Catalog() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get('q') ?? '';
  const catSlug = params.get('cat') ?? '';
  const subSlug = params.get('sub') ?? '';

  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState(q);

  useEffect(() => {
    Promise.all([
      api<{ companies: Company[] }>('/companies'),
      api<{ categories: CatalogCategory[] }>('/categories').catch(() => ({ categories: [] as CatalogCategory[] })),
    ])
      .then(([c, k]) => { setCompanies(c.companies); setCategories(k.categories); })
      .catch((e) => setError((e as Error).message));
  }, []);

  const setParam = (patch: Record<string, string | null>) => {
    // si parte dall'indirizzo di adesso (non da una copia vecchia): niente filtri sovrascritti da una digitazione in ritardo
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v); else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `/aziende?${qs}` : '/aziende', { scroll: false });
  };

  // ricerca live: aggiorna l'URL dopo una breve pausa e traccia la ricerca
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPushed = useRef(q);
  const stopTyping = () => { if (typingTimer.current) { clearTimeout(typingTimer.current); typingTimer.current = null; } };
  // se l'indirizzo cambia da fuori (indietro/avanti, ricerca dall'intestazione) il campo lo segue
  useEffect(() => { if (q !== lastPushed.current) { lastPushed.current = q; setText(q); } }, [q]);
  useEffect(() => stopTyping, []);
  const clearSearch = () => { stopTyping(); lastPushed.current = ''; setText(''); setParam({ q: null }); };
  const onType = (value: string) => {
    setText(value);
    stopTyping();
    typingTimer.current = setTimeout(() => {
      lastPushed.current = value.trim();
      setParam({ q: value.trim() || null });
      if (value.trim().length >= 2) track('search', undefined, { q: value.trim().slice(0, 80) });
    }, 350);
  };

  const activeCat = categories.find((c) => c.slug === catSlug) ?? null;
  const activeSub = activeCat?.children?.find((s) => s.slug === subSlug) ?? null;
  const trackedCat = useRef('');
  useEffect(() => {
    if (activeCat && trackedCat.current !== activeCat.slug) {
      trackedCat.current = activeCat.slug;
      track('category_view', undefined, { category: activeCat.slug });
    }
  }, [activeCat]);

  const results = useMemo(() => {
    if (!companies) return [];
    return companies.filter((c) => {
      if (activeCat && c.category_id !== activeCat.id) return false;
      if (activeSub && c.subcategory_id !== activeSub.id) return false;
      return companyMatches(c, q, categories);
    });
  }, [companies, categories, q, activeCat, activeSub]);

  const chip = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap transition ${active ? 'bg-gold text-navy-dark border-gold' : 'border-white/15 text-white hover:border-gold/60'}`;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-7 py-8 md:py-12">
      <h1 className="font-baloo font-bold text-4xl md:text-5xl tracking-tight mb-2">
        {activeSub ? activeSub.name : activeCat ? activeCat.name : 'Tutte le aziende'}
      </h1>
      <p className="text-muted mb-8">Scegli un&apos;azienda, scopri il premio e gira la ruota.</p>

      <div className="relative max-w-2xl mb-6">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-gold" size={20} aria-hidden />
        <input
          type="search"
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder="Cerca per nome, categoria o premio…"
          aria-label="Cerca un'azienda"
          className="w-full rounded-full bg-navy-dark/70 backdrop-blur-xl border border-white/15 focus:border-gold/70 outline-none pl-13 pr-12 py-4 placeholder:text-muted/70 transition"
          style={{ paddingLeft: '3.25rem' }}
        />
        {text && (
          <button aria-label="Cancella ricerca" onClick={clearSearch} className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-muted hover:text-white hover:bg-white/10 transition"><X size={18} /></button>
        )}
      </div>

      {categories.length > 0 && (
        <div className="mb-3 -mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button onClick={() => setParam({ cat: null, sub: null })} className={chip(!activeCat)}>Tutte</button>
          {categories.map((c) => (
            <button key={c.id} onClick={() => setParam({ cat: c.slug, sub: null })} className={chip(activeCat?.id === c.id)}>
              <CategoryIcon icon={c.icon} slug={c.slug} size={16} /> {c.name}
            </button>
          ))}
        </div>
      )}
      {activeCat && (activeCat.children?.length ?? 0) > 0 && (
        <div className="mb-6 -mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button onClick={() => setParam({ sub: null })} className={chip(!activeSub)}>Tutte le sottocategorie</button>
          {activeCat.children!.map((s) => (
            <button key={s.id} onClick={() => setParam({ sub: s.slug })} className={chip(activeSub?.id === s.id)}>{s.name}</button>
          ))}
        </div>
      )}

      {error ? (
        <div className="glass rounded-3xl p-8 text-center max-w-md mx-auto mt-10">
          <p className="font-bold mb-2">Impossibile caricare le aziende</p>
          <p className="text-sm text-muted mb-5">{error}</p>
          <button onClick={() => window.location.reload()} className="rounded-full bg-orange px-6 py-2.5 font-bold btn-glow transition">Riprova</button>
        </div>
      ) : companies === null ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mt-6">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-72 rounded-3xl bg-white/5 animate-pulse" />)}
        </div>
      ) : results.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center max-w-md mx-auto mt-10">
          <p className="font-baloo font-bold text-2xl mb-2">Nessuna azienda trovata</p>
          <p className="text-sm text-muted mb-5">Prova con un altro nome o torna a tutte le aziende.</p>
          <button onClick={() => { stopTyping(); lastPushed.current = ''; setText(''); router.replace('/aziende'); }} className="rounded-full bg-orange px-6 py-2.5 font-bold btn-glow transition">Mostra tutte</button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted mb-4">{results.length} {results.length === 1 ? 'azienda disponibile' : 'aziende disponibili'}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {results.map((c, i) => <CompanyCard key={c.id} company={c} index={i} categoryName={categoryLabel(c, categories)} />)}
          </div>
        </>
      )}
    </div>
  );
}

export default function AziendePage() {
  return (
    <PageShell>
      <Suspense fallback={<div className="max-w-7xl mx-auto px-7 py-12 text-muted">Caricamento…</div>}>
        <Catalog />
      </Suspense>
    </PageShell>
  );
}
