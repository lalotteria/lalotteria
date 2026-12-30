'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Gift, Layers, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { API_URL, type Company } from '../../../lib/api';
import type { CatalogCategory } from '../../../lib/catalog';
import SearchBox from '../../_catalog/SearchBox';
import CategoryIcon from '../../_catalog/CategoryIcon';
import CompanyCard, { CompanyLogo } from '../../_catalog/CompanyCard';
import Countdown from './Countdown';

type Wheel = { id: string; name: string; slug: string; sub_slug: string | null; icon: string | null; parent_id: string; parent_name: string; kind: 'sub' | 'altro'; count: number };
type Status = { can_spin: boolean; next_spin_at: string | null; bonus_spins?: number } | null;

// Home dell'utente: si sceglie la ruota (una per sottocategoria), si cerca un'azienda, si scoprono le aziende in evidenza
export default function UserHome({
  name, status, companies, loadError, onCountdownDone,
}: { name: string; status: Status; companies: Company[] | null; loadError: string | null; onCountdownDone: () => void }) {
  const [categories, setCategories] = useState<CatalogCategory[] | null>(null);
  const [wheels, setWheels] = useState<Wheel[]>([]);
  const [featured, setFeatured] = useState<Company[]>([]);
  const [cat, setCat] = useState<string>('all'); // filtro categoria: evita lo scorrimento infinito

  useEffect(() => {
    fetch(`${API_URL}/categories`).then((r) => r.json()).then((d) => { setCategories(d.categories || []); setWheels(d.wheels || []); }).catch(() => setCategories([]));
    fetch(`${API_URL}/vetrina`).then((r) => r.json()).then((d) => setFeatured(d.companies || [])).catch(() => {});
  }, []);

  // ruote raggruppate per categoria
  const groups = Object.values(wheels.reduce<Record<string, { id: string; name: string; icon: string | null; items: Wheel[] }>>((acc, w) => {
    (acc[w.parent_id] ||= { id: w.parent_id, name: w.parent_name, icon: w.icon, items: [] }).items.push(w);
    return acc;
  }, {}));
  const canSpin = !!status?.can_spin;
  const shownGroups = cat === 'all' ? groups : groups.filter((g) => g.id === cat);
  // aziende con la ruota privata: prima gli sponsor, poi in ordine alfabetico
  const privateWheels = (companies ?? []).filter((c) => c.custom_wheel && c.prizes.length > 0)
    .sort((a, b) => Number(!!b.is_sponsor) - Number(!!a.is_sponsor) || a.name.localeCompare(b.name));

  return (
    <section aria-labelledby="home-title" className="min-w-0">
      <h1 id="home-title" className="font-baloo font-bold text-3xl md:text-5xl tracking-tight mb-2">
        Ciao {name}, <span className="text-gold">scegli la tua ruota!</span>
      </h1>
      <p className="text-muted mb-1">Un giro al giorno in totale. Scegli tra due tipi di ruota.</p>
      <div className="grid sm:grid-cols-2 gap-3 mt-4 text-sm">
        <div className="rounded-2xl border border-gold/30 bg-gold/5 px-4 py-3 flex gap-3">
          <Sparkles size={18} className="text-gold shrink-0 mt-0.5" aria-hidden />
          <p><b className="text-gold">Ruota privata</b><span className="text-muted"> · è di una sola azienda: giri e vinci uno dei suoi premi.</span></p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 flex gap-3">
          <Layers size={18} className="text-orange shrink-0 mt-0.5" aria-hidden />
          <p><b>Ruota di categoria</b><span className="text-muted"> · riunisce le aziende di una categoria: il premio può arrivare da una qualsiasi.</span></p>
        </div>
      </div>

      <div className="mb-8 min-h-[3rem]">
        <AnimatePresence mode="wait">
          {status && !canSpin && status.next_spin_at ? (
            <motion.div key="cd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3">
              <p className="text-sm text-muted mb-2">Hai già girato oggi. Il prossimo giro tra:</p>
              <Countdown until={status.next_spin_at} onDone={onCountdownDone} />
            </motion.div>
          ) : status ? (
            <motion.p key="ok" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 text-sm font-semibold text-gold">
              {(status.bonus_spins ?? 0) > 0 && !canSpin ? '' : 'Il tuo giro di oggi è disponibile: scegli una ruota.'}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>

      {loadError && <p role="alert" className="mb-6 text-sm text-orange">{loadError}</p>}

      <div className="mb-10"><SearchBox companies={companies ?? []} categories={categories ?? []} /></div>

      {privateWheels.length > 0 && (
        <div className="mb-12">
          <h2 className="font-baloo font-bold text-2xl mb-1 flex items-center gap-2"><Sparkles size={22} className="text-gold" aria-hidden /> Ruote private</h2>
          <p className="text-sm text-muted mb-4">Scegli l&apos;azienda e gira la sua ruota: premi certi, solo suoi.</p>
          <ul className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {privateWheels.map((c, i) => (
              <li key={c.id} className="snap-start shrink-0 w-64">
                <Link href={`/gioca/${c.id}/personalizzata`} className="group glass h-full rounded-3xl p-5 flex flex-col gap-4 border-gold/30 hover:border-gold/70 transition">
                  <div className="flex items-center gap-3">
                    <CompanyLogo company={c} index={i} size={52} />
                    <div className="min-w-0">
                      <p className="font-baloo font-bold text-lg leading-tight truncate">{c.name}</p>
                      <p className="text-xs text-muted">{c.prizes.length} {c.prizes.length === 1 ? 'premio' : 'premi'} certi</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 self-start rounded-full bg-gold/15 text-gold text-[11px] font-bold px-2.5 py-1"><Sparkles size={12} aria-hidden /> Ruota privata</span>
                  <span className="mt-auto inline-flex items-center justify-center gap-2 rounded-full bg-orange px-5 py-2.5 text-sm font-bold btn-glow transition group-hover:gap-3">
                    {canSpin ? 'Gira la sua ruota' : 'Apri la sua ruota'} <ArrowRight size={16} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h2 className="font-baloo font-bold text-2xl mb-1 flex items-center gap-2"><Layers size={22} className="text-orange" aria-hidden /> Ruote di categoria</h2>
      <p className="text-sm text-muted mb-4">Il premio arriva da una delle aziende della categoria.</p>
      {groups.length > 1 && (
        <div role="group" aria-label="Filtra per categoria" className="flex gap-2 overflow-x-auto pb-3 mb-3 -mx-4 px-4 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[{ id: 'all', name: 'Tutte' }, ...groups.map((g) => ({ id: g.id, name: g.name }))].map((f) => (
            <button key={f.id} type="button" aria-pressed={cat === f.id} onClick={() => setCat(f.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition border ${cat === f.id ? 'bg-gold text-navy-dark border-gold' : 'border-white/20 text-muted hover:text-white hover:border-gold/50'}`}>{f.name}</button>
          ))}
        </div>
      )}
      {categories === null ? (
        <div className="grid sm:grid-cols-2 gap-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 rounded-3xl bg-white/5 animate-pulse" />)}</div>
      ) : groups.length === 0 ? (
        <p className="glass rounded-3xl p-8 text-center text-muted">Nessuna ruota disponibile al momento.</p>
      ) : (
        <div className="space-y-8">
          {shownGroups.map((g) => (
            <div key={g.id}>
              <h3 className="font-baloo font-bold text-lg mb-3 flex items-center gap-2 text-gold"><CategoryIcon icon={g.icon} size={18} className="text-gold" /> {g.name}</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                {g.items.map((w) => (
                  <div key={w.id} className="glass rounded-3xl p-5 flex flex-col gap-4 hover:border-gold/40 transition">
                    <div className="flex items-center gap-3">
                      <span className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-orange/25 to-gold/15 ring-1 ring-gold/25 flex items-center justify-center"><CategoryIcon icon={w.icon} size={24} className="text-gold" /></span>
                      <div className="min-w-0">
                        <p className="font-baloo font-bold text-xl leading-tight truncate">{w.name}</p>
                        <p className="text-xs text-muted inline-flex items-center gap-1"><Layers size={12} aria-hidden /> Ruota di categoria · {w.count} {w.count === 1 ? 'azienda' : 'aziende'}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <Link href={w.sub_slug ? `/aziende?cat=${w.slug}&sub=${w.sub_slug}` : `/aziende?cat=${w.slug}`} className="text-xs font-semibold text-muted hover:text-gold transition">Vedi le aziende</Link>
                      <Link href={`/gioca/categoria/${w.id}`} className="inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 text-sm font-bold btn-glow transition">
                        {canSpin ? 'Gira la ruota' : 'Apri la ruota'} <ArrowRight size={16} aria-hidden />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {featured.length > 0 && (
        <div className="mt-12">
          <h2 className="font-baloo font-bold text-2xl mb-1 flex items-center gap-2"><Gift size={22} className="text-orange" aria-hidden /> In evidenza</h2>
          <p className="text-sm text-muted mb-4">Aziende che offrono premi in questo periodo.</p>
          <div className="grid sm:grid-cols-2 gap-5">
            {featured.map((c, i) => <CompanyCard key={c.id} company={c} index={i} />)}
          </div>
        </div>
      )}

      <div className="mt-10">
        <Link href="/aziende" className="inline-flex items-center gap-2 rounded-full border border-white/20 hover:border-gold/60 px-6 py-3 font-bold transition">Cerca tra tutte le aziende <ArrowRight size={16} aria-hidden /></Link>
      </div>
    </section>
  );
}
