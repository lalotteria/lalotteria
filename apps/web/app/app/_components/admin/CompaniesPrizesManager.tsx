'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AdminCategory } from './CategoriesManager';
import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { api, type Company } from '../../../../lib/api';
import {
  Loader2,
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  Building2,
} from 'lucide-react';
import SortablePrizeChip from './SortablePrizeChip';
import WheelConfig from './WheelConfig';

interface LinkedAccount { id: string; email: string; nome?: string; is_active?: boolean }
type CompanyWithAccounts = Company & { accounts?: LinkedAccount[]; in_vetrina?: boolean; hidden_reason?: string | null };

interface CompaniesPrizesManagerProps {
  onError: (error: string | null) => void;
}

interface CompanyForm {
  name: string;
  description: string;
  website: string;
  instagram: string;
  logo_url: string;
  color: string;
  is_partner: boolean;
  partner_tagline: string;
  partner_story: string;
  category_id: string;
  subcategory_id: string;
  cover_url: string;
  city: string;
}

const EMPTY_FORM: CompanyForm = {
  name: '',
  description: '',
  website: '',
  instagram: '',
  logo_url: '',
  color: '#fb621f',
  is_partner: false,
  partner_tagline: '',
  partner_story: '',
  category_id: '',
  subcategory_id: '',
  cover_url: '',
  city: '',
};

const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm placeholder-muted focus:outline-none focus:border-gold/50';

