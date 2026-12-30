'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, Building2, Gift, LayoutDashboard, Menu, Settings, Users, X, Dices } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Overview, { type Issue } from './Overview';
import SitePreview from './SitePreview';
import CompanyCRM from './CompanyCRM';
import CollaborationsManager from './CollaborationsManager';
import CompaniesPrizesManager from './CompaniesPrizesManager';
import DiscountCodesManager from './DiscountCodesManager';
import PartnerRequestsManager from './PartnerRequestsManager';
import UsersManager from './UsersManager';
import CategoriesManager from './CategoriesManager';
import VetrinaManager from './VetrinaManager';
import ExportManager from './ExportManager';
import DrawsManager from './DrawsManager';
import LogsViewer from './LogsViewer';
import WheelStatus from './WheelStatus';
import WheelSettings from './WheelSettings';
import DemoManager from './DemoManager';

type Err = (e: string | null) => void;
interface Sub { id: string; label: string; render: (onError: Err, go: (sec: string, sb?: string) => void, focusId: string | null) => React.ReactNode }
interface Section { id: string; label: string; icon: LucideIcon; subs: Sub[] }

const ALL_SECTIONS: Section[] = [
  { id: 'overview', label: 'Panoramica', icon: LayoutDashboard, subs: [] },
  { id: 'companies', label: 'Aziende', icon: Building2, subs: [
    { id: 'crm', label: 'Schede sponsor', render: (e, go, focusId) => <CompanyCRM key={focusId || 'none'} onError={e} onOpenPrizes={() => go('companies', 'list')} focusId={focusId} /> },
    { id: 'collab', label: 'Collaborazioni', render: (e) => <CollaborationsManager onError={e} /> },
    { id: 'list', label: 'Dati, premi e ruota', render: (e) => <CompaniesPrizesManager onError={e} /> },
    { id: 'categories', label: 'Categorie', render: (e) => <CategoriesManager onError={e} /> },
  ] },
  { id: 'users', label: 'Utenti', icon: Users, subs: [
    { id: 'list', label: 'Elenco utenti', render: (e) => <UsersManager onError={e} /> },
    { id: 'export', label: 'Esportazioni', render: (e) => <ExportManager onError={e} /> },
  ] },
  { id: 'wheel', label: 'Ruota', icon: Dices, subs: [
    { id: 'status', label: 'Stato ruota', render: (e) => <WheelStatus onError={e} /> },
    { id: 'draw', label: 'Estrazione finale', render: (e) => <DrawsManager onError={e} /> },
    { id: 'settings', label: 'Percentuali e limiti', render: (e) => <WheelSettings onError={e} /> },
  ] },
  { id: 'commercial', label: 'Sponsor e vetrina', icon: Gift, subs: [
    { id: 'vetrina', label: 'Vetrina', render: (e) => <VetrinaManager onError={e} /> },
    { id: 'partners', label: 'Richieste partner', render: (e) => <PartnerRequestsManager onError={e} /> },
    { id: 'codes', label: 'Codici sconto', render: (e) => <DiscountCodesManager onError={e} /> },
  ] },
  { id: 'system', label: 'Sistema', icon: Settings, subs: [
    { id: 'logs', label: 'Registro', render: (e) => <LogsViewer onError={e} /> },
    { id: 'preview', label: 'Anteprima sito', render: () => <SitePreview /> },
    { id: 'demo', label: 'Demo', render: (e) => <DemoManager onError={e} /> },
  ] },
];

// dove portare l'admin quando clicca un elemento di "Da sistemare"
const ISSUE_TARGET: Record<string, [string, string]> = {
  companies: ['companies', 'list'],
  crm: ['companies', 'crm'],
  wheel: ['wheel', 'status'],
  partners: ['commercial', 'partners'],
  logs: ['system', 'logs'],
  draws: ['wheel', 'draw'],
};

// cosa può vedere il commerciale: panoramica, schede sponsor, richieste partner
const COMMERCIAL_ALLOWED: Record<string, string[]> = { overview: [], companies: ['crm'], commercial: ['partners'] };

export default function AdminPanel({ onBack, role = 'admin' }: { onBack: () => void; role?: 'admin' | 'commerciale' }) {
  const SECTIONS = useMemo(() => (role === 'admin' ? ALL_SECTIONS : ALL_SECTIONS
    .filter((s) => s.id in COMMERCIAL_ALLOWED)
    .map((s) => ({ ...s, subs: s.subs.filter((x) => COMMERCIAL_ALLOWED[s.id].includes(x.id)) }))), [role]);
  const [section, setSection] = useState('overview');
  const [sub, setSub] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);

  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const activeSub = current.subs.find((s) => s.id === sub[current.id]) ?? current.subs[0];

  const go = (sec: string, sb?: string) => {
    setSection(sec);
    if (sb) setSub((m) => ({ ...m, [sec]: sb }));
    setError(null);
    setMenuOpen(false);
  };
  const openIssue = (i: Issue) => {
    const t = ISSUE_TARGET[i.section];
    if (!t || !SECTIONS.some((x) => x.id === t[0] && x.subs.some((y) => y.id === t[1]))) return;
    // le segnalazioni su una singola azienda aprono direttamente la sua scheda
    if (i.company_id && (i.section === 'companies' || i.section === 'crm')) { setFocusId(i.company_id); go('companies', 'crm'); return; }
    setFocusId(null);
    go(t[0], t[1]);
  };

  const nav = (
    <nav className="flex flex-col gap-1" aria-label="Sezioni admin">
      {SECTIONS.map((s) => (
        <button
          key={s.id}
          onClick={() => go(s.id)}
          aria-current={section === s.id ? 'page' : undefined}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition text-left ${section === s.id ? 'bg-gold/15 text-gold' : 'text-muted hover:text-white hover:bg-white/5'}`}
        >
          <s.icon size={18} aria-hidden /> {s.label}
        </button>
      ))}
    </nav>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6 glass rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => setMenuOpen((o) => !o)} aria-label="Menu" className="md:hidden text-muted hover:text-gold">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
          <span className="w-2 h-2 rounded-full bg-orange animate-pulse" />
          <span className="font-baloo font-bold text-sm tracking-wide">Pannello <span className="text-gold">{role === 'admin' ? 'Admin' : 'Commerciale'}</span> · {current.label}</span>
        </div>
        <button onClick={onBack} className="flex items-center gap-2 text-sm font-semibold text-muted hover:text-gold transition">
          <ArrowLeft className="w-4 h-4" /> Torna al gioco
        </button>
      </div>

      <div className="flex gap-6 items-start">
        <aside className="hidden md:block w-56 shrink-0 glass rounded-2xl p-3 sticky top-4">{nav}</aside>
        {menuOpen && <div className="md:hidden fixed inset-x-4 top-24 z-40 rounded-2xl border border-gold/25 bg-[#0a1540] p-3 shadow-2xl">{nav}</div>}

        <div className="flex-1 min-w-0">
          {current.subs.length > 1 && (
            <div className="flex gap-1 overflow-x-auto mb-6 border-b border-white/10">
              {current.subs.map((s) => (
                <button
                  key={s.id}
                  onClick={() => go(current.id, s.id)}
                  className={`px-4 py-3 font-medium text-sm whitespace-nowrap transition ${activeSub.id === s.id ? 'text-gold border-b-2 border-gold' : 'text-muted hover:text-white border-b-2 border-transparent'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400">
              <p className="font-medium">{error}</p>
            </div>
          )}

          {section === 'overview' ? <Overview onOpen={openIssue} onError={setError} /> : activeSub?.render(setError, go, focusId)}
        </div>
      </div>
    </div>
  );
}
