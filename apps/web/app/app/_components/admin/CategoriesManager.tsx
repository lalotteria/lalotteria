'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../../../lib/api';
import CategoryIcon, { CATEGORY_ICON_KEYS } from '../../../_catalog/CategoryIcon';

export interface AdminCategory {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  icon: string | null;
  display_order: number;
  is_active: boolean;
}

const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm placeholder-muted focus:outline-none focus:border-gold/50';

export default function CategoriesManager({ onError }: { onError: (e: string | null) => void }) {
  const [cats, setCats] = useState<AdminCategory[] | null>(null);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ categories: AdminCategory[] }>('/admin/categories');
      setCats(data.categories);
      onError(null);
    } catch (err) {
      setCats([]);
      onError(err instanceof Error ? err.message : 'Errore nel caricamento delle categorie');
    }
  }, [onError]);

  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Operazione non riuscita');
    }
  };

  const add = (name: string, parent_id: string | null, icon?: string) =>
    run(async () => {
      if (!name.trim()) return;
      await api('/admin/categories', { method: 'POST', body: JSON.stringify({ name: name.trim(), parent_id, icon: icon || null }) });
    });

  const patch = (id: string, body: Partial<AdminCategory>) =>
    run(() => api(`/admin/categories/${id}`, { method: 'PATCH', body: JSON.stringify(body) }));

  const remove = (id: string) =>
    run(async () => {
      await api(`/admin/categories/${id}`, { method: 'DELETE' });
      setConfirmDelete(null);
    });

  if (cats === null) return <div className="h-40 rounded-2xl bg-white/5 animate-pulse" />;

  const tops = cats.filter((c) => !c.parent_id);

  const nameInput = (c: AdminCategory) => (
    <input
      defaultValue={c.name}
      aria-label={`Nome ${c.name}`}
      onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c.name) patch(c.id, { name: v }); else e.target.value = c.name; }}
      className={`${inputClass} flex-1 min-w-0`}
    />
  );

  const controls = (c: AdminCategory) => (
    <>
      <label className="flex items-center gap-2 text-xs text-muted whitespace-nowrap cursor-pointer">
        <input type="checkbox" checked={c.is_active} onChange={(e) => patch(c.id, { is_active: e.target.checked })} /> Attiva
      </label>
      {confirmDelete === c.id ? (
        <span className="flex items-center gap-2 text-xs">
          <button onClick={() => remove(c.id)} className="rounded-full bg-red-500/80 px-3 py-1 font-bold">Elimina</button>
          <button onClick={() => setConfirmDelete(null)} className="text-muted hover:text-white">Annulla</button>
        </span>
      ) : (
        <button onClick={() => setConfirmDelete(c.id)} aria-label={`Elimina ${c.name}`} className="p-2 rounded-full text-muted hover:text-red-400 hover:bg-white/5 transition"><Trash2 size={16} /></button>
      )}
    </>
  );

  return (
    <div>
      <p className="text-sm text-muted mb-6">
        Le categorie compaiono nella home e nei filtri del catalogo. Assegna a ogni azienda una categoria dalla scheda in “Aziende &amp; Premi”.
      </p>

      <div className="glass rounded-2xl p-4 mb-6 flex flex-wrap gap-3 items-center">
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nuova categoria (es. Fotografia)" className={`${inputClass} flex-1 min-w-[12rem]`} />
        <select value={newIcon} onChange={(e) => setNewIcon(e.target.value)} className={inputClass} aria-label="Icona">
          <option value="" className="bg-navy-dark">Icona…</option>
          {CATEGORY_ICON_KEYS.map((k) => <option key={k} value={k} className="bg-navy-dark">{k}</option>)}
        </select>
        <button
          onClick={() => { add(newName, null, newIcon); setNewName(''); setNewIcon(''); }}
          className="inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2 font-bold text-sm btn-glow transition"
        ><Plus size={16} /> Aggiungi</button>
      </div>

      {tops.length === 0 && <p className="text-muted text-sm">Nessuna categoria. Esegui la migrazione 005_catalog.sql su Supabase per creare quelle iniziali, oppure aggiungine una qui sopra.</p>}

      <div className="space-y-4">
        {tops.map((t) => (
          <div key={t.id} className={`glass rounded-2xl p-4 ${t.is_active ? '' : 'opacity-60'}`}>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center"><CategoryIcon icon={t.icon} slug={t.slug} size={20} className="text-gold" /></span>
              {nameInput(t)}
              <select value={t.icon ?? ''} onChange={(e) => patch(t.id, { icon: e.target.value })} className={inputClass} aria-label={`Icona ${t.name}`}>
                <option value="" className="bg-navy-dark">Icona…</option>
                {CATEGORY_ICON_KEYS.map((k) => <option key={k} value={k} className="bg-navy-dark">{k}</option>)}
              </select>
              {controls(t)}
            </div>

            <div className="mt-3 pl-4 md:pl-14 space-y-2">
              {cats.filter((s) => s.parent_id === t.id).map((s) => (
                <div key={s.id} className={`flex items-center gap-3 flex-wrap ${s.is_active ? '' : 'opacity-60'}`}>
                  {nameInput(s)}
                  {controls(s)}
                </div>
              ))}
              <div className="flex items-center gap-2 pt-1">
                <input
                  value={subInputs[t.id] ?? ''}
                  onChange={(e) => setSubInputs({ ...subInputs, [t.id]: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') { add(subInputs[t.id] ?? '', t.id); setSubInputs({ ...subInputs, [t.id]: '' }); } }}
                  placeholder="+ Sottocategoria (Invio per aggiungere)"
                  className={`${inputClass} flex-1`}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
