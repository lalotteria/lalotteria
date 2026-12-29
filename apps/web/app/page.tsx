'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PartnerRequestForm from './PartnerRequestForm';
import PublicHeader from './_catalog/PublicHeader';
import SearchBox from './_catalog/SearchBox';
import CompanyCard from './_catalog/CompanyCard';
import CategoryIcon from './_catalog/CategoryIcon';
import { ChevronLeft, ChevronRight, ChevronDown, Eye, EyeOff, Loader2, Zap, ShieldCheck, Shield, Briefcase, Store, User, Users, Trophy, Handshake, Star, ArrowRight, Gift } from 'lucide-react';
import {
  motion,
  AnimatePresence,
  animate,
  useInView,
  useReducedMotion,
  type Variants,
} from 'framer-motion';
import { API_URL, type Company } from '../lib/api';
import { categoryLabel, type CatalogCategory } from '../lib/catalog';

const ease = [0.22, 1, 0.36, 1] as const;

// Passo OTP predisposto: attivalo quando il backend espone /auth/verify-otp
const OTP_ENABLED = false;
type AuthSession = { token: string; user: { nome: string } };

// SCROLL REVEAL
function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.8, delay, ease }}
    >
      {children}
    </motion.div>
  );
}

const staggerParent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.12 } } };
const staggerChild: Variants = {
  hidden: { opacity: 0, y: 40, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.7, ease } },
};

function Stagger({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={staggerParent}
      initial={reduce ? 'show' : 'hidden'}
      whileInView="show"
      viewport={{ once: true, margin: '-80px' }}
    >
      {children}
    </motion.div>
  );
}

function Item({ children, className }: { children: React.ReactNode; className?: string }) {
  return <motion.div className={className} variants={staggerChild}>{children}</motion.div>;
}

// COUNTER: parte solo quando entra in vista
function Counter({ target }: { target: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    if (reduce) {
      el.textContent = target.toLocaleString('it-IT');
      return;
    }
    const controls = animate(0, target, {
      duration: 2,
      ease: 'easeOut',
      onUpdate: (v) => { el.textContent = Math.floor(v).toLocaleString('it-IT'); },
    });
    return () => controls.stop();
  }, [inView, target, reduce]);
  return <span ref={ref}>0</span>;
}

