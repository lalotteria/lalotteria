'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Loader2 } from 'lucide-react';
import ShareReferral, { prefetchReferral } from '../_catalog/ShareReferral';
import { api, ApiError, clearSession, getToken, type SpinLoss, type SpinResult } from '../../lib/api';
import { playClick, playTada, soundEnabled } from '../../lib/sounds';
import PageShell from '../_catalog/PageShell';
import CrazyWheel, { type WheelHandle } from '../app/_components/CrazyWheel';
import Countdown from '../app/_components/Countdown';
import WinDialog from './_WinDialog';

type SpinStatus = { can_spin: boolean; next_spin_at: string | null; bonus_spins?: number };
const WIN_COLORS = ['#f97316', '#eab308', '#ec4899', '#8b5cf6', '#06b6d4', '#22c55e'];
const MIN_SLICES = 8;
// Gli spicchi sono le aziende della ruota (ripetute fino ad avere una ruota piena): niente spicchi "Riprova", ogni giro vince
const buildSlices = (companies: { id: string; name: string }[]) => {
  const base = companies.length ? companies : [{ id: 'x', name: 'Premio' }];
  const reps = Math.max(1, Math.ceil(MIN_SLICES / base.length));
  const out: { id: string; name: string; color: string; companyId: string }[] = [];
  for (let k = 0; k < reps; k++) base.forEach((c) => out.push({ id: `${c.id}#${k}`, companyId: c.id, name: c.name, color: WIN_COLORS[out.length % WIN_COLORS.length] }));
  return out;
};

// Ruota personalizzata: gli spicchi sono i premi dell'azienda (ripetuti fino ad avere una ruota piena)
const buildPrizeSlices = (prizes: { id: string; name: string }[]) => {
  const base = prizes.length ? prizes : [{ id: 'x', name: 'Premio' }];
  const reps = Math.max(1, Math.ceil(MIN_SLICES / base.length));
  const out: { id: string; name: string; color: string; companyId: string }[] = [];
  for (let k = 0; k < reps; k++) base.forEach((p) => out.push({ id: `${p.id}#${k}`, companyId: p.id, name: p.name, color: WIN_COLORS[out.length % WIN_COLORS.length] }));
  return out;
};

type WheelInfo = {
  custom?: boolean;
  prizes?: { id: string; name: string; tier?: number }[];
  category: { id: string; name: string; slug: string } | null;
  parent?: { id: string; name: string; slug: string } | null;
  companies: { id: string; name: string; logo_url: string | null; color: string | null }[];
  has_prizes: boolean;
};

// La ruota è della sottocategoria: si arriva da una categoria oppure dalla scheda di un'azienda (che indica la sua categoria)
export default function PlayWheel({ categoryId, companyId, custom = false }: { categoryId?: string; companyId?: string; custom?: boolean }) {
  const id = categoryId || companyId || '';
  const here = categoryId ? `/gioca/categoria/${categoryId}` : custom ? `/gioca/${companyId}/personalizzata` : `/gioca/${companyId}`;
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

  useEffect(() => { prefetchReferral(); }, []);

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
    const q = categoryId ? `category_id=${categoryId}` : `company_id=${companyId}${custom ? '&custom=1' : ''}`;
    Promise.all([api<WheelInfo>(`/wheel?${q}`), api<SpinStatus>('/spin/status')])
      .then(([w, s]) => { setInfo(w); setStatus(s); })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) return toLogin();
        setError(e instanceof ApiError && e.status === 404 ? 'Ruota non trovata.' : e instanceof ApiError && e.status === 403 ? 'Questa ruota personalizzata non è ancora attiva.' : (e as Error).message);
      });
  }, [id, categoryId, companyId, router, toLogin]);

  const spin = async () => {
    if (spinning || !status?.can_spin || !info) return;
    if (soundEnabled()) playClick();
    setSpinning(true);
    setSpinError(null);
    try {
      const result = await api<SpinResult | SpinLoss>('/spin', { method: 'POST', body: JSON.stringify(categoryId ? { category_id: categoryId } : custom ? { company_id: companyId, custom_wheel: true } : { company_id: companyId }) });
      const lost = result.won === false;
      const slices = info.custom ? buildPrizeSlices(info.prizes ?? []) : buildSlices(info.companies);
      const mine = info.custom ? slices.filter((x) => x.companyId === (result as SpinResult).prize_id) : slices.filter((x) => x.companyId === result.company_id);
      const pool = mine.length ? mine : slices;
      await wheel.current?.spinTo(pool[Math.floor(Math.random() * pool.length)].id);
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

  const isRestricted = !!role && role !== 'user'; // admin, commerciale e aziende non giocano
  const items = info.custom ? buildPrizeSlices(info.prizes ?? []) : buildSlices(info.companies);
  const owner = info.custom ? info.companies[0] : null;

  return (
    <PageShell>
      <div className="max-w-3xl mx-auto px-4 md:px-7 py-8 md:py-12 flex flex-col items-center">
        <Link href="/app" className="self-start inline-flex items-center gap-2 text-sm text-muted hover:text-gold transition mb-6"><ArrowLeft size={16} aria-hidden /> Torna alle ruote</Link>

        {owner ? (
          <>
            <Link href={`/azienda/${owner.id}`} className="mb-4 rounded-2xl ring-4 ring-gold/30 overflow-hidden w-20 h-20 grid place-items-center bg-white text-navy font-baloo font-bold text-3xl" aria-label={`Scheda di ${owner.name}`}>
              {owner.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={owner.logo_url} alt="" className="w-full h-full object-cover" /> : owner.name.slice(0, 1).toUpperCase()}
            </Link>
            <h1 className="font-baloo font-bold text-4xl md:text-6xl tracking-tight text-center mb-2"><span className="text-gold">{owner.name}</span></h1>
            <p className="text-muted text-center mb-8">La ruota di {owner.name}: un giro al giorno e vinci uno dei suoi premi.</p>
          </>
        ) : (<>
        <h1 className="font-baloo font-bold text-4xl md:text-6xl tracking-tight text-center mb-2"><span className="text-gold">{info.category?.name ?? 'generale'}</span></h1>
        <p className="text-muted text-center mb-2">Un giro al giorno e vinci sempre un premio: può arrivare da una qualsiasi delle aziende di questa ruota.</p>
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
        </>)}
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

      <WinDialog open={winOpen} onClose={closeWin} win={win} loss={loss} shareKey={shareKey} logo={win ? info.companies.find((c) => c.id === win.company_id)?.logo_url : null} />
    </PageShell>
  );
}
