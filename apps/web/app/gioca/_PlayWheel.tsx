'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ExternalLink, Loader2, PartyPopper, Frown } from 'lucide-react';
import ShareReferral from '../_catalog/ShareReferral';
import { api, ApiError, clearSession, formatDate, getToken, type SpinLoss, type SpinResult } from '../../lib/api';
import { playClick, playTada, soundEnabled } from '../../lib/sounds';
import PageShell from '../_catalog/PageShell';
import CrazyWheel, { type WheelHandle } from '../app/_components/CrazyWheel';
import Countdown from '../app/_components/Countdown';
import Modal, { CopyButton } from '../app/_components/Modal';

type SpinStatus = { can_spin: boolean; next_spin_at: string | null; bonus_spins?: number };
const SEGMENTS = 12;
const WIN_COLORS = ['#f97316', '#eab308', '#ec4899', '#8b5cf6', '#06b6d4', '#22c55e'];
const WHEEL_ITEMS = Array.from({ length: SEGMENTS }, (_, i) =>
  i % 2 === 0
    ? { id: `win-${i}`, name: 'Premio', color: WIN_COLORS[(i / 2) % WIN_COLORS.length] }
    : { id: `lose-${i}`, name: 'Riprova', color: '#475569' },
);
const pickSegment = (won: boolean) => {
  const pool = WHEEL_ITEMS.filter((w) => w.id.startsWith(won ? 'win-' : 'lose-'));
  return pool[Math.floor(Math.random() * pool.length)].id;
};
const webUrl = (v: string) => (v.startsWith('http') ? v : `https://${v}`);

type WheelInfo = {
  category: { id: string; name: string; slug: string } | null;
  parent?: { id: string; name: string; slug: string } | null;
  companies: { id: string; name: string; logo_url: string | null; color: string | null }[];
  has_prizes: boolean;
};

