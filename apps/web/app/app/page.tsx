'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Building2, Gift, LogOut, Volume2, VolumeX, RotateCcw, Settings } from 'lucide-react';
import {
  api,
  ApiError,
  clearSession,
  formatDate,
  getToken,
  type Company,
  type UserPremio,
} from '../../lib/api';
import { playClick, playTada, setSoundEnabled, soundEnabled } from '../../lib/sounds';
import CrazyWheel, { type WheelHandle } from './_components/CrazyWheel';
import UserHome from './_components/UserHome';
import LiveFeed from './_components/LiveFeed';
import Leaderboard from './_components/Leaderboard';
import Partners from './_components/Partners';
import PersonalizedHub from './_components/PersonalizedHub';
import MyPrizes from './_components/MyPrizes';
import Modal, { CopyButton, ease } from './_components/Modal';
import AdminPanel from './_components/admin/AdminPanel';
import RoleHub from './_components/admin/RoleHub';
import PartnerPortal from './_components/partner/PartnerPortal';
import { mediaSrc, type PartnerCompany } from './_components/partner/ProfileEditor';

type SpinStatus = { can_spin: boolean; next_spin_at: string | null; bonus_spins?: number };

export default function AppPage() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const wheel = useRef<WheelHandle>(null);

  const [user, setUser] = useState<{ nome: string; role?: string } | null>(null);
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<SpinStatus | null>(null);
  const [premi, setPremi] = useState<UserPremio[] | null>(null);
  const [premiLoading, setPremiLoading] = useState(false);
  const [premiOpen, setPremiOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sound, setSound] = useState(true);
  const [leaderboardKey, setLeaderboardKey] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'player' | 'admin'>('player');
  const [profileOpen, setProfileOpen] = useState(false);
  const [partnerCompany, setPartnerCompany] = useState<PartnerCompany | null>(null);

  const logout = useCallback(() => {
    clearSession();
    router.replace('/');
  }, [router]);

  const handleAuthError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      clearSession();
      router.replace('/?auth=login&expired=1');
      return true;
    }
    return false;
  }, [router]);

  useEffect(() => {
    const token = getToken();
    const stored = localStorage.getItem('user');
    if (!token || !stored) {
      router.replace('/?auth=login');
      return;
    }
    try {
      setUser(JSON.parse(stored));
    } catch {
      logout();
      return;
    }
    setSound(soundEnabled());

    const ctrl = new AbortController();
    Promise.all([
      api<{ companies: Company[] }>('/companies', { signal: ctrl.signal }),
      api<SpinStatus>('/spin/status', { signal: ctrl.signal }),
    ])
      .then(([c, s]) => {
        setCompanies(c.companies);
        setStatus(s);
      })
      .catch((err) => {
        if (ctrl.signal.aborted || handleAuthError(err)) return;
        setLoadError((err as Error).message);
      });
    return () => ctrl.abort();
  }, [router, logout, handleAuthError]);

  const loadPremi = useCallback(async () => {
    setPremiLoading(true);
    try {
      const data = await api<{ premi: UserPremio[] }>('/user/premi');
      setPremi(data.premi);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setPremiLoading(false);
    }
  }, [handleAuthError]);

  useEffect(() => {
    if (user && user.role !== 'partner' && user.role !== 'admin' && user.role !== 'commerciale') loadPremi();
  }, [user, loadPremi]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const toggleSound = () => {
    setSound((on) => {
      setSoundEnabled(!on);
      return !on;
    });
  };

  // Demo: azzera il giro di oggi per riprovare subito
  const resetDemoSpin = async () => {
    try {
      await api('/demo/reset-spins', { method: 'POST', body: JSON.stringify({ scope: 'me' }) });
      window.location.reload();
    } catch (err) {
      if (handleAuthError(err)) return;
      alert('Reset non riuscito: ' + (err as Error).message);
    }
  };

  const resetSpinForDev = async () => {
    try {
      const result = await api<{ success: boolean; message: string }>('/spin/reset', { method: 'POST' });
      console.log('🔄', result.message);
      setStatus({ can_spin: true, next_spin_at: null });
      alert('✅ ' + result.message);
    } catch (err) {
      if (handleAuthError(err)) return;
      console.error('❌ Reset failed:', err);
      alert('❌ Reset failed: ' + (err as Error).message);
    }
  };

  const onCountdownDone = useCallback(() => setStatus({ can_spin: true, next_spin_at: null }), []);

  const togglePremioUsed = async (id: string, used: boolean) => {
    try {
      await api(`/user/premi/${id}`, { method: 'PATCH', body: JSON.stringify({ used }) });
      setPremi((list) => list?.map((p) => (p.id === id ? { ...p, used } : p)) ?? null);
    } catch (err) {
      handleAuthError(err);
    }
  };

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const available = premi?.filter((p) => !p.used && new Date(p.expires_at) > new Date()).length ?? 0;

  const [demoMode] = useState(() => { try { return typeof window !== 'undefined' && localStorage.getItem('demo') === '1'; } catch { return false; } });
  const isAdmin = user?.role === 'admin';
  const isCommercial = user?.role === 'commerciale';
  const isStaff = isAdmin || isCommercial;
  const isPartner = user?.role === 'partner';
  const isRestricted = isStaff || isPartner;

  if (!user) return <div className="min-h-screen bg-navy" />;

  return (
    <div className="relative isolate min-h-screen">
      <div className="fixed inset-0 -z-10 pointer-events-none bg-gradient-to-br from-navy via-navy to-navy-dark" />

      {/* HEADER */}
      <header className="sticky top-0 z-30 px-3 md:px-6 pt-3">
        <div className={`mx-auto flex items-center justify-between gap-4 transition-all duration-300 ease-out ${scrolled ? 'max-w-5xl rounded-full px-4 md:px-6 py-2 bg-navy-dark/70 backdrop-blur-xl border border-white/10 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)]' : 'max-w-7xl px-2 md:px-4 py-3 border border-transparent'}`}>
          <button onClick={() => {}} className="font-baloo font-bold text-2xl tracking-tight cursor-default"><span className="text-orange text-glow">La</span>Lotteria</button>
          <div className="flex items-center gap-2">
            {!isRestricted && (
            <button onClick={toggleSound} aria-pressed={sound} aria-label={sound ? 'Disattiva suoni' : 'Attiva suoni'} className="p-2.5 rounded-full text-muted hover:text-gold hover:bg-white/5 transition">
                {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
              </button>
            )}

            {isPartner && (
              <button onClick={() => setProfileOpen(true)} className="hidden sm:inline-flex items-center gap-2 rounded-full border border-gold/40 text-gold px-4 py-2 text-sm font-bold hover:bg-gold/10 transition">
                <Building2 size={16} aria-hidden /> Profilo azienda
              </button>
            )}
            <div ref={menuRef} className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Menu account"
                className="relative flex items-center gap-2 rounded-full pl-1.5 pr-4 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 transition"
              >
                {isPartner && partnerCompany?.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaSrc(partnerCompany.logo_url)} alt="" className="w-8 h-8 rounded-full bg-white object-contain" />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-gold text-navy-dark flex items-center justify-center text-sm font-bold">{(isPartner && partnerCompany?.name ? partnerCompany.name : user.nome).charAt(0).toUpperCase()}</span>
                )}
                <span className="hidden sm:inline font-bold text-sm">{isPartner && partnerCompany?.name ? partnerCompany.name : user.nome}</span>
                {available > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-orange text-[11px] font-bold flex items-center justify-center" aria-label={`${available} premi disponibili`}>{available}</span>
                )}
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.97 }}
                    transition={{ duration: 0.18, ease }}
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-white/10 p-2 shadow-2xl origin-top-right"
                    style={{ background: 'rgba(10, 21, 64, 0.96)' }}
                  >
                    {!isRestricted && (
                      <button role="menuitem" autoFocus onClick={() => { setMenuOpen(false); setPremiOpen(true); loadPremi(); }} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-white/10 transition">
                        <Gift size={18} className="text-gold" /> I miei premi
                        {available > 0 && <span className="ml-auto text-xs text-gold">{available}</span>}
                      </button>
                    )}
                    {!isRestricted && process.env.NEXT_PUBLIC_DEV_TOOLS === '1' && (
                      <button role="menuitem" onClick={() => { setMenuOpen(false); resetSpinForDev(); }} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold hover:bg-yellow-500/20 transition text-yellow-400">
                        <RotateCcw size={16} /> 🧪 Reset Spin Timer
                      </button>
                    )}
{isPartner && (
                      <button role="menuitem" autoFocus onClick={() => { setMenuOpen(false); setProfileOpen(true); }} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-white/10 transition">
                        <Building2 size={18} className="text-gold" /> Profilo azienda
                      </button>
                    )}
                    {isStaff && (
                      <button role="menuitem" onClick={() => { setMenuOpen(false); setViewMode('admin'); }} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-white/10 transition">
                        <Settings size={18} className="text-orange" /> {isAdmin ? 'Pannello Admin' : 'Pannello Commerciale'}
                      </button>
                    )}
                    <button role="menuitem" onClick={logout} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-white/10 transition">
                      <LogOut size={18} className="text-muted" /> Esci
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {demoMode && (
        <div className="bg-gold/15 border-b border-gold/30 text-center text-xs md:text-sm py-2 px-4">
          <b className="text-gold">Modalità demo</b> · dati di esempio · <Link href="/demo" className="underline font-semibold hover:text-gold">cambia profilo</Link>
          {!isRestricted && (
            <> · <button onClick={resetDemoSpin} className="underline font-semibold hover:text-gold">resetta il giro di oggi</button></>
          )}
        </div>
      )}
      <main className="max-w-7xl mx-auto px-4 md:px-7 py-8 md:py-12">
        {viewMode === 'admin' ? (
          <AdminPanel role={isAdmin ? 'admin' : 'commerciale'} onBack={() => setViewMode('player')} />
        ) : isPartner ? (
          <PartnerPortal
            profileOpen={profileOpen}
            setProfileOpen={setProfileOpen}
            onCompany={setPartnerCompany}
            wheelSlot={companies === null ? <div className="w-full max-w-[500px] aspect-square rounded-full bg-white/5 animate-pulse" aria-label="Caricamento" /> : <CrazyWheel ref={wheel} companies={companies} onSpinClick={undefined} canSpin={false} />}
          />
        ) : (
          <>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8 lg:gap-10 items-start mb-12">
          {isRestricted ? (
            <section aria-labelledby="wheel-title" className="flex flex-col items-center">
              <h1 id="wheel-title" className="font-baloo font-bold text-3xl md:text-5xl text-center mb-2 tracking-tight">
                {isStaff ? (
                  <>Ciao {user.nome}, <span className="text-gold">{isAdmin ? 'qui controlli La Lotteria' : 'qui gestisci aziende e sponsor'}</span></>
                ) : (
                  <>Ciao {user.nome}, <span className="text-gold">ecco cosa succede su La Lotteria</span></>
                )}
              </h1>
              <p className="text-muted text-center mb-8">Numeri e attività della piattaforma.</p>
              {loadError ? (
                <div className="glass rounded-3xl p-8 text-center max-w-md">
                  <p className="font-bold mb-2">Impossibile caricare i dati</p>
                  <p className="text-sm text-muted mb-5">{loadError}</p>
                  <button onClick={() => window.location.reload()} className="rounded-full bg-orange px-6 py-2.5 font-bold btn-glow transition">Riprova</button>
                </div>
              ) : companies === null ? (
                <div className="w-full max-w-[500px] aspect-square rounded-full bg-white/5 animate-pulse" aria-label="Caricamento" />
              ) : (
                <CrazyWheel ref={wheel} companies={companies} onSpinClick={undefined} canSpin={false} />
              )}
            </section>
          ) : (
            <UserHome name={user.nome} status={status} companies={companies} loadError={loadError} onCountdownDone={onCountdownDone} />
          )}

          <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            {isRestricted ? <RoleHub role={isStaff ? 'admin' : 'partner'} /> : <PersonalizedHub available={available} bonusSpins={status?.bonus_spins ?? 0} refreshKey={leaderboardKey} />}
          </aside>
        </div>
        {/* Vincite live + classifica (dati veri) */}
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          <LiveFeed refreshKey={leaderboardKey} />
          <Leaderboard refreshKey={leaderboardKey} />
        </div>

        {/* I nostri partner: aziende sponsor attive */}
        {!isPartner && companies && companies.some((c) => c.is_sponsor) && (
          <section className="py-10">
            <Partners companies={companies.filter((c) => c.is_sponsor)} />
          </section>
        )}
          </>
        )}
      </main>

      {/* 6. FOOTER */}
      <footer className="border-t border-white/5">
        <div className="max-w-7xl mx-auto px-4 md:px-7 py-12">
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <h3 className="font-baloo font-bold text-lg mb-4">Su La Lotteria</h3>
              <ul className="space-y-2 text-sm text-muted">
                <li><a href="#" className="hover:text-gold transition">Come funziona</a></li>
                <li><a href="#" className="hover:text-gold transition">I nostri partner</a></li>
                <li><a href="#" className="hover:text-gold transition">FAQ</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-baloo font-bold text-lg mb-4">Legale</h3>
              <ul className="space-y-2 text-sm text-muted">
                <li><Link href="/termini" className="hover:text-gold transition">Termini e Condizioni</Link></li>
                <li><Link href="/privacy" className="hover:text-gold transition">Privacy Policy</Link></li>
                <li><Link href="/cookie" className="hover:text-gold transition">Cookie Policy</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="font-baloo font-bold text-lg mb-4">Contatti</h3>
              <ul className="space-y-2 text-sm text-muted">
                <li><a href="mailto:info@lalotteria.it" className="hover:text-gold transition">info@lalotteria.it</a></li>
                <li><a href="#" className="hover:text-gold transition">Instagram</a></li>
                <li><a href="#" className="hover:text-gold transition">Twitter</a></li>
              </ul>
            </div>
          </div>

          <div className="text-center py-6 text-xs text-muted border-t border-white/5 mt-8">
            <p>&copy; 2024 La Lotteria. Tutti i diritti riservati.</p>
          </div>
        </div>
      </footer>

      {/* I MIEI PREMI */}
      <Modal open={premiOpen} onClose={() => setPremiOpen(false)} label="I miei premi" className="max-w-lg">
        <h2 className="font-baloo font-bold text-3xl mb-6">I miei premi</h2>
        <MyPrizes premi={premi} loading={premiLoading} onToggleUsed={togglePremioUsed} />
      </Modal>
    </div>
  );
}
