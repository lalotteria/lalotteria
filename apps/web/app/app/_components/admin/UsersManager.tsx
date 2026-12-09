'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, type Company } from '../../../../lib/api';
import { Loader2, Search, KeyRound, Save, X, ChevronDown } from 'lucide-react';

interface AdminUser {
  id: string;
  email: string;
  nome: string;
  role?: string;
  is_active?: boolean;
  company_id?: string | null;
  created_at?: string;
}

interface Detail {
  stats: { plays: number; wins: number; losses: number; invited: number; bonus_spins: number; last_active: string | null };
  referred_by: string | null;
  premi: { code: string; won_at: string; expires_at: string | null; used: boolean; prize: string; company: string }[];
}
const ROLE_LABEL: Record<string, string> = { user: 'Utente', partner: 'Account azienda', admin: 'Admin' };
const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm placeholder-muted focus:outline-none focus:border-gold/50';

export default function UsersManager({ onError }: { onError: (e: string | null) => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [pwdFor, setPwdFor] = useState<string | null>(null);
  const [pwd, setPwd] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [detailFor, setDetailFor] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);

  const toggleDetail = async (id: string) => {
    if (detailFor === id) { setDetailFor(null); return; }
    setDetailFor(id);
    setDetail(null);
    try {
      setDetail(await api<Detail>(`/admin/users/${id}/detail`));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel caricamento');
    }
  };

  const load = async () => {
    try {
      setLoading(true);
      const [u, c] = await Promise.all([
        api<{ users: AdminUser[] }>('/admin/users'),
        api<{ companies: Company[] }>('/admin/companies'),
      ]);
      setUsers(u.users);
      setCompanies(c.companies);
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patch = async (id: string, body: Record<string, unknown>) => {
    try {
      setBusy(true);
      await api(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await load();
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel salvataggio');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (id: string) => {
    if (pwd.length < 12) return onError('La password deve avere almeno 12 caratteri');
    try {
      setBusy(true);
      await api(`/admin/users/${id}/reset-password`, { method: 'POST', body: JSON.stringify({ password: pwd }) });
      setPwdFor(null);
      setPwd('');
      setNotice('Password aggiornata. Comunicala tu all\'utente.');
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel salvataggio');
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users || []).filter(
      (u) =>
        (roleFilter === 'all' || (u.role || 'user') === roleFilter) &&
        (!q || u.email.toLowerCase().includes(q) || (u.nome || '').toLowerCase().includes(q))
    );
  }, [users, query, roleFilter]);

  if (loading && !users) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-gold animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h2 className="font-baloo font-bold text-2xl">Utenti <span className="text-muted text-base">({users?.length ?? 0})</span></h2>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca nome o email" className={`${inputClass} pl-9`} />
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={inputClass}>
            <option value="all" className="bg-navy-dark">Tutti i ruoli</option>
            <option value="user" className="bg-navy-dark">Utenti</option>
            <option value="partner" className="bg-navy-dark">Account azienda</option>
            <option value="admin" className="bg-navy-dark">Admin</option>
          </select>
        </div>
      </div>

      {notice && (
        <div className="mb-4 bg-green-500/10 border border-green-500/30 rounded-xl p-3 text-green-400 text-sm flex justify-between">
          {notice}
          <button onClick={() => setNotice(null)} aria-label="Chiudi"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((u) => {
          const role = u.role || 'user';
          const active = u.is_active !== false;
          return (
            <div key={u.id} className={`glass rounded-2xl p-4 ${active ? '' : 'opacity-60'}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold truncate">{u.nome || '—'} {!active && <span className="text-xs text-red-400 font-medium ml-1">disattivato</span>}</p>
                  <p className="text-sm text-muted truncate">{u.email}</p>
                  {role === 'partner' && (
                    <p className="text-xs text-orange">
                      Azienda: {companies.find((c) => c.id === u.company_id)?.name || 'nessuna collegata'}
                    </p>
                  )}
                  {u.created_at && (
                    <p className="text-xs text-muted">Iscritto il {new Date(u.created_at).toLocaleDateString('it-IT')}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={role}
                    disabled={busy}
                    onChange={(e) => patch(u.id, { role: e.target.value })}
                    className={`${inputClass} ${role === 'admin' ? 'text-gold' : role === 'partner' ? 'text-orange' : ''}`}
                    aria-label="Ruolo"
                  >
                    {Object.entries(ROLE_LABEL).map(([v, l]) => (
                      <option key={v} value={v} className="bg-navy-dark">{l}</option>
                    ))}
                  </select>
                  {role === 'partner' && (
                    <select
                      value={u.company_id || ''}
                      disabled={busy}
                      onChange={(e) => patch(u.id, { company_id: e.target.value })}
                      className={inputClass}
                      aria-label="Azienda collegata"
                    >
                      <option value="" className="bg-navy-dark">Nessuna azienda</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id} className="bg-navy-dark">{c.name}</option>
                      ))}
                    </select>
                  )}
                  <button
                    onClick={() => patch(u.id, { is_active: !active })}
                    disabled={busy}
                    className="text-xs font-semibold px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
                  >
                    {active ? 'Disattiva' : 'Riattiva'}
                  </button>
                  <button
                    onClick={() => toggleDetail(u.id)}
                    className="p-2 rounded-xl hover:bg-white/10 text-muted hover:text-white transition"
                    title="Attività"
                    aria-expanded={detailFor === u.id}
                  >
                    <ChevronDown className={`w-4 h-4 transition ${detailFor === u.id ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    onClick={() => { setPwdFor(pwdFor === u.id ? null : u.id); setPwd(''); }}
                    className="p-2 rounded-xl hover:bg-white/10 text-gold transition"
                    title="Reimposta password"
                  >
                    <KeyRound className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {detailFor === u.id && (
                <div className="mt-3 pt-3 border-t border-white/10 text-sm">
                  {!detail ? (
                    <Loader2 className="w-5 h-5 text-gold animate-spin" aria-label="Caricamento" />
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-x-6 gap-y-1 text-muted">
                        <span>Giocate: <b className="text-white">{detail.stats.plays}</b></span>
                        <span>Vinte: <b className="text-white">{detail.stats.wins}</b></span>
                        <span>Non vinte: <b className="text-white">{detail.stats.losses}</b></span>
                        <span>Invitati: <b className="text-white">{detail.stats.invited}</b></span>
                        <span>Spin gratuite: <b className="text-white">{detail.stats.bonus_spins}</b></span>
                        <span>Ultima attività: <b className="text-white">{detail.stats.last_active ? new Date(detail.stats.last_active).toLocaleString('it-IT') : '—'}</b></span>
                        {detail.referred_by && <span>Invitato da: <b className="text-white">{detail.referred_by}</b></span>}
                      </div>
                      {detail.premi.length === 0 ? (
                        <p className="text-muted">Nessun premio vinto.</p>
                      ) : (
                        <ul className="divide-y divide-white/5">
                          {detail.premi.map((p) => (
                            <li key={p.code} className="py-1.5 flex flex-wrap justify-between gap-2">
                              <span><b>{p.prize}</b> · {p.company}</span>
                              <span className="text-muted">{p.code} · {new Date(p.won_at).toLocaleDateString('it-IT')} · {p.used ? 'usato' : 'non usato'}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              {pwdFor === u.id && (
                <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-white/10">
                  <input
                    value={pwd}
                    onChange={(e) => setPwd(e.target.value)}
                    placeholder="Nuova password (min. 12 caratteri)"
                    className={`${inputClass} flex-1 min-w-[220px]`}
                  />
                  <button
                    onClick={() => resetPassword(u.id)}
                    disabled={busy}
                    className="flex items-center gap-2 bg-gold hover:bg-gold/90 disabled:opacity-50 text-navy-dark font-bold py-2 px-4 rounded-xl transition text-sm"
                  >
                    <Save className="w-4 h-4" /> Salva
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="glass rounded-2xl p-8 text-center text-muted text-sm">Nessun utente trovato.</div>
        )}
      </div>
    </div>
  );
}
