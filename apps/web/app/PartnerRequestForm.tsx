'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { API_URL } from '../lib/api';

const inputClass =
  'w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition';

export default function PartnerRequestForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/partner-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(f.entries())),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Qualcosa è andato storto. Riprova.');
      form.reset();
      setDone(true);
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg === 'Failed to fetch' ? 'Server non raggiungibile. Riprova tra poco.' : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="diventa-partner" className="relative py-20 md:py-32">
      <div aria-hidden className="pointer-events-none absolute -z-10 top-0 left-1/2 -translate-x-1/2 rounded-full blur-3xl" style={{ width: 640, height: 640, background: 'radial-gradient(circle, rgba(255,192,28,0.16), transparent 70%)' }} />
      <div className="max-w-6xl mx-auto px-7 grid md:grid-cols-2 gap-12 items-start">
        <motion.div initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
          <h2 className="text-5xl font-bold font-baloo mb-4 tracking-tight">
            Diventa <span className="text-gold">partner</span>
          </h2>
          <p className="text-lg text-muted mb-8">
            Hai un&apos;attività? Offri un premio ai giocatori de La Lotteria e porta nuovi clienti nel tuo locale o nel tuo negozio.
          </p>
          <ul className="space-y-3 text-sm">
            {[
              'Compari tra i partner e hai la tua scheda dedicata',
              'Vedi quante volte i tuoi codici sconto vengono usati',
              'Nessun costo di attivazione: ti ricontattiamo noi',
            ].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-gold shrink-0 mt-0.5" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }} className="glass rounded-2xl p-8">
          {done ? (
            <div className="text-center py-8">
              <CheckCircle2 className="w-12 h-12 text-gold mx-auto mb-4" />
              <h3 className="font-baloo font-bold text-2xl mb-2">Richiesta inviata!</h3>
              <p className="text-muted text-sm mb-6">Ti contatteremo presto all&apos;indirizzo che ci hai indicato.</p>
              <button onClick={() => setDone(false)} className="text-sm text-gold hover:text-orange transition">
                Invia un&apos;altra richiesta
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <input name="company_name" placeholder="Nome dell'attività *" required maxLength={120} className={inputClass} />
              <div className="grid sm:grid-cols-2 gap-4">
                <input name="contact_name" placeholder="Il tuo nome *" required maxLength={120} autoComplete="name" className={inputClass} />
                <input name="contact_email" type="email" placeholder="Email *" required maxLength={200} autoComplete="email" className={inputClass} />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <input name="phone" type="tel" placeholder="Telefono (facoltativo)" maxLength={40} autoComplete="tel" className={inputClass} />
                <input name="website" placeholder="Sito o Instagram (facoltativo)" maxLength={200} className={inputClass} />
              </div>
              <textarea name="message" rows={3} placeholder="Raccontaci della tua attività e del premio che vorresti offrire (facoltativo)" maxLength={1000} className={inputClass} />
              {/* honeypot anti-bot: invisibile alle persone */}
              <input name="hp" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
              <label className="flex items-start gap-3 text-xs text-muted leading-relaxed cursor-pointer">
                <input type="checkbox" name="privacy" required className="mt-0.5 h-4 w-4 shrink-0 accent-orange" />
                <span>Ho letto l&apos;<Link href="/privacy" target="_blank" className="text-gold hover:underline">Informativa privacy</Link> e acconsento a essere ricontattato per la partnership. <b className="text-white/80">(obbligatorio)</b></span>
              </label>
              {error && <p role="alert" className="text-sm text-orange">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-gold to-orange text-navy-dark font-bold py-3 rounded-xl hover:shadow-lg hover:shadow-gold/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Invia richiesta
              </button>
              <p className="text-xs text-muted text-center">Useremo i tuoi dati solo per ricontattarti riguardo alla partnership.</p>
            </form>
          )}
        </motion.div>
      </div>
    </section>
  );
}