// La ruota è della sottocategoria: si arriva da una categoria oppure dalla scheda di un'azienda (che indica la sua categoria)
export default function PlayWheel({ categoryId, companyId }: { categoryId?: string; companyId?: string }) {
  const id = categoryId || companyId || '';
  const here = categoryId ? `/gioca/categoria/${categoryId}` : `/gioca/${companyId}`;
  const router = useRouter();
  const wheel = useRef<WheelHandle>(null);

  const [info, setInfo] = useState<WheelInfo | null>(null);
  const [status, setStatus] = useState<SpinStatus | null>(null);
  const [role, setRole] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [spinError, setSpinError] = useState<string | null>(null);
  const [win, setWin] = useState<SpinResult | null>(null);
  const [loss, setLoss] = useState<SpinLoss | null>(null);
  const [winOpen, setWinOpen] = useState(false);
  const [shareKey, setShareKey] = useState(0);

  const toLogin = useCallback(() => {
    clearSession();
    router.replace(`/?auth=login&next=${encodeURIComponent(here)}`);
  }, [router, here]);

  useEffect(() => {
    if (!getToken()) {
      router.replace(`/?auth=register&next=${encodeURIComponent(here)}`);
      return;
    }
    try {
      setRole(JSON.parse(localStorage.getItem('user') || '{}').role);
    } catch {
      /* ignora */
    }
    const q = categoryId ? `category_id=${categoryId}` : `company_id=${companyId}`;
    Promise.all([api<WheelInfo>(`/wheel?${q}`), api<SpinStatus>('/spin/status')])
      .then(([w, s]) => { setInfo(w); setStatus(s); })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) return toLogin();
        setError(e instanceof ApiError && e.status === 404 ? 'Ruota non trovata.' : (e as Error).message);
      });
  }, [id, categoryId, companyId, router, toLogin]);

  const spin = async () => {
    if (spinning || !status?.can_spin || !info) return;
    if (soundEnabled()) playClick();
    setSpinning(true);
    setSpinError(null);
    try {
      const result = await api<SpinResult | SpinLoss>('/spin', { method: 'POST', body: JSON.stringify(categoryId ? { category_id: categoryId } : { company_id: companyId }) });
      const lost = result.won === false;
      await wheel.current?.spinTo(pickSegment(!lost));
      if (!lost) {
        if (soundEnabled()) playTada();
        const { default: confetti } = await import('canvas-confetti');
        confetti({ particleCount: 160, spread: 100, origin: { y: 0.55 }, disableForReducedMotion: true });
      }
      setStatus({ can_spin: false, next_spin_at: result.next_spin_at });
      api<SpinStatus>('/spin/status').then(setStatus).catch(() => {});
      setShareKey((k) => k + 1);
      if (lost) {
        setLoss(result as SpinLoss);
        setWin(null);
      } else {
        setWin(result as SpinResult);
        setLoss(null);
      }
      setWinOpen(true);
    } catch (err) {
      wheel.current?.resumeIdle();
      if (err instanceof ApiError && err.status === 401) return toLogin();
      if (err instanceof ApiError && err.status === 429 && err.data.next_spin_at) {
        setStatus({ can_spin: false, next_spin_at: String(err.data.next_spin_at) });
      } else {
        setSpinError((err as Error).message);
      }
    } finally {
      setSpinning(false);
    }
  };

  const closeWin = () => {
    setWinOpen(false);
    wheel.current?.resumeIdle();
  };

  if (error) {
    return (
      <PageShell>
        <div className="max-w-md mx-auto px-7 py-20 text-center">
          <p className="font-baloo font-bold text-3xl mb-3">{error}</p>
          <Link href="/app" className="inline-block rounded-full bg-orange px-6 py-3 font-bold btn-glow transition">Torna alle ruote</Link>
        </div>
      </PageShell>
    );
  }

  if (!info || !status) {
    return (
      <PageShell>
        <div className="max-w-md mx-auto py-24 flex justify-center text-gold"><Loader2 className="animate-spin" size={36} aria-label="Caricamento" /></div>
      </PageShell>
    );
  }

  const isRestricted = role === 'admin' || role === 'partner';
  const items = WHEEL_ITEMS;

  return (
    <PageShell>
      <div className="max-w-3xl mx-auto px-4 md:px-7 py-8 md:py-12 flex flex-col items-center">
        <Link href="/app" className="self-start inline-flex items-center gap-2 text-sm text-muted hover:text-gold transition mb-6"><ArrowLeft size={16} aria-hidden /> Torna alle ruote</Link>

        <p className="text-sm uppercase tracking-widest text-muted mb-1">Ruota</p>
        {info.parent && <p className="text-center text-sm font-semibold uppercase tracking-wider text-muted mb-1">{info.parent.name}</p>}
        <h1 className="font-baloo font-bold text-4xl md:text-6xl tracking-tight text-center mb-2"><span className="text-gold">{info.category?.name ?? 'generale'}</span></h1>
        <p className="text-muted text-center mb-2">Un giro al giorno in totale. Il premio può arrivare da una qualsiasi delle aziende di questa ruota.</p>
        {info.companies.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-2 mb-8" aria-label="Aziende in questa ruota">
            {info.companies.map((c) => (
              <li key={c.id}><Link href={`/azienda/${c.id}`} className="inline-flex items-center gap-2 rounded-full glass px-3 py-1.5 text-xs font-semibold hover:border-gold/50 transition">
                {c.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.logo_url} alt="" className="w-5 h-5 rounded-full object-cover" /> : <span className="w-5 h-5 rounded-full grid place-items-center text-[10px] font-bold text-black" style={{ background: c.color || '#f5b301' }}>{c.name.slice(0, 1).toUpperCase()}</span>}
                {c.name}
              </Link></li>
            ))}
          </ul>
        )}
        {(status.bonus_spins ?? 0) > 0 && (
          <p className="-mt-4 mb-6 rounded-full bg-gold/15 border border-gold/40 text-gold text-sm font-semibold px-4 py-1.5">
            Hai {status.bonus_spins} {status.bonus_spins === 1 ? 'spin gratuita' : 'spin gratuite'}!
          </p>
        )}

        <CrazyWheel ref={wheel} companies={items} onSpinClick={isRestricted ? undefined : spin} canSpin={!isRestricted && status.can_spin} />

        <div className="mt-8 min-h-[6rem] flex flex-col items-center justify-center text-center">
          {isRestricted ? (
            <p className="text-sm text-muted">Gli account admin e azienda non partecipano al gioco.</p>
          ) : !status.can_spin && status.next_spin_at && !spinning ? (
            <AnimatePresence mode="wait">
              <motion.div key="cd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <p className="text-sm text-muted">Hai già girato oggi. Torna domani per un altro giro, oppure ottieni una spin gratuita!</p>
                <Countdown until={status.next_spin_at} onDone={() => setStatus({ can_spin: true, next_spin_at: null })} />
                <div className="max-w-md mx-auto"><ShareReferral refreshKey={shareKey} /></div>
                <Link href="/aziende" className="inline-block text-sm font-bold text-gold hover:underline">Scopri altre aziende →</Link>
              </motion.div>
            </AnimatePresence>
          ) : null}
          {spinError && <p role="alert" className="text-sm text-orange">{spinError}</p>}
        </div>
      </div>

      <Modal open={winOpen && (win !== null || loss !== null)} onClose={closeWin} label={loss ? 'Nessuna vincita' : 'Hai vinto'} className="max-w-sm text-center">
        {win && win.draw && (
          <>
            <div className="text-5xl mb-3" aria-hidden>🎟️</div>
            <p className="text-sm uppercase tracking-widest text-muted mb-1">Hai trovato un biglietto!</p>
            <h2 className="font-baloo font-bold text-3xl text-gold leading-tight mb-2">Estrazione: {win.draw.prize_name}</h2>
            <p className="text-sm text-muted mb-4">Ora hai <b className="text-white">{win.draw.tickets}</b> {win.draw.tickets === 1 ? 'biglietto' : 'biglietti'}. Più ne trovi, più possibilità hai di vincere.</p>
            <div className="flex flex-col gap-2">
              <Link href={`/estrazione/${win.draw.id}`} className="inline-flex items-center justify-center rounded-full bg-orange px-6 py-3 font-bold btn-glow transition">Vedi l&apos;estrazione</Link>
              <Link href="/aziende" className="rounded-full px-6 py-3 font-bold text-muted hover:text-white transition">Scopri altre aziende</Link>
            </div>
            <div className="mt-5 text-left"><ShareReferral refreshKey={shareKey} /></div>
          </>
        )}
        {win && !win.draw && (
          <>
            <PartyPopper size={44} className="mx-auto text-gold mb-3" />
            <p className="text-sm uppercase tracking-widest text-muted mb-1">Hai vinto</p>
            <h2 className="font-baloo font-bold text-3xl text-gold leading-tight mb-1">{win.prize.name}</h2>
            <p className="font-semibold mb-3">da {win.company.name}</p>
            {win.message && <p className="text-sm text-muted mb-4">{win.message}</p>}
            <CopyButton text={win.code} className="w-full justify-between text-lg mb-3" />
            <p className="text-xs text-muted mb-6">Valido online e in negozio fino al <span className="text-white font-semibold">{formatDate(win.expires_at)}</span></p>
            <div className="flex flex-col gap-2">
              {win.company.website && (
                <a href={webUrl(win.company.website)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full bg-orange px-6 py-3 font-bold btn-glow transition">Visita {win.company.name} <ExternalLink size={16} aria-hidden /></a>
              )}
              <Link href="/app" className="rounded-full glass px-6 py-3 font-bold hover:border-gold/50 transition">I miei premi</Link>
              <Link href="/aziende" className="rounded-full px-6 py-3 font-bold text-muted hover:text-white transition">Scopri altre aziende</Link>
            </div>
            <div className="mt-5 text-left"><ShareReferral refreshKey={shareKey} /></div>
          </>
        )}
        {loss && (
          <>
            <Frown size={44} className="mx-auto text-muted mb-3" />
            <h2 className="font-baloo font-bold text-3xl leading-tight mb-2">Questa volta no!</h2>
            <p className="text-sm text-muted mb-6">{loss.message || 'Non hai vinto, ma domani puoi riprovare.'}</p>
            <div className="flex flex-col gap-2">
              <Link href="/aziende" className="rounded-full bg-orange px-6 py-3 font-bold btn-glow transition">Scopri altre aziende</Link>
              <Link href="/app" className="rounded-full glass px-6 py-3 font-bold hover:border-gold/50 transition">I miei premi</Link>
            </div>
            <div className="mt-5 text-left"><ShareReferral refreshKey={shareKey} /></div>
          </>
        )}
      </Modal>
    </PageShell>
  );
}