export default function Home() {
  const router = useRouter();
  const [isRegistered, setIsRegistered] = useState(false);
  const nextPath = useRef<string | null>(null);
  const [currentUser, setCurrentUser] = useState<{ nome: string } | null>(null);
  const [showSignup, setShowSignup] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const reduceMotion = useReducedMotion();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authStep, setAuthStep] = useState<'form' | 'otp'>('form');
  const [pendingSession, setPendingSession] = useState<AuthSession | null>(null);
  const [demoOn, setDemoOn] = useState(false);
  const [demoBusy, setDemoBusy] = useState<string | null>(null);
  useEffect(() => {
    fetch(`${API_URL}/demo/status`).then((r) => r.json()).then((d) => setDemoOn(!!(d.enabled && d.seeded))).catch(() => {});
  }, []);
  const demoLogin = async (profile: string) => {
    setDemoBusy(profile); setAuthError(null);
    try {
      const r = await fetch(`${API_URL}/demo/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Accesso demo non riuscito');
      localStorage.setItem('demo', '1');
      completeAuth({ token: d.token, user: d.user });
    } catch (err) {
      setAuthError((err as Error).message === 'Failed to fetch' ? 'Server non raggiungibile. Riprova tra poco.' : (err as Error).message);
    } finally { setDemoBusy(null); }
  };

  // PERSIST LOGIN (+ /app rimanda qui con ?auth=login se la sessione manca o è scaduta)
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const auth = qs.get('auth');
    if (auth === 'login' || auth === 'register') {
      const next = qs.get('next');
      nextPath.current = next && next.startsWith('/') && !next.startsWith('//') ? next : null;
      setAuthMode(auth);
      setShowSignup(true);
      if (qs.get('expired') === '1') setAuthError('Sessione scaduta, accedi di nuovo.');
      window.history.replaceState(null, '', '/');
    }
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');
    // Già loggato: la landing non serve, si va dritti all'area utente (salvo link di login/registrazione)
    if (token && user && auth !== 'login' && auth !== 'register') {
      router.replace('/app');
      return;
    }
    if (token && user) {
      try {
        setCurrentUser(JSON.parse(user));
        setIsRegistered(true);
      } catch {
        localStorage.removeItem('user');
      }
    }
  }, []);

  const closeAuth = useCallback(() => {
    setShowSignup(false);
    setAuthError(null);
    setShowPassword(false);
    setAuthMode('register');
    setAuthStep('form');
    setPendingSession(null);
  }, []);

  const completeAuth = (session: AuthSession) => {
    localStorage.setItem('token', session.token);
    localStorage.setItem('user', JSON.stringify(session.user));
    setCurrentUser(session.user);
    setIsRegistered(true);
    closeAuth();
    router.push(nextPath.current || '/app');
  };

  const handleOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSession) return;
    const code = new FormData(e.currentTarget as HTMLFormElement).get('otp') as string;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pendingSession.token}` },
        body: JSON.stringify({ code }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      completeAuth(pendingSession);
    } catch (err) {
      setAuthError((err as Error).message || 'Codice non valido. Riprova.');
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    if (!showSignup) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAuth(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSignup, closeAuth]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const formData = new FormData(form);
    const nome = authMode === 'register' ? (formData.get('nome') as string) : 'Utente';
    const cognome = ((formData.get('cognome') as string) || '').trim();
    const phone = ((formData.get('phone') as string) || '').trim();
    const marketing = formData.get('marketing') === 'on';
    const partnerContact = formData.get('partner_contact') === 'on';
    const city = ((formData.get('city') as string) || '').trim();
    const birthDate = ((formData.get('birth_date') as string) || '').trim();
    let ref = '';
    try { ref = localStorage.getItem('ref') || ''; } catch { /* ignora */ }
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'register' ? '/auth/signup' : '/auth/login';
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(authMode === 'register' && { nome, ...(cognome && { cognome }), ...(phone && { phone }), ...(city && { city }), ...(birthDate && { birth_date: birthDate }), marketing_consent: marketing, partner_contact_consent: partnerContact, ...(ref && { ref }) }) }),
      });

      const data = await response.json();
      if (!response.ok) {
        const detail = Array.isArray(data.details) ? data.details.map((d: string) => d.replace(/^[\w.]+:\s*/, '')).join(' · ') : '';
        throw new Error(detail || data.error);
      }

      if (authMode === 'register') { try { localStorage.removeItem('ref'); } catch { /* ignora */ } }
      form.reset();
      if (OTP_ENABLED && authMode === 'register') {
        setPendingSession({ token: data.token, user: data.user });
        setAuthStep('otp');
      } else {
        completeAuth({ token: data.token, user: data.user });
      }
    } catch (err) {
      const msg = (err as Error).message;
      setAuthError(msg === 'Failed to fetch' ? 'Server non raggiungibile. Riprova tra poco.' : msg || 'Qualcosa è andato storto. Riprova.');
    } finally {
      setAuthLoading(false);
    }
  };

  const [stats, setStats] = useState<{ users: number; prizes_won: number; partners: number } | null>(null);
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  useEffect(() => {
    fetch(`${API_URL}/stats`).then((r) => r.json()).then(setStats).catch(() => {});
    fetch(`${API_URL}/companies`).then((r) => r.json()).then((d) => setCompanies(d.companies || [])).catch(() => setCompanies([]));
    fetch(`${API_URL}/categories`).then((r) => r.json()).then((d) => setCategories(d.categories || [])).catch(() => {});
  }, []);
  const [activeCatId, setActiveCatId] = useState<string | null>(null);
  const categoriesWithCompanies = categories.filter((c) => c.count > 0);
  const activeCat = categoriesWithCompanies.find((c) => c.id === activeCatId) ?? categoriesWithCompanies[0] ?? null;
  const activeSubs = activeCat
    ? [
        ...(activeCat.children ?? []).filter((s) => s.count > 0).map((s) => ({ key: s.id, name: s.name, count: s.count, href: `/aziende?cat=${activeCat.slug}&sub=${s.slug}` })),
        ...((activeCat.other_count ?? 0) > 0 ? [{ key: `altro-${activeCat.id}`, name: (activeCat.children ?? []).length ? 'Altro' : activeCat.name, count: activeCat.other_count ?? 0, href: `/aziende?cat=${activeCat.slug}` }] : []),
      ]
    : [];
  // "I premi più attesi": solo premi veri inseriti dall'admin (nome azienda + nome premio)
  const topPrizes = (companies ?? [])
    .filter((c) => (c.prizes || []).length > 0)
    .map((c) => ({ highlight: c.name, label: c.prizes[0].name }))
    .slice(0, 5);
  const [vetrinaList, setVetrinaList] = useState<Company[] | null>(null);
  useEffect(() => {
    fetch(`${API_URL}/vetrina`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setVetrinaList(d.companies || []))
      .catch(() => setVetrinaList(null));
  }, []);
  // /vetrina (slot programmati); se non disponibile, vecchia logica
  const vetrina = (() => {
    if (vetrinaList && vetrinaList.length) return vetrinaList;
    const list = companies ?? [];
    const flagged = list.filter((c) => c.is_partner);
    return (flagged.length ? flagged : list).slice(0, 4);
  })();

  const infoBoxes = [
    { Icon: Gift, title: 'Totalmente Gratis', desc: 'Un giro gratuito ogni giorno, sulla ruota che preferisci. Nessuna spesa nascosta.' },
    { Icon: Zap, title: 'Semplicissimo', desc: 'Iscriviti in 30 secondi e inizia a giocare subito. Zero complicazioni.' },
    { Icon: ShieldCheck, title: 'Sicuro e Verificato', desc: 'I tuoi dati sono protetti. Tutti i premi sono reali e verificati.' },
    { Icon: Trophy, title: 'Premi Veri', desc: 'Sconto, regali, omaggi — tutto da partner affidabili.' },
  ];

  const faqs = [
    { q: 'È davvero gratis?', a: 'Sì, totalmente. Un giro al giorno, senza costi.' },
    { q: 'Ogni quanto posso giocare?', a: 'Un giro al giorno in totale: scegli tu su quale ruota giocare. Il giro si ricarica a mezzanotte.' },
    { q: 'Come ritiro il premio?', a: 'Dopo aver vinto, riceverai un codice via email da usare presso l\'azienda.' },
    { q: 'È sicuro?', a: 'Completamente. Usiamo crittografia e dati personali mai condivisi.' },
    { q: 'È gioco d\'azzardo?', a: 'No. La Lotteria è una forma di engagement gamificato, non di gioco d\'azzardo. Se senti dipendenza da giochi, contatta Telefono Azzardo 800 664 664.' },
    { q: 'Chi sono i partner?', a: 'Ristoranti, bar, palestre, negozi locali della tua zona che offrono premi esclusivi.' },
    { q: 'Posso usarlo da mobile?', a: 'Sì, La Lotteria funziona perfettamente su smartphone e tablet.' },
  ];

  return (
    <div className="relative isolate min-h-screen bg-navy overflow-hidden">

      {/* BACKGROUND GRADIENT: -z-10 dentro `isolate`, altrimenti copre i contenuti non posizionati
          (es. gli h2 quando Framer rimuove il transform a fine reveal) */}
      <div className="absolute inset-0 -z-10 pointer-events-none" style={{ background: 'linear-gradient(180deg, #022664 0%, #03307f 22%, #0a2a78 40%, #1a2b7a 58%, #0b2063 76%, #0a1540 100%)' }} />

      <style>{`
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-20px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes twinkle {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 1; }
}

header { animation: slideDown 0.6s ease-out forwards; }
@media (prefers-reduced-motion: reduce) { header { animation: none; } }
`}</style>

      {/* HEADER */}
      <PublicHeader onLogin={() => { setAuthMode('login'); setShowSignup(true); }} onRegister={() => { setAuthMode('register'); setShowSignup(true); }} />
      <div aria-hidden className="h-[76px]" />

      {/* HERO: trova l'azienda */}
      <section className="relative pt-10 pb-10 md:pt-16 md:pb-12">
        <div aria-hidden className="pointer-events-none absolute -z-10 -top-20 -right-40 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(255,192,28,0.14), transparent 70%)' }} />
        <div aria-hidden className="pointer-events-none absolute -z-10 top-1/2 -left-48 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(251,98,31,0.12), transparent 70%)' }} />
        <div className="max-w-4xl mx-auto px-7 flex flex-col items-center text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }}>
            <h1 className="text-5xl md:text-7xl font-bold font-baloo leading-tight mb-5">
              Scegli l&apos;azienda.<br />Gira la <span className="text-glow">ruota</span>.
            </h1>
            <p className="text-lg text-muted max-w-xl mx-auto mb-10">Trova il brand che ti piace, scopri il premio in palio e prova a vincerlo. Gratis, ogni giorno, zero rischi.</p>
          </motion.div>

          <motion.div className="w-full flex justify-center" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15, ease }}>
            <SearchBox companies={companies ?? []} categories={categories} />
          </motion.div>

          {categories.length > 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {categories.slice(0, 6).map((c) => (
                <Link key={c.id} href={`/aziende?cat=${c.slug}`} className="inline-flex items-center gap-2 rounded-full border border-white/15 hover:border-gold/60 px-4 py-2 text-sm font-semibold transition">
                  <CategoryIcon icon={c.icon} size={16} className="text-gold" /> {c.name}
                </Link>
              ))}
            </div>
          )}

          {stats && stats.users > 0 && (
            <p className="mt-8 text-sm text-muted"><span className="font-bold text-white">{stats.users.toLocaleString('it-IT')} giocatori</span> già iscritti</p>
          )}
        </div>
      </section>

      {/* AZIENDE IN VETRINA */}
      <section id="vetrina" className="relative py-14 md:py-20">
        <div className="max-w-7xl mx-auto px-7">
          <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-4xl md:text-5xl font-bold font-baloo tracking-tight">Aziende in vetrina</h2>
              <p className="text-lg text-muted mt-2">Le aziende da non perdere oggi.</p>
            </div>
            <Link href="/aziende" className="inline-flex items-center gap-2 rounded-full border border-white/20 hover:border-gold/60 px-5 py-2.5 font-bold text-sm transition">Vedi tutte le aziende <ArrowRight size={16} aria-hidden /></Link>
          </Reveal>
          {companies === null ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-72 rounded-3xl bg-white/5 animate-pulse" />)}
            </div>
          ) : vetrina.length === 0 ? (
            <p className="glass rounded-3xl p-8 text-center text-muted">Le prime aziende arrivano presto. Torna a trovarci!</p>
          ) : (
            <Stagger className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {vetrina.map((c, i) => (
                <Item key={c.id} className="h-full"><CompanyCard company={c} index={i} categoryName={categoryLabel(c, categories)} /></Item>
              ))}
            </Stagger>
          )}
        </div>
      </section>

      {/* CATEGORIE: solo quelle con aziende; si sceglie la categoria e si vedono le sue sottocategorie */}
      {categoriesWithCompanies.length > 0 && activeCat && (
        <section id="categorie" className="relative py-14 md:py-20">
          <div aria-hidden className="pointer-events-none absolute -z-10 top-10 -right-48 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(23,113,189,0.18), transparent 70%)' }} />
          <div className="max-w-7xl mx-auto px-7">
            <Reveal className="mb-8">
              <h2 className="text-4xl md:text-5xl font-bold font-baloo tracking-tight">Esplora per categoria</h2>
              <p className="text-lg text-muted mt-2">Scegli un settore, poi la ruota che preferisci.</p>
            </Reveal>
            <div role="tablist" aria-label="Categorie" className="flex gap-2 overflow-x-auto pb-3 -mx-7 px-7 md:flex-wrap md:overflow-visible md:mx-0 md:px-0">
              {categoriesWithCompanies.map((c) => {
                const on = c.id === activeCat.id;
                return (
                  <button key={c.id} role="tab" aria-selected={on} onClick={() => setActiveCatId(c.id)} className={`shrink-0 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition ${on ? 'border-gold bg-gold/15 text-gold shadow-[0_8px_30px_-10px_rgba(255,192,28,0.5)]' : 'border-white/10 bg-white/5 text-white/80 hover:border-gold/40 hover:text-white'}`}>
                    <CategoryIcon icon={c.icon} size={18} className={on ? 'text-gold' : 'text-muted'} />
                    {c.name}
                    <span className={`text-xs rounded-full px-2 py-0.5 ${on ? 'bg-gold/20' : 'bg-white/10 text-muted'}`}>{c.count}</span>
                  </button>
                );
              })}
            </div>
            <div className="glass rounded-3xl p-6 md:p-8 mt-4">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-4">
                  <span className="w-14 h-14 shrink-0 rounded-2xl bg-gradient-to-br from-orange/25 to-gold/15 ring-1 ring-gold/25 flex items-center justify-center"><CategoryIcon icon={activeCat.icon} size={28} className="text-gold" /></span>
                  <div>
                    <p className="font-baloo font-bold text-2xl leading-tight">{activeCat.name}</p>
                    <p className="text-sm text-muted">{activeCat.count} {activeCat.count === 1 ? 'azienda' : 'aziende'} · {activeSubs.length} {activeSubs.length === 1 ? 'ruota' : 'ruote'}</p>
                  </div>
                </div>
                <Link href={`/aziende?cat=${activeCat.slug}`} className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-5 py-2.5 text-sm font-semibold text-gold hover:bg-gold/10 transition">Vedi tutte <ArrowRight size={16} /></Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {activeSubs.map((s) => (
                  <Link key={s.key} href={s.href} className="rounded-2xl border border-white/10 bg-navy-dark/40 p-4 flex items-center justify-between gap-3 transition duration-300 hover:-translate-y-0.5 hover:border-gold/50">
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">{s.name}</span>
                      <span className="block text-xs text-muted">{s.count} {s.count === 1 ? 'azienda' : 'aziende'}</span>
                    </span>
                    <ArrowRight size={16} className="text-gold shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STATS SECTION */}
      <section className="relative py-12 md:py-16">
        <div aria-hidden className="pointer-events-none absolute -z-10 top-0 left-1/2 -translate-x-1/2 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(255,192,28,0.14), transparent 70%)' }} />
        <div className="max-w-6xl mx-auto px-7">
          <Stagger className="grid md:grid-cols-3 gap-6 md:gap-8">
            <Item>
              <div className="glass rounded-3xl p-8 text-center h-full transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_50px_-15px_rgba(255,192,28,0.45)]">
                <div className="mx-auto mb-5 w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(255,192,28,0.15)', boxShadow: 'inset 0 0 0 1px rgba(255,192,28,0.35)' }}>
                  <Users className="w-7 h-7" style={{ color: 'rgb(255,192,28)' }} aria-hidden />
                </div>
                <p className="text-5xl md:text-6xl font-bold font-baloo text-gold mb-2"><Counter target={stats?.users ?? 0} /></p>
                <p className="font-baloo font-bold text-lg text-white">Giocatori</p>
                <p className="text-sm text-muted mt-1">La community che gira ogni giorno</p>
              </div>
            </Item>
            <Item>
              <div className="glass rounded-3xl p-8 text-center h-full transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_50px_-15px_rgba(251,98,31,0.45)]">
                <div className="mx-auto mb-5 w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(251,98,31,0.15)', boxShadow: 'inset 0 0 0 1px rgba(251,98,31,0.35)' }}>
                  <Trophy className="w-7 h-7" style={{ color: 'rgb(251,98,31)' }} aria-hidden />
                </div>
                <p className="text-5xl md:text-6xl font-bold font-baloo text-gold mb-2"><Counter target={stats?.prizes_won ?? 0} /></p>
                <p className="font-baloo font-bold text-lg text-white">Premi vinti</p>
                <p className="text-sm text-muted mt-1">Già assegnati ai nostri giocatori</p>
              </div>
            </Item>
            <Item>
              <div className="glass rounded-3xl p-8 text-center h-full transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_50px_-15px_rgba(103,179,105,0.45)]">
                <div className="mx-auto mb-5 w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(103,179,105,0.15)', boxShadow: 'inset 0 0 0 1px rgba(103,179,105,0.35)' }}>
                  <Handshake className="w-7 h-7" style={{ color: 'rgb(103,179,105)' }} aria-hidden />
                </div>
                <p className="text-5xl md:text-6xl font-bold font-baloo text-gold mb-2"><Counter target={stats?.partners ?? 0} /></p>
                <p className="font-baloo font-bold text-lg text-white">Aziende partner</p>
                <p className="text-sm text-muted mt-1">Brand che mettono in palio i premi</p>
              </div>
            </Item>
          </Stagger>
        </div>
      </section>

      {/* COME FUNZIONA */}
      <section id="come-funziona" className="relative py-20 md:py-32">
        <div aria-hidden className="pointer-events-none absolute -z-10 top-10 -left-48 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(103,179,105,0.14), transparent 70%)' }} />
        <div aria-hidden className="pointer-events-none absolute -z-10 bottom-0 -right-48 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(23,113,189,0.16), transparent 70%)' }} />
        <div className="max-w-7xl mx-auto px-7">
          <Reveal className="mb-16">
            <h2 className="text-5xl font-bold font-baloo mb-4 tracking-tight">Come si gioca</h2>
            <p className="text-lg text-muted">Quattro semplici passaggi per iniziare.</p>
          </Reveal>
          <Stagger className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { num: '1', title: 'Scegli la ruota', desc: 'Ogni sottocategoria ha la sua ruota: cerca per nome o sfoglia le categorie.' },
              { num: '2', title: 'Scopri i premi', desc: 'Guarda le aziende della ruota, i premi in palio e le condizioni.' },
              { num: '3', title: 'Gira la ruota', desc: 'Accedi in 30 secondi e gira: un giro gratuito al giorno.' },
              { num: '4', title: 'Vinci & Ritira', desc: 'Ricevi il tuo codice e usalo presso l\'azienda entro 30 giorni.' },
            ].map((s) => (
              <Item key={s.num}><motion.div whileHover={{ y: -8 }} className="glass rounded-2xl p-8 h-full hover:border-gold/50 transition">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-orange to-gold text-navy-dark flex items-center justify-center font-bold font-baloo text-xl mb-6 shadow-lg">{s.num}</div>
                <h3 className="text-2xl font-bold font-baloo mb-4">{s.title}</h3>
                <p className="text-muted leading-relaxed">{s.desc}</p>
              </motion.div></Item>
            ))}
          </Stagger>
        </div>
      </section>

      {/* TOP 5 PREMI: orbita infinita */}
      {topPrizes.length > 0 && (
      <section id="premi" className="relative py-16 md:py-24 overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -z-10 top-10 -right-48 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(23,113,189,0.22), transparent 70%)' }} />
        <div className="max-w-7xl mx-auto px-7">
          <Reveal className="mb-6 text-center">
            <h2 className="text-4xl md:text-5xl font-bold font-baloo mb-3 tracking-tight">I premi più attesi</h2>
            <p className="text-lg text-muted">Alcuni dei premi in palio in questo momento.</p>
          </Reveal>
          <div className="orbit mx-auto relative" style={{ ['--size' as string]: 'min(94vw, 36rem)' }}>
            <div aria-hidden className="absolute inset-[9%] rounded-full border border-dashed border-gold/25" />
            <div aria-hidden className="absolute inset-[30%] rounded-full bg-gradient-to-br from-gold/20 via-orange/10 to-transparent ring-1 ring-gold/30 flex flex-col items-center justify-center text-center shadow-[0_0_80px_-10px_rgba(255,192,28,0.35)]">
              <Gift className="w-10 h-10 md:w-14 md:h-14 text-gold drop-shadow-[0_0_14px_rgba(255,192,28,0.5)]" strokeWidth={1.5} />
              <span className="mt-2 font-baloo font-bold text-lg md:text-2xl">Gira e vinci</span>
            </div>
            <div className="orbit-ring absolute inset-0">
              {topPrizes.map((prize, i) => {
                const a = (360 / topPrizes.length) * i;
                return (
                  <div key={`${prize.highlight}-${i}`} className="orbit-item" style={{ ['--a' as string]: `${a}deg` }}>
                    <div className="orbit-counter">
                      <div className="orbit-badge glass rounded-full flex flex-col items-center justify-center text-center p-3 border border-gold/30 hover:border-gold hover:scale-110 transition shadow-[0_10px_40px_-10px_rgba(255,192,28,0.4)]">
                        <span className="text-gold font-baloo font-bold text-[0.8rem] md:text-sm leading-tight line-clamp-2">{prize.highlight}</span>
                        <span className="text-white text-[0.7rem] md:text-xs leading-snug mt-1 line-clamp-3">{prize.label}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* PERCHÉ LA LOTTERIA */}
      <section className="relative py-12 md:py-20">
        <div className="max-w-6xl mx-auto px-7">
          <Reveal className="mb-8 text-center">
            <h2 className="text-3xl md:text-4xl font-bold font-baloo tracking-tight">Perché giocare con <span className="text-gold">La Lotteria</span></h2>
          </Reveal>
          <div className="glass rounded-3xl border border-gold/15 grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-white/10 overflow-hidden">
            {infoBoxes.map((box, i) => (
              <div key={i} className="p-7 md:p-8 text-center sm:text-left hover:bg-white/[0.03] transition">
                <span className="mx-auto sm:mx-0 mb-4 w-12 h-12 rounded-2xl bg-gradient-to-br from-orange/25 to-gold/15 ring-1 ring-gold/25 flex items-center justify-center"><box.Icon size={22} className="text-gold" aria-hidden /></span>
                <h3 className="font-bold text-lg font-baloo mb-2">{box.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{box.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

 {/* FAQ */}
      <section id="faq" className="relative py-20 md:py-32">
        <div aria-hidden className="pointer-events-none absolute -z-10 top-10 left-1/2 -translate-x-1/2 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(23,113,189,0.16), transparent 70%)' }} />
        <div className="max-w-3xl mx-auto px-7">
          <Reveal className="mb-16">
            <h2 className="text-5xl font-bold font-baloo mb-4 tracking-tight">Domande frequenti</h2>
            <p className="text-lg text-muted">Tutto quello che devi sapere.</p>
          </Reveal>

          <Stagger className="space-y-4">
            {faqs.map((faq, i) => (
              <Item key={i}><div className="glass rounded-xl overflow-hidden hover:border-gold/50 transition">
                <button onClick={() => setExpandedFaq(expandedFaq === i ? null : i)} aria-expanded={expandedFaq === i} className="w-full px-8 py-5 flex items-center justify-between hover:bg-white/5 transition">
                  <span className="font-bold text-left text-lg">{faq.q}</span>
                  <ChevronDown size={20} style={{ transform: expandedFaq === i ? 'rotate(180deg)' : 'rotate(0)' }} className="transition" />
                </button>
                <AnimatePresence initial={false}>
                  {expandedFaq === i && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
                      <div className="px-8 py-5 border-t border-white/10 text-muted text-base leading-relaxed">{faq.a}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div></Item>
            ))}
          </Stagger>
        </div>
      </section>

      {/* DIVENTA PARTNER */}
      <PartnerRequestForm />

      {/* FOOTER */}
      <footer className="bg-navy-dark border-t border-white/10 py-16">
        <div className="max-w-7xl mx-auto px-7">
          <div className="grid md:grid-cols-4 gap-12 mb-12">
            <div>
              <p className="font-bold mb-4 text-lg">La Lotteria</p>
              <p className="text-sm text-muted leading-relaxed">La ruota della fortuna con premi veri da partner affidabili.</p>
            </div>
            <div>
              <p className="font-bold mb-4">Link</p>
              <ul className="space-y-3 text-sm text-muted"><li><a href="#come-funziona" className="hover:text-gold transition">Come funziona</a></li><li><a href="#premi" className="hover:text-gold transition">Premi</a></li><li><a href="#partner" className="hover:text-gold transition">Partner</a></li></ul>
            </div>
            <div>
              <p className="font-bold mb-4">Legale</p>
              <ul className="space-y-3 text-sm text-muted"><li><a href="#" className="hover:text-gold transition">Privacy Policy</a></li><li><a href="#" className="hover:text-gold transition">Termini di servizio</a></li><li><a href="#" className="hover:text-gold transition">Cookie</a></li></ul>
            </div>
            <div>
              <p className="font-bold mb-4">Contatti</p>
              <p className="text-sm text-muted">info@lalotteria.it</p>
            </div>
          </div>
          <div className="border-t border-white/10 pt-8 text-center text-sm text-muted">
            <p>&copy; 2026 La Lotteria. Tutti i diritti riservati.</p>
          </div>
        </div>
      </footer>

      {/* SIGNUP MODAL */}
      <AnimatePresence>
        {showSignup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAuth}
            className="fixed inset-0 bg-navy-dark/70 backdrop-blur-sm flex items-center justify-center p-5 z-40"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={authMode === 'register' ? 'Iscriviti' : 'Accedi'}
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ duration: 0.3, ease }}
              onClick={(e) => e.stopPropagation()}
              className={`glass relative rounded-3xl w-full ${authMode === 'login' && demoOn && authStep === 'form' ? 'max-w-2xl' : 'max-w-sm'} p-8 md:p-10 border border-gold/20 max-h-[92vh] overflow-y-auto`}
            >
              <button onClick={closeAuth} aria-label="Chiudi" className="absolute top-6 right-6 text-3xl leading-none text-muted hover:text-gold transition">×</button>
              {authStep === 'otp' ? (
                <>
                  <h2 className="text-3xl font-bold font-baloo mb-3">Verifica email</h2>
                  <p className="text-sm text-muted mb-8">Inserisci il codice a 6 cifre che ti abbiamo inviato.</p>
                  <form onSubmit={handleOtp} className="space-y-4">
                    <input type="text" name="otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" autoComplete="one-time-code" required autoFocus className="w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white text-center text-2xl tracking-[0.5em] placeholder-muted outline-none focus:border-gold transition" />
                    {authError && <p role="alert" className="text-sm text-orange">{authError}</p>}
                    <button type="submit" disabled={authLoading} className="w-full px-6 py-3 rounded-full bg-gradient-to-r from-orange to-orange/80 text-white font-bold btn-glow transition flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed">
                      {authLoading && <Loader2 size={18} className="animate-spin" />}
                      Verifica
                    </button>
                  </form>
                </>
              ) : (
                <>
              {authMode === 'login' && demoOn ? (
                <div>
                  <h2 className="text-3xl md:text-4xl font-bold font-baloo mb-2">Come vuoi <span className="text-gold">provare</span> La Lotteria?</h2>
                  <p className="text-sm text-muted mb-7">Scegli un profilo ed entra con un clic: nessuna password, dati di esempio.</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {([
                      ['utente', 'Alessandro Cairo', 'Utente · chi gioca e vince', 'Gira la ruota, giri bonus, premi e classifica', User, 'from-orange/30 to-gold/10'],
                      ['partner', 'Cinquantasei 56', 'Partner · negozio di abbigliamento donna, Codogno', 'Profilo azienda, codici sconto, numeri e chi ha vinto i suoi premi', Store, 'from-emerald-400/25 to-gold/10'],
                      ['commerciale', 'Commerciale', 'Vende e segue gli sponsor', 'Schede sponsor, follow-up e richieste partner', Briefcase, 'from-sky-400/25 to-gold/10'],
                      ['admin', 'Amministratore', 'Controlla tutta la piattaforma', 'Ruote, aziende, percentuali, vetrina ed estrazione', Shield, 'from-fuchsia-400/25 to-gold/10'],
                    ] as const).map(([id, label, role, desc, Icon, grad]) => (
                      <button key={id} type="button" onClick={() => demoLogin(id)} disabled={demoBusy !== null} className="group text-left rounded-2xl border border-white/10 bg-navy-dark/50 p-5 hover:border-gold/60 hover:-translate-y-0.5 hover:shadow-[0_8px_30px_-8px_rgba(255,200,80,0.35)] transition disabled:opacity-60">
                        <span className={`w-12 h-12 rounded-xl bg-gradient-to-br ${grad} ring-1 ring-gold/25 flex items-center justify-center mb-4`}>
                          {demoBusy === id ? <Loader2 size={22} className="animate-spin text-gold" /> : <Icon size={22} className="text-gold" aria-hidden />}
                        </span>
                        <span className="block font-baloo font-bold text-lg leading-tight">{label}</span>
                        <span className="block text-xs text-gold/90 mb-1.5">{role}</span>
                        <span className="block text-xs text-muted leading-relaxed">{desc}</span>
                        <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-gold opacity-70 group-hover:opacity-100 transition">Entra <ArrowRight size={14} className="group-hover:translate-x-0.5 transition" /></span>
                      </button>
                    ))}
                  </div>
                  <AnimatePresence>
                    {authError && <motion.p role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm text-orange mt-4">{authError}</motion.p>}
                  </AnimatePresence>
                </div>
              ) : (
              <>
              <h2 className="text-3xl font-bold font-baloo mb-8">{authMode === 'register' ? 'Iscriviti' : 'Accedi'}</h2>
              <form onSubmit={handleSignup} className="space-y-4">
                {authMode === 'register' && (
                  <div className="grid grid-cols-2 gap-3">
                    <input type="text" name="nome" placeholder="Nome" autoComplete="given-name" required autoFocus className="w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition" />
                    <input type="text" name="cognome" placeholder="Cognome" autoComplete="family-name" required className="w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition" />
                  </div>
                )}
                <input type="email" name="email" placeholder="Email" autoComplete="email" required autoFocus={authMode === 'login'} className="w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition" />
                {authMode === 'register' && (
                  <>
                    <input type="tel" name="phone" placeholder="Telefono (serve alle aziende per contattarti se vinci)" autoComplete="tel" className="w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition" />
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" name="city" placeholder="Città" autoComplete="address-level2" className="w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition" />
                      <input type="date" name="birth_date" aria-label="Data di nascita" max={new Date(Date.now() - 18 * 365.25 * 86400000).toISOString().slice(0, 10)} className="w-full px-4 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white outline-none focus:border-gold transition [color-scheme:dark]" />
                    </div>
                  </>
                )}
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} name="password" placeholder={authMode === 'register' ? 'Password (min. 12: maiuscola, numero, simbolo)' : 'Password'} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} minLength={authMode === 'register' ? 12 : 1} required className="w-full px-5 py-3 rounded-xl bg-navy-dark/60 border border-white/10 text-white placeholder-muted outline-none focus:border-gold transition pr-12" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Nascondi password' : 'Mostra password'} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted hover:text-gold transition">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {authMode === 'register' && (
                  <label className="flex items-start gap-3 text-xs text-muted cursor-pointer">
                    <input type="checkbox" name="marketing" className="mt-0.5 accent-orange" />
                    <span>Voglio ricevere offerte e novità dalle aziende partner (facoltativo).</span>
                  </label>
                )}
                {authMode === 'register' && (
                  <label className="flex items-start gap-3 text-xs text-muted cursor-pointer">
                    <input type="checkbox" name="partner_contact" className="mt-0.5 accent-orange" />
                    <span>Se vinco un premio, acconsento che l&apos;azienda che lo offre possa contattarmi (email o telefono) per consegnarlo o propormi altre promozioni. Posso revocare il consenso in qualsiasi momento.</span>
                  </label>
                )}
                <AnimatePresence>
                  {authError && (
                    <motion.p role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="text-sm text-orange overflow-hidden">{authError}</motion.p>
                  )}
                </AnimatePresence>
                <button type="submit" disabled={authLoading} className="w-full px-6 py-3 rounded-full bg-gradient-to-r from-orange to-orange/80 text-white font-bold btn-glow transition flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed">
                  {authLoading && <Loader2 size={18} className="animate-spin" />}
                  {authMode === 'register' ? 'Iscriviti' : 'Accedi'}
                </button>
              </form>
              <button onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setAuthError(null); }} className="w-full text-center text-sm text-muted hover:text-gold transition mt-6">
                {authMode === 'register' ? 'Hai già un account? Accedi' : 'Non hai un account? Iscriviti'}
              </button>
              </>
              )}
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}