'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, AtSign, Sparkles, Clock, ExternalLink, Gift, Globe, MapPin, MessageCircle, Phone } from 'lucide-react';
import { api, ApiError, companyColor, getToken, type CategoryRef, type Company } from '../../../lib/api';
import { track } from '../../../lib/catalog';
import PageShell from '../../_catalog/PageShell';
import { CompanyLogo } from '../../_catalog/CompanyCard';

type FullCompany = Company & { category: CategoryRef | null; subcategory: CategoryRef | null };

const igUrl = (v: string) => (v.startsWith('http') ? v : `https://instagram.com/${v.replace(/^@/, '')}`);
const socialUrl = (v: string, base: string) => (v.startsWith('http') ? v : `${base}${v.replace(/^@/, '')}`);
const webUrl = (v: string) => (v.startsWith('http') ? v : `https://${v}`);

export default function CompanyPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [company, setCompany] = useState<FullCompany | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ company: FullCompany }>(`/companies/${id}`)
      .then((d) => { setCompany(d.company); track('company_view', d.company.id); })
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? 'Azienda non trovata.' : (e as Error).message));
  }, [id]);

  const play = () => {
    if (!company) return;
    track('play_click', company.id);
    const wheelRef = company.subcategory ?? company.category;
    const target = wheelRef ? `/gioca/categoria/${wheelRef.id}` : `/gioca/${company.id}`;
    if (getToken()) router.push(target);
    else router.push(`/?auth=register&next=${encodeURIComponent(target)}`);
  };

  const playCustom = () => {
    if (!company) return;
    track('play_click', company.id);
    const target = `/gioca/${company.id}/personalizzata`;
    if (getToken()) router.push(target);
    else router.push(`/?auth=register&next=${encodeURIComponent(target)}`);
  };

  if (error) {
    return (
      <PageShell>
        <div className="max-w-md mx-auto px-7 py-20 text-center">
          <p className="font-baloo font-bold text-3xl mb-3">{error}</p>
          <Link href="/aziende" className="inline-block rounded-full bg-orange px-6 py-3 font-bold btn-glow transition">Vedi tutte le aziende</Link>
        </div>
      </PageShell>
    );
  }

  if (!company) {
    return (
      <PageShell>
        <div className="max-w-5xl mx-auto px-4 md:px-7 py-10 space-y-6">
          <div className="h-56 rounded-3xl bg-white/5 animate-pulse" />
          <div className="h-40 rounded-3xl bg-white/5 animate-pulse" />
        </div>
      </PageShell>
    );
  }

  const color = companyColor(company, 0);
  const canPlay = company.prizes.length > 0;
  const wheelName = company.subcategory?.name ?? (company.category ? (company.category.name + ' · Altro') : null);

  return (
    <PageShell>
      <div className="max-w-5xl mx-auto px-4 md:px-7 py-8 md:py-12">
        <Link href="/aziende" className="inline-flex items-center gap-2 text-sm text-muted hover:text-gold transition mb-5"><ArrowLeft size={16} aria-hidden /> Tutte le aziende</Link>

        <div className="glass rounded-3xl overflow-hidden mb-8">
          <div className="h-40 md:h-56" style={{ background: company.cover_url ? `center / cover no-repeat url(${company.cover_url})` : `linear-gradient(135deg, ${color}66, ${color}11)` }} />
          <div className="px-6 md:px-10 pb-8 -mt-10 md:-mt-12">
            <div className="ring-4 ring-navy rounded-2xl w-fit mb-4"><CompanyLogo company={company} size={88} /></div>
            <div className="flex flex-wrap gap-2 mb-3">
              {company.category && <Link href={`/aziende?cat=${company.category.slug}`} className="rounded-full border border-gold/40 text-gold text-xs font-semibold px-3 py-1 hover:bg-gold/10 transition">{company.category.name}</Link>}
              {company.subcategory && <Link href={`/aziende?cat=${company.category?.slug ?? ''}&sub=${company.subcategory.slug}`} className="rounded-full border border-white/20 text-xs font-semibold px-3 py-1 hover:bg-white/10 transition">{company.subcategory.name}</Link>}
              {company.city && <span className="inline-flex items-center gap-1 text-xs text-muted px-2 py-1"><MapPin size={13} aria-hidden /> {company.city}</span>}
            </div>
            <h1 className="font-baloo font-bold text-4xl md:text-5xl tracking-tight mb-2">{company.name}</h1>
            {company.partner_tagline && <p className="text-lg text-gold mb-3">{company.partner_tagline}</p>}
            {company.description && <p className="text-muted leading-relaxed max-w-3xl">{company.description}</p>}
          </div>
        </div>

        <div className="grid md:grid-cols-[1fr_340px] gap-8 items-start">
          <div className="space-y-8">
            {company.partner_story && (
              <section className="glass rounded-3xl p-6 md:p-8">
                <h2 className="font-baloo font-bold text-2xl mb-3">Scopri {company.name}</h2>
                <p className="text-muted leading-relaxed whitespace-pre-line">{company.partner_story}</p>
              </section>
            )}

            <section className="glass rounded-3xl p-6 md:p-8">
              <h2 className="font-baloo font-bold text-2xl mb-4 flex items-center gap-2"><Gift className="text-orange" size={22} aria-hidden /> I premi di {company.name}</h2>
              <p className="text-sm text-muted mb-4">{company.custom_wheel ? `Li puoi vincere girando la ruota personalizzata di ${company.name}, oppure la ruota${wheelName ? ` ${wheelName}` : ' generale'}.` : `Li puoi vincere girando la ruota${wheelName ? ` ${wheelName}` : ''}.`} Ogni giro vince un premio: quale dipende dalla fortuna e dalle scorte disponibili.</p>
              {canPlay ? (
                <ul className="grid sm:grid-cols-2 gap-3">
                  {company.prizes.map((p) => (
                    <li key={p.id} className="rounded-2xl bg-white/5 px-4 py-3 font-semibold">{p.name}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted text-sm">Al momento questa azienda non ha premi attivi.</p>
              )}
            </section>

            {(company.address || company.phone || company.opening_hours) && (
              <section className="glass rounded-3xl p-6 md:p-8">
                <h2 className="font-baloo font-bold text-2xl mb-4">Dove trovarci</h2>
                <ul className="space-y-3 text-sm">
                  {(company.address || company.city) && (
                    <li className="flex items-start gap-3"><MapPin size={18} className="text-gold mt-0.5 shrink-0" aria-hidden /><span>{[company.address, [company.postal_code, company.city].filter(Boolean).join(' '), company.province && `(${company.province})`].filter(Boolean).join(', ')}</span></li>
                  )}
                  {company.phone && <li className="flex items-start gap-3"><Phone size={18} className="text-gold mt-0.5 shrink-0" aria-hidden /><a href={`tel:${company.phone.replace(/\s/g, '')}`} className="hover:text-gold transition">{company.phone}</a></li>}
                  {company.whatsapp && <li className="flex items-start gap-3"><MessageCircle size={18} className="text-gold mt-0.5 shrink-0" aria-hidden /><a href={`https://wa.me/${company.whatsapp.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" className="hover:text-gold transition">WhatsApp {company.whatsapp}</a></li>}
                  {company.opening_hours && <li className="flex items-start gap-3"><Clock size={18} className="text-gold mt-0.5 shrink-0" aria-hidden /><span className="whitespace-pre-line text-muted">{company.opening_hours}</span></li>}
                </ul>
              </section>
            )}

            {(company.website || company.instagram || company.facebook || company.tiktok) && (
              <section className="flex flex-wrap gap-3">
                {company.website && (
                  <a href={webUrl(company.website)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full glass px-5 py-3 font-semibold hover:border-gold/50 transition"><Globe size={18} aria-hidden /> Sito web <ExternalLink size={14} className="text-muted" aria-hidden /></a>
                )}
                {company.instagram && (
                  <a href={igUrl(company.instagram)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full glass px-5 py-3 font-semibold hover:border-gold/50 transition"><AtSign size={18} aria-hidden /> Instagram <ExternalLink size={14} className="text-muted" aria-hidden /></a>
                )}
                {company.facebook && (
                  <a href={socialUrl(company.facebook, 'https://facebook.com/')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full glass px-5 py-3 font-semibold hover:border-gold/50 transition">Facebook <ExternalLink size={14} className="text-muted" aria-hidden /></a>
                )}
                {company.tiktok && (
                  <a href={socialUrl(company.tiktok, 'https://tiktok.com/@')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full glass px-5 py-3 font-semibold hover:border-gold/50 transition">TikTok <ExternalLink size={14} className="text-muted" aria-hidden /></a>
                )}
              </section>
            )}
          </div>

          <aside className="md:sticky md:top-24 space-y-4">
            {company.custom_wheel && (
              <div className="rounded-3xl p-6 md:p-8 text-center border border-gold/50 bg-gradient-to-br from-gold/15 to-orange/10">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-gold mb-2"><Sparkles size={14} aria-hidden /> Ruota personalizzata</p>
                <p className="font-baloo font-bold text-2xl mb-2">La ruota di {company.name}</p>
                <p className="text-sm text-muted mb-5">Gira solo la sua ruota: vinci uno dei suoi premi, scelto tra quelli qui accanto.</p>
                <button
                  onClick={playCustom}
                  disabled={!canPlay}
                  className="w-full rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-baloo font-bold text-xl py-4 shadow-[0_10px_40px_-10px_rgba(251,98,31,0.8)] hover:scale-[1.03] active:scale-95 transition disabled:opacity-40 disabled:pointer-events-none"
                >
                  GIRA LA SUA RUOTA
                </button>
              </div>
            )}
            <div className="glass rounded-3xl p-6 md:p-8 text-center">
              <p className="font-baloo font-bold text-2xl mb-2">{wheelName ? `Ruota ${wheelName}` : 'Gira la ruota'}</p>
              <p className="text-sm text-muted mb-5">{company.name} è una delle aziende di questa ruota: il premio può arrivare da una qualsiasi di esse.</p>
              <button
                onClick={play}
                disabled={!canPlay}
                className="w-full rounded-full bg-gradient-to-r from-orange to-gold text-navy-dark font-baloo font-bold text-xl py-4 shadow-[0_10px_40px_-10px_rgba(251,98,31,0.8)] hover:scale-[1.03] active:scale-95 transition disabled:opacity-40 disabled:pointer-events-none"
              >
                GIRA LA RUOTA
              </button>
              <p className="text-xs text-muted mt-4">Gratis. Per giocare serve un account: ti chiediamo di accedere solo adesso.</p>
            </div>
          </aside>
        </div>
      </div>
    </PageShell>
  );
}
