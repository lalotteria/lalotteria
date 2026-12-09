'use client';

import { useEffect, useState } from 'react';
import { api, type Company } from '../../../../lib/api';
import { Loader2, Plus, Edit2, Trash2, Save, X } from 'lucide-react';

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
  contact_email: string;
  contact_name: string;
}

interface CompaniesManagerProps {
  onError: (error: string | null) => void;
}

const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 placeholder-muted focus:outline-none focus:border-gold/50';

export default function CompaniesManager({ onError }: CompaniesManagerProps) {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<Partial<CompanyForm>>({
    name: '',
    description: '',
    website: '',
    instagram: '',
    logo_url: '',
    color: '#fb621f',
    is_partner: false,
    partner_tagline: '',
    partner_story: '',
    contact_email: '',
    contact_name: '',
  });

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const data = await api<{ companies: Company[] }>('/admin/companies');
      setCompanies(data.companies);
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Errore nel caricamento';
      onError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (company: any) => {
    setFormData(company);
    setEditingId(company.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!formData.name?.trim()) {
      onError('Il nome è obbligatorio');
      return;
    }

    try {
      setSaving(true);
      if (editingId) {
        await api(`/admin/companies/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(formData),
        });
      } else {
        await api('/admin/companies', {
          method: 'POST',
          body: JSON.stringify(formData),
        });
      }
      await loadCompanies();
      setShowForm(false);
      setEditingId(null);
      setFormData({
        name: '',
        description: '',
        website: '',
        instagram: '',
        logo_url: '',
        color: '#fb621f',
        is_partner: false,
        partner_tagline: '',
        partner_story: '',
        contact_email: '',
        contact_name: '',
      });
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Errore nel salvataggio';
      onError(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Vuoi eliminare questa azienda?')) return;
    try {
      setSaving(true);
      await api(`/admin/companies/${id}`, { method: 'DELETE' });
      await loadCompanies();
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Errore nell'eliminazione";
      onError(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      name: '',
      description: '',
      website: '',
      instagram: '',
      logo_url: '',
      color: '#fb621f',
      is_partner: false,
      partner_tagline: '',
      partner_story: '',
      contact_email: '',
      contact_name: '',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-gold animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-baloo font-bold text-2xl">Gestione Aziende</h2>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-gold hover:bg-gold/90 text-navy-dark font-bold py-2 px-4 rounded-xl transition"
          >
            <Plus className="w-4 h-4" />
            Nuova Azienda
          </button>
        )}
      </div>

      {/* Form */}
      {showForm && (
        <div className="glass rounded-2xl p-6 mb-6">
          <h3 className="font-baloo font-bold text-lg mb-4">{editingId ? 'Modifica Azienda' : 'Nuova Azienda'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input
              type="text"
              placeholder="Nome"
              value={formData.name || ''}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="Descrizione"
              value={formData.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className={inputClass}
            />
            <input
              type="url"
              placeholder="Sito Web"
              value={formData.website || ''}
              onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              className={inputClass}
            />
            <input
              type="url"
              placeholder="Instagram"
              value={formData.instagram || ''}
              onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
              className={inputClass}
            />
            <input
              type="url"
              placeholder="URL Logo"
              value={formData.logo_url || ''}
              onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
              className={inputClass}
            />
            <input
              type="color"
              placeholder="Colore"
              value={formData.color || '#fb621f'}
              onChange={(e) => setFormData({ ...formData, color: e.target.value })}
              className={inputClass}
            />
            <input
              type="email"
              placeholder="Email Contatto"
              value={formData.contact_email || ''}
              onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="Nome Contatto"
              value={formData.contact_name || ''}
              onChange={(e) => setFormData({ ...formData, contact_name: e.target.value })}
              className={inputClass}
            />
          </div>

          <textarea
            placeholder="Tagline Partner"
            value={formData.partner_tagline || ''}
            onChange={(e) => setFormData({ ...formData, partner_tagline: e.target.value })}
            className={`w-full mb-4 ${inputClass}`}
            rows={2}
          />

          <textarea
            placeholder="Storia Partner"
            value={formData.partner_story || ''}
            onChange={(e) => setFormData({ ...formData, partner_story: e.target.value })}
            className={`w-full mb-4 ${inputClass}`}
            rows={3}
          />

          <label className="flex items-center gap-2 mb-4">
            <input
              type="checkbox"
              checked={formData.is_partner || false}
              onChange={(e) => setFormData({ ...formData, is_partner: e.target.checked })}
              className="rounded"
            />
            È un partner
          </label>

          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 bg-gold hover:bg-gold/90 disabled:opacity-50 text-navy-dark font-bold py-2 px-4 rounded-xl transition"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salva
            </button>
            <button
              onClick={handleCancel}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 font-bold py-2 px-4 rounded-xl transition"
            >
              <X className="w-4 h-4" />
              Annulla
            </button>
          </div>
        </div>
      )}

      {/* Companies List */}
      <div className="space-y-3">
        {companies?.map((company) => (
          <div key={company.id} className="glass rounded-2xl p-4 flex items-center justify-between group transition">
            <div className="flex items-center gap-4 flex-1">
              {company.logo_url && (
                <img
                  src={company.logo_url}
                  alt={company.name}
                  className="w-12 h-12 rounded-xl bg-white/5 p-1 object-contain"
                />
              )}
              <div>
                <h3 className="font-bold">{company.name}</h3>
                <p className="text-sm text-muted">{company.prizes?.length || 0} premi</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleEdit(company)}
                className="p-2 hover:bg-white/10 rounded-xl transition text-gold"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleDelete(company.id)}
                className="p-2 hover:bg-red-500/20 rounded-xl transition text-red-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
