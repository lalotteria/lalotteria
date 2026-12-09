'use client';

import { useEffect, useState } from 'react';
import { api, type Company } from '../../../../lib/api';
import { Loader2, Plus, Edit2, Trash2, Save, X, Copy, Check } from 'lucide-react';

interface DiscountCode {
  id: string;
  company_id: string;
  code: string;
  validation_method: 'automatic' | 'manual' | 'qr';
  api_endpoint?: string;
  max_uses: number;
  used_count: number;
  is_active: boolean;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  valid_from: string;
  valid_until: string;
}

interface DiscountCodesManagerProps {
  onError: (error: string | null) => void;
}

const inputClass =
  'bg-white/5 border border-white/10 rounded-xl px-3 py-2 placeholder-muted focus:outline-none focus:border-gold/50';

export default function DiscountCodesManager({ onError }: DiscountCodesManagerProps) {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [codes, setCodes] = useState<DiscountCode[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    code: '',
    validation_method: 'automatic' as 'automatic' | 'manual' | 'qr',
    api_endpoint: '',
    max_uses: 100,
    discount_type: 'percentage' as 'percentage' | 'fixed',
    discount_value: 10,
    valid_from: new Date().toISOString().split('T')[0],
    valid_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  });

  useEffect(() => {
    loadCompanies();
  }, []);

  useEffect(() => {
    if (selectedCompanyId) {
      loadCodes();
    }
  }, [selectedCompanyId]);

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

  const loadCodes = async () => {
    if (!selectedCompanyId) return;
    try {
      const data = await api<{ codes: DiscountCode[] }>(`/admin/discount-codes?company_id=${selectedCompanyId}`);
      setCodes(data.codes);
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Errore nel caricamento codici';
      onError(errorMsg);
    }
  };

  const handleEdit = (code: DiscountCode) => {
    setFormData({
      code: code.code,
      validation_method: code.validation_method as 'automatic' | 'manual' | 'qr',
      api_endpoint: code.api_endpoint || '',
      max_uses: code.max_uses,
      discount_type: code.discount_type as 'percentage' | 'fixed',
      discount_value: code.discount_value,
      valid_from: code.valid_from.split('T')[0],
      valid_until: code.valid_until.split('T')[0],
    });
    setEditingId(code.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!formData.code.trim()) {
      onError('Il codice è obbligatorio');
      return;
    }

    if (!selectedCompanyId) {
      onError('Seleziona un azienda');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        company_id: selectedCompanyId,
        valid_from: new Date(formData.valid_from).toISOString(),
        valid_until: new Date(formData.valid_until).toISOString(),
      };

      if (editingId) {
        await api(`/admin/discount-codes/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await api('/admin/discount-codes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await loadCodes();
      setShowForm(false);
      setEditingId(null);
      setFormData({
        code: '',
        validation_method: 'automatic',
        api_endpoint: '',
        max_uses: 100,
        discount_type: 'percentage',
        discount_value: 10,
        valid_from: new Date().toISOString().split('T')[0],
        valid_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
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
    if (!confirm('Vuoi eliminare questo codice?')) return;
    try {
      setSaving(true);
      await api(`/admin/discount-codes/${id}`, { method: 'DELETE' });
      await loadCodes();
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
      code: '',
      validation_method: 'automatic',
      api_endpoint: '',
      max_uses: 100,
      discount_type: 'percentage',
      discount_value: 10,
      valid_from: new Date().toISOString().split('T')[0],
      valid_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    });
  };

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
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
        <h2 className="font-baloo font-bold text-2xl">Gestione Codici Sconto</h2>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-gold hover:bg-gold/90 text-navy-dark font-bold py-2 px-4 rounded-xl transition"
          >
            <Plus className="w-4 h-4" />
            Nuovo Codice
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
          <h3 className="font-baloo font-bold text-lg mb-4">{editingId ? 'Modifica Codice' : 'Nuovo Codice'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input
              type="text"
              placeholder="Codice"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              className={inputClass}
            />
            <select
              value={formData.validation_method}
              onChange={(e) =>
                setFormData({ ...formData, validation_method: e.target.value as 'automatic' | 'manual' | 'qr' })
              }
              className={inputClass}
            >
              <option value="automatic" className="bg-navy-dark">Automatico</option>
              <option value="manual" className="bg-navy-dark">Manuale</option>
              <option value="qr" className="bg-navy-dark">QR Code</option>
            </select>
            <input
              type="number"
              placeholder="Massimo Utilizzi"
              value={formData.max_uses}
              onChange={(e) => setFormData({ ...formData, max_uses: parseInt(e.target.value) })}
              className={inputClass}
            />
            <select
              value={formData.discount_type}
              onChange={(e) =>
                setFormData({ ...formData, discount_type: e.target.value as 'percentage' | 'fixed' })
              }
              className={inputClass}
            >
              <option value="percentage" className="bg-navy-dark">Percentuale</option>
              <option value="fixed" className="bg-navy-dark">Importo Fisso</option>
            </select>
            <input
              type="number"
              placeholder="Valore Sconto"
              value={formData.discount_value}
              onChange={(e) => setFormData({ ...formData, discount_value: parseFloat(e.target.value) })}
              className={inputClass}
            />
            <input
              type="date"
              value={formData.valid_from}
              onChange={(e) => setFormData({ ...formData, valid_from: e.target.value })}
              className={inputClass}
            />
            <input
              type="date"
              value={formData.valid_until}
              onChange={(e) => setFormData({ ...formData, valid_until: e.target.value })}
              className={inputClass}
            />
            {formData.validation_method === 'automatic' && (
              <input
                type="url"
                placeholder="API Endpoint (per validazione automatica)"
                value={formData.api_endpoint}
                onChange={(e) => setFormData({ ...formData, api_endpoint: e.target.value })}
                className={inputClass}
              />
            )}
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

      {/* Codes List */}
      <div className="space-y-3">
        {codes && codes.length > 0 ? (
          codes.map((code) => (
            <div key={code.id} className="glass rounded-2xl p-4 group transition">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3 flex-1">
                  <code className="bg-white/10 px-3 py-1 rounded-lg font-mono text-gold font-bold">
                    {code.code}
                  </code>
                  <button
                    onClick={() => copyCode(code.code, code.id)}
                    className="p-1 hover:bg-white/10 rounded-lg transition text-muted hover:text-white"
                  >
                    {copiedId === code.id ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEdit(code)}
                    className="p-2 hover:bg-white/10 rounded-xl transition text-gold"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(code.id)}
                    className="p-2 hover:bg-red-500/20 rounded-xl transition text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-muted">Tipo:</span>
                  <p className="font-medium">{code.validation_method}</p>
                </div>
                <div>
                  <span className="text-muted">Sconto:</span>
                  <p className="font-medium">
                    {code.discount_value}
                    {code.discount_type === 'percentage' ? '%' : '€'}
                  </p>
                </div>
                <div>
                  <span className="text-muted">Utilizzi:</span>
                  <p className="font-medium">
                    {code.used_count}/{code.max_uses}
                  </p>
                </div>
                <div>
                  <span className="text-muted">Stato:</span>
                  <p className={code.is_active ? 'text-green-400 font-medium' : 'text-red-400 font-medium'}>
                    {code.is_active ? 'Attivo' : 'Disattivo'}
                  </p>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="glass rounded-2xl p-8 text-center">
            <p className="text-muted">Nessun codice per questa azienda</p>
          </div>
        )}
      </div>
    </div>
  );
}
