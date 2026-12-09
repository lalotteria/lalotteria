'use client';

import { useEffect, useState } from 'react';
import { api, type Company } from '../../../../lib/api';
import { Loader2, Plus, Edit2, Trash2, Save, X } from 'lucide-react';

interface Prize {
  id: string;
  name: string;
  weight?: number;
}

interface PrizesManagerProps {
  onError: (error: string | null) => void;
}

const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 placeholder-muted focus:outline-none focus:border-gold/50';

export default function PrizesManager({ onError }: PrizesManagerProps) {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    weight: 1,
  });

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const data = await api<{ companies: Company[] }>('/admin/companies');
      setCompanies(data.companies);
      if (data.companies.length > 0) {
        setSelectedCompanyId(data.companies[0].id);
      }
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Errore nel caricamento';
      onError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const selectedCompany = companies?.find((c) => c.id === selectedCompanyId);

  const handleEdit = (prize: Prize) => {
    setFormData({ name: prize.name, weight: prize.weight || 1 });
    setEditingId(prize.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      onError('Il nome del premio è obbligatorio');
      return;
    }

    if (!selectedCompanyId) {
      onError('Seleziona un azienda');
      return;
    }

    try {
      setSaving(true);
      if (editingId) {
        await api(`/admin/prizes/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: formData.name,
            weight: formData.weight,
          }),
        });
      } else {
        await api('/admin/prizes', {
          method: 'POST',
          body: JSON.stringify({
            company_id: selectedCompanyId,
            name: formData.name,
            weight: formData.weight,
          }),
        });
      }
      await loadCompanies();
      setShowForm(false);
      setEditingId(null);
      setFormData({ name: '', weight: 1 });
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Errore nel salvataggio';
      onError(errorMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Vuoi eliminare questo premio?')) return;
    try {
      setSaving(true);
      await api(`/admin/prizes/${id}`, { method: 'DELETE' });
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
    setFormData({ name: '', weight: 1 });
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
        <h2 className="font-baloo font-bold text-2xl">Gestione Premi</h2>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-gold hover:bg-gold/90 text-navy-dark font-bold py-2 px-4 rounded-xl transition"
          >
            <Plus className="w-4 h-4" />
            Nuovo Premio
          </button>
        )}
      </div>

      {/* Company Selector */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-muted mb-2">Seleziona Azienda</label>
        <select
          value={selectedCompanyId || ''}
          onChange={(e) => setSelectedCompanyId(e.target.value)}
          className={`w-full md:w-64 ${inputClass}`}
        >
          {companies?.map((company) => (
            <option key={company.id} value={company.id} className="bg-navy-dark">
              {company.name}
            </option>
          ))}
        </select>
      </div>

      {/* Form */}
      {showForm && (
        <div className="glass rounded-2xl p-6 mb-6">
          <h3 className="font-baloo font-bold text-lg mb-4">{editingId ? 'Modifica Premio' : 'Nuovo Premio'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input
              type="text"
              placeholder="Nome Premio"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={inputClass}
            />
            <input
              type="number"
              placeholder="Peso"
              value={formData.weight}
              onChange={(e) => setFormData({ ...formData, weight: parseInt(e.target.value) || 1 })}
              className={inputClass}
            />
          </div>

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

      {/* Prizes List */}
      <div className="space-y-3">
        {selectedCompany?.prizes && selectedCompany.prizes.length > 0 ? (
          selectedCompany.prizes.map((prize) => (
            <div key={prize.id} className="glass rounded-2xl p-4 flex items-center justify-between group transition">
              <div className="flex-1">
                <h3 className="font-bold">{prize.name}</h3>
                {prize.weight && <p className="text-sm text-muted">Peso: {prize.weight}</p>}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleEdit(prize)}
                  className="p-2 hover:bg-white/10 rounded-xl transition text-gold"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(prize.id)}
                  className="p-2 hover:bg-red-500/20 rounded-xl transition text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="glass rounded-2xl p-8 text-center">
            <p className="text-muted">Nessun premio per questa azienda</p>
          </div>
        )}
      </div>
    </div>
  );
}