export default function CompaniesPrizesManager({ onError }: CompaniesPrizesManagerProps) {
  const [companies, setCompanies] = useState<CompanyWithAccounts[] | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  useEffect(() => {
    api<{ categories: AdminCategory[] }>('/admin/categories').then((d) => setCategories(d.categories.filter((c) => c.is_active))).catch(() => {});
  }, []);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Nuova azienda
  const [showNewForm, setShowNewForm] = useState(false);
  const [newForm, setNewForm] = useState<CompanyForm>(EMPTY_FORM);

  // Modifica azienda (pannello espanso sotto la card)
  const [wheelOpenId, setWheelOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CompanyForm>(EMPTY_FORM);

  // Quick-add premio per azienda
  const [prizeInputs, setPrizeInputs] = useState<Record<string, { name: string; weight: string }>>({});

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const data = await api<{ companies: CompanyWithAccounts[] }>('/admin/companies');
      setCompanies(data.companies);
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel caricamento');
    } finally {
      setLoading(false);
    }
  };

  const sortedCompanies = useMemo(() => [...(companies || [])].sort((a, b) => a.name.localeCompare(b.name, 'it')), [companies]);

  // ---- Azienda: creazione ----
  const handleCreateCompany = async () => {
    if (!newForm.name.trim()) {
      onError('Il nome è obbligatorio');
      return;
    }
    try {
      setBusy(true);
      await api('/admin/companies', { method: 'POST', body: JSON.stringify(newForm) });
      await loadCompanies();
      setShowNewForm(false);
      setNewForm(EMPTY_FORM);
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel salvataggio');
    } finally {
      setBusy(false);
    }
  };

  // ---- Azienda: modifica ----
  const startEdit = (company: Company) => {
    setEditingId(company.id);
    setEditForm({
      name: company.name || '',
      description: company.description || '',
      website: company.website || '',
      instagram: company.instagram || '',
      logo_url: company.logo_url || '',
      color: company.color || '#fb621f',
      is_partner: !!company.is_partner,
      partner_tagline: company.partner_tagline || '',
      partner_story: company.partner_story || '',
      category_id: company.category_id || '',
      subcategory_id: company.subcategory_id || '',
      cover_url: company.cover_url || '',
      city: company.city || '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm(EMPTY_FORM);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    if (!editForm.name.trim()) {
      onError('Il nome è obbligatorio');
      return;
    }
    try {
      setBusy(true);
      await api(`/admin/companies/${editingId}`, { method: 'PATCH', body: JSON.stringify(editForm) });
      await loadCompanies();
      cancelEdit();
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel salvataggio');
    } finally {
      setBusy(false);
    }
  };

  // ---- Azienda: elimina ----
  const deleteCompany = async (id: string) => {
    if (!confirm('Vuoi eliminare questa azienda e tutti i suoi premi?')) return;
    try {
      setBusy(true);
      await api(`/admin/companies/${id}`, { method: 'DELETE' });
      await loadCompanies();
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Errore nell'eliminazione");
    } finally {
      setBusy(false);
    }
  };

  // ---- Premi: aggiungi ----
  const addPrize = async (companyId: string) => {
    const input = prizeInputs[companyId];
    if (!input?.name?.trim()) {
      onError('Il nome del premio è obbligatorio');
      return;
    }
    try {
      setBusy(true);
      await api('/admin/prizes', {
        method: 'POST',
        body: JSON.stringify({
          company_id: companyId,
          name: input.name,
        }),
      });
      await loadCompanies();
      setPrizeInputs((prev) => ({ ...prev, [companyId]: { name: '', weight: '1' } }));
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore nel salvataggio');
    } finally {
      setBusy(false);
    }
  };

  // ---- Premi: rimuovi ----
  const removePrize = async (prizeId: string) => {
    if (!confirm('Vuoi eliminare questo premio?')) return;
    try {
      setBusy(true);
      await api(`/admin/prizes/${prizeId}`, { method: 'DELETE' });
      await loadCompanies();
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Errore nell'eliminazione");
    } finally {
      setBusy(false);
    }
  };

  // ---- Premi: drag & drop (solo ordine visivo, NON tocca il peso) ----
  const handleDragEnd = async (company: Company, event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !companies) return;

    const prizes = company.prizes || [];
    const oldIndex = prizes.findIndex((p) => p.id === active.id);
    const newIndex = prizes.findIndex((p) => p.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(prizes, oldIndex, newIndex);

    // Aggiorna subito l'UI (ottimistico)
    setCompanies((prev) =>
      prev?.map((c) => (c.id === company.id ? { ...c, prizes: reordered } : c)) ?? prev
    );

    const order = reordered.map((p, idx) => ({ id: p.id, display_order: idx + 1 }));
    try {
      await api('/admin/prizes/reorder', { method: 'PATCH', body: JSON.stringify({ order }) });
      onError(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Errore nel riordino");
      await loadCompanies();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-gold animate-spin" />
      </div>
    );
  }

  const renderCompanyForm = (
    form: CompanyForm,
    setForm: (f: CompanyForm) => void,
    onSave: () => void,
    onCancel: () => void,
    title: string
  ) => (
    <div className="glass rounded-2xl p-6 mb-4 border border-gold/20">
      <h3 className="font-baloo font-bold text-lg mb-4">{title}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
        <input
          type="text"
          placeholder="Nome"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className={inputClass}
        />
        <input
          type="text"
          placeholder="Descrizione"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className={inputClass}
        />
        <input
          type="url"
          placeholder="Sito Web"
          value={form.website}
          onChange={(e) => setForm({ ...form, website: e.target.value })}
          className={inputClass}
        />
        <input
          type="url"
          placeholder="Instagram"
          value={form.instagram}
          onChange={(e) => setForm({ ...form, instagram: e.target.value })}
          className={inputClass}
        />
        <input
          type="url"
          placeholder="URL Logo"
          value={form.logo_url}
          onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
          className={inputClass}
        />
        <input
          type="url"
          placeholder="URL Copertina (immagine larga)"
          value={form.cover_url}
          onChange={(e) => setForm({ ...form, cover_url: e.target.value })}
          className={inputClass}
        />
        <input
          type="text"
          placeholder="Città"
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
          className={inputClass}
        />
        <select
          value={form.category_id}
          onChange={(e) => setForm({ ...form, category_id: e.target.value, subcategory_id: '' })}
          aria-label="Categoria"
          className={inputClass}
        >
          <option value="" className="bg-navy-dark">Categoria (nessuna)</option>
          {categories.filter((c) => !c.parent_id).map((c) => <option key={c.id} value={c.id} className="bg-navy-dark">{c.name}</option>)}
        </select>
        <select
          value={form.subcategory_id}
          disabled={!form.category_id}
          onChange={(e) => setForm({ ...form, subcategory_id: e.target.value })}
          aria-label="Sottocategoria"
          className={`${inputClass} disabled:opacity-40`}
        >
          <option value="" className="bg-navy-dark">Sottocategoria (ruota «Altro»)</option>
          {categories.filter((c) => c.parent_id === form.category_id).map((c) => <option key={c.id} value={c.id} className="bg-navy-dark">{c.name}</option>)}
        </select>
        <input
          type="color"
          value={form.color}
          onChange={(e) => setForm({ ...form, color: e.target.value })}
          className={`${inputClass} h-10`}
        />
      </div>

      <textarea
        placeholder="Tagline Partner"
        value={form.partner_tagline}
        onChange={(e) => setForm({ ...form, partner_tagline: e.target.value })}
        className={`w-full mb-3 ${inputClass}`}
        rows={2}
      />
      <textarea
        placeholder="Storia Partner"
        value={form.partner_story}
        onChange={(e) => setForm({ ...form, partner_story: e.target.value })}
        className={`w-full mb-3 ${inputClass}`}
        rows={3}
      />


      <div className="flex gap-2">
        <button
          onClick={onSave}
          disabled={busy}
          className="flex items-center gap-2 bg-gold hover:bg-gold/90 disabled:opacity-50 text-navy-dark font-bold py-2 px-4 rounded-xl transition text-sm"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Salva
        </button>
        <button
          onClick={onCancel}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 font-bold py-2 px-4 rounded-xl transition text-sm"
        >
          <X className="w-4 h-4" />
          Annulla
        </button>
      </div>
    </div>
  );

  const renderCompanyCard = (company: CompanyWithAccounts) => {
    const prizes = company.prizes || [];
    const input = prizeInputs[company.id] || { name: '', weight: '1' };

    return (
      <div key={company.id} className="glass rounded-2xl p-4 mb-4">
        {/* Header azienda */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            {company.logo_url ? (
              <img
                src={company.logo_url}
                alt={company.name}
                className="w-11 h-11 rounded-xl bg-white/5 p-1 object-contain"
              />
            ) : (
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center font-baloo font-bold text-navy-dark"
                style={{ backgroundColor: company.color || '#fb621f' }}
              >
                {company.name?.[0]?.toUpperCase() || <Building2 className="w-5 h-5" />}
              </div>
            )}
            <div>
              <h3 className="font-bold">{company.name}</h3>
              <p className="text-xs text-muted">{prizes.length} premi</p>
              {company.in_vetrina && <p className="text-xs text-gold">⭐ In vetrina ora (si gestisce in Sponsor e vetrina)</p>}
              {company.hidden_reason ? (
                <p className="text-xs text-red-300">Nascosta al pubblico: {company.hidden_reason}. Si cambia nella scheda sponsor.</p>
              ) : prizes.length === 0 ? (
                <p className="text-xs text-gold">Non visibile: aggiungi almeno un premio.</p>
              ) : null}
              {(company as CompanyWithAccounts).accounts?.map((a) => (
                <p key={a.id} className="text-xs text-orange">Account: {a.email}{a.is_active === false ? ' (disattivato)' : ''}</p>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setWheelOpenId(wheelOpenId === company.id ? null : company.id)}
              className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition ${wheelOpenId === company.id ? 'border-gold text-gold' : 'border-white/20 text-muted hover:text-white'}`}
            >
              🎡 Ruota
            </button>
            <button
              onClick={() => (editingId === company.id ? cancelEdit() : startEdit(company))}
              className="p-2 hover:bg-white/10 rounded-xl transition text-gold"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => deleteCompany(company.id)}
              className="p-2 hover:bg-red-500/20 rounded-xl transition text-red-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form modifica inline */}
        {editingId === company.id &&
          renderCompanyForm(editForm, setEditForm, saveEdit, cancelEdit, 'Modifica Azienda')}

        {wheelOpenId === company.id && (
          <WheelConfig companyId={company.id} onError={onError} onSaved={loadCompanies} />
        )}

        {/* Premi: drag & drop orizzontale */}
        <div className="mt-4 pt-4 border-t border-white/10">
          {prizes.length > 0 ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={(event) => handleDragEnd(company, event)}
            >
              <SortableContext items={prizes.map((p) => p.id)} strategy={horizontalListSortingStrategy}>
                <div className="flex flex-wrap gap-2">
                  {prizes.map((prize) => (
                    <SortablePrizeChip key={prize.id} prize={prize} onRemove={removePrize} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <p className="text-sm text-muted mb-2">Nessun premio ancora. Aggiungine uno sotto.</p>
          )}

          {/* Quick-add premio */}
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <input
              type="text"
              placeholder="Nome premio"
              value={input.name}
              onChange={(e) =>
                setPrizeInputs((prev) => ({ ...prev, [company.id]: { ...input, name: e.target.value } }))
              }
              className={`${inputClass} flex-1 min-w-[140px]`}
            />
            <button
              onClick={() => addPrize(company.id)}
              disabled={busy}
              className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 disabled:opacity-50 font-semibold py-2 px-3 rounded-xl transition text-sm"
            >
              <Plus className="w-4 h-4" />
              Premio
            </button>
          </div>
          <p className="text-xs text-muted mt-2">Trascina i premi per cambiarne l&apos;ordine di visualizzazione.</p>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-baloo font-bold text-2xl">Aziende &amp; Premi</h2>
        {!showNewForm && (
          <button
            onClick={() => setShowNewForm(true)}
            className="flex items-center gap-2 bg-gold hover:bg-gold/90 text-navy-dark font-bold py-2 px-4 rounded-xl transition"
          >
            <Plus className="w-4 h-4" />
            Nuova Azienda
          </button>
        )}
      </div>

      {showNewForm &&
        renderCompanyForm(
          newForm,
          setNewForm,
          handleCreateCompany,
          () => {
            setShowNewForm(false);
            setNewForm(EMPTY_FORM);
          },
          'Nuova Azienda'
        )}

      {sortedCompanies.length > 0 ? (
        sortedCompanies.map(renderCompanyCard)
      ) : (
        <div className="glass rounded-2xl p-6 text-center text-muted text-sm">Nessuna azienda ancora.</div>
      )}
    </div>
  );
}
