'use client';

import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AtSign, Globe } from 'lucide-react';
import { Gift } from '../../_catalog/Icons';
import { companyColor, type Company } from '../../../lib/api';
import Modal from './Modal';

function Logo({ company, index, size }: { company: Company; index: number; size: string }) {
  if (company.logo_url) {
    return <img src={company.logo_url} alt={`Logo ${company.name}`} className={`${size} rounded-2xl object-cover bg-white`} />;
  }
  return (
    <div aria-hidden className={`${size} rounded-2xl flex items-center justify-center font-baloo font-bold text-2xl text-white shadow-lg`} style={{ backgroundColor: companyColor(company, index) }}>
      {company.name.charAt(0)}
    </div>
  );
}

const instagramUrl = (handle: string) =>
  handle.startsWith('http') ? handle : `https://instagram.com/${handle.replace(/^@/, '')}`;

export default function Partners({ companies }: { companies: Company[] }) {
  const reduce = useReducedMotion();
  // `selected` resta valorizzato durante l'animazione di uscita: la modale non si svuota mentre sparisce
  const [selected, setSelected] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'info' | 'premi'>('info');
  const company = selected === null ? null : companies[selected];

  const openPartner = (i: number) => {
    setTab('info');
    setSelected(i);
    setOpen(true);
  };

  return (
    <section aria-labelledby="partner-title" className="mt-16">
      <h2 id="partner-title" className="font-baloo font-bold text-3xl md:text-4xl mb-6 tracking-tight">I nostri partner</h2>

      <ul className="flex gap-4 overflow-x-auto snap-x snap-mandatory pt-12 pb-12 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {companies.map((c, i) => (
          <li key={c.id} className="snap-start shrink-0 w-40 sm:w-48">
            <motion.button
              onClick={() => openPartner(i)}
              whileHover={reduce ? undefined : { y: -6, scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="glass w-full h-full rounded-2xl p-6 flex flex-col items-center gap-4 text-center hover:border-gold/50 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            >
              <Logo company={c} index={i} size="w-16 h-16" />
              <span className="font-bold text-sm leading-tight">{c.name}</span>
              <span className="text-xs text-muted">{c.prizes.length} premi</span>
            </motion.button>
          </li>
        ))}
      </ul>

      <Modal open={open && company !== null} onClose={() => setOpen(false)} label={company?.name ?? 'Partner'} className="max-w-md">
        {company && selected !== null && (
          <>
            <div className="flex items-center gap-4 mb-6 pr-8">
              <Logo company={company} index={selected} size="w-16 h-16" />
              <div>
                <h2 className="font-baloo font-bold text-2xl leading-tight">{company.name}</h2>
                {company.partner_tagline && (
                  <p className="text-sm text-gold font-semibold">{company.partner_tagline}</p>
                )}
              </div>
            </div>

            <div role="tablist" aria-label="Sezione partner" className="grid grid-cols-2 gap-1 p-1 rounded-full bg-navy-dark/60 mb-5">
              {(['info', 'premi'] as const).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`py-2 rounded-full text-sm font-bold transition ${tab === t ? 'bg-gold text-navy-dark' : 'text-muted hover:text-white'}`}>
                  {t === 'info' ? 'Info' : `Premi (${company.prizes.length})`}
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={tab} role="tabpanel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="min-h-[8rem]">
                {tab === 'info' ? (
                  <p className="text-muted leading-relaxed">{company.partner_story || company.description || 'Partner ufficiale de La Lotteria.'}</p>
                ) : (
                  <ul className="space-y-2">
                    {company.prizes.map((p) => (
                      <li key={p.id} className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 text-sm">
                        <Gift size={16} className="text-gold shrink-0" /> {p.name}
                      </li>
                    ))}
                  </ul>
                )}
              </motion.div>
            </AnimatePresence>

            {(company.website || company.instagram) && (
              <div className="flex gap-3 mt-6">
                {company.website && (
                  <a href={company.website} target="_blank" rel="noopener noreferrer" className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-orange px-5 py-3 font-bold text-sm btn-glow transition">
                    <Globe size={16} /> Sito web
                  </a>
                )}
                {company.instagram && (
                  <a href={instagramUrl(company.instagram)} target="_blank" rel="noopener noreferrer" className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-5 py-3 font-bold text-sm hover:border-gold/50 transition">
                    <AtSign size={16} /> Instagram
                  </a>
                )}
              </div>
            )}
          </>
        )}
      </Modal>
    </section>
  );
}
