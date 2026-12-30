'use client';

import Link from 'next/link';
import { ArrowRight, Gift, Sparkles } from 'lucide-react';
import { companyColor, type Company } from '../../lib/api';

export function CompanyLogo({ company, index = 0, size = 56 }: { company: Company; index?: number; size?: number }) {
  const color = companyColor(company, index);
  return company.logo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={company.logo_url} alt={company.name} width={size} height={size} className="rounded-2xl object-cover bg-white" style={{ width: size, height: size }} />
  ) : (
    <div className="rounded-2xl flex items-center justify-center text-white font-baloo font-bold" style={{ width: size, height: size, backgroundColor: color, fontSize: size * 0.45 }}>
      {company.name.charAt(0).toUpperCase()}
    </div>
  );
}

export default function CompanyCard({ company, index = 0, categoryName }: { company: Company; index?: number; categoryName?: string | null }) {
  const color = companyColor(company, index);
  return (
    <Link
      href={`/azienda/${company.id}`}
      className="group glass rounded-3xl overflow-hidden flex flex-col h-full transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_50px_-15px_rgba(255,192,28,0.35)]"
    >
      <div
        className="relative h-28"
        style={{
          background: company.cover_url
            ? `center / cover no-repeat url(${company.cover_url})`
            : `linear-gradient(135deg, ${color}55, ${color}11)`,
        }}
      >
        {company.custom_wheel && <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-navy/85 text-gold text-[11px] font-bold px-2.5 py-1 backdrop-blur-sm"><Sparkles size={12} aria-hidden /> Ruota tutta sua</span>}
        <div className="absolute -bottom-7 left-5 ring-4 ring-navy rounded-2xl">
          <CompanyLogo company={company} index={index} />
        </div>
      </div>
      <div className="pt-10 px-5 pb-5 flex flex-col flex-1">
        {categoryName && <p className="text-xs font-semibold uppercase tracking-wider text-gold mb-1">{categoryName}</p>}
        <h3 className="font-baloo font-bold text-xl leading-tight mb-2">{company.name}</h3>
        <p className="text-sm text-muted line-clamp-2 mb-4">
          {company.partner_tagline || company.description || 'Scopri i premi in palio con questa azienda.'}
        </p>
        <div className="mt-auto flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <Gift size={14} className="text-orange" aria-hidden />
            {company.prizes.length} {company.prizes.length === 1 ? 'premio' : 'premi'} in palio
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange px-4 py-2 text-sm font-bold btn-glow transition group-hover:gap-2.5">
            Gioca <ArrowRight size={16} aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
