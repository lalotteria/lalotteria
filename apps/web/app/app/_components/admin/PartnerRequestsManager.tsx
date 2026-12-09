'use client';

import { useEffect, useState } from 'react';
import { api, type Company } from '../../../../lib/api';
import { Loader2, Check, X, Mail } from 'lucide-react';

interface PartnerRequest {
  id: string;
  company_name: string;
  contact_email: string;
  contact_name: string;
  status: 'pending' | 'approved' | 'rejected';
  notes: string;
  created_at: string;
}

interface PartnerRequestsManagerProps {
  onError: (error: string | null) => void;
}

export default function PartnerRequestsManager({ onError }: PartnerRequestsManagerProps) {
  const [requests, setRequests] = useState<PartnerRequest[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<PartnerRequest | null>(null);
  const [notes, setNotes] = useState('');
  const [password, setPassword] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState('');

  useEffect(() => {
    loadRequests();
    api<{ companies: Company[] }>('/admin/companies').then((d) => setCompanies(d.companies)).catch(() => {});
  }, []);

  const loadRequests = async () => {
    try {
      setLoading(true);
      const data = await api<{ requests: PartnerRequest[] }>('/admin/partner-requests');
      setRequests(data.requests);
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Errore nel caricamento';
      onError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    if (password.length < 12) {
      onError('Imposta una password di almeno 12 caratteri per l\'account del partner');
      return;
    }
    try {
      setProcessing(id);
      await api(`/admin/partner-requests/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ notes, password, ...(companyId && { company_id: companyId }) }),
      });
      await loadRequests();
      setSelectedRequest(null);
      setNotes('');
      setPassword('');
      setCompanyId('');
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Errore nell'approvazione";
      onError(errorMsg);
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (id: string) => {
    try {
      setProcessing(id);
      await api(`/admin/partner-requests/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      });
      await loadRequests();
      setSelectedRequest(null);
      setNotes('');
      onError(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Errore nel rifiuto';
      onError(errorMsg);
    } finally {
      setProcessing(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-gold animate-spin" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Requests List */}
      <div className="lg:col-span-2">
        <h2 className="font-baloo font-bold text-2xl mb-6">Richieste Partner</h2>
        <div className="space-y-3">
          {requests && requests.length > 0 ? (
            requests.map((request) => (
              <button
                key={request.id}
                onClick={() => {
                  setSelectedRequest(request);
                  setNotes(request.notes || '');
                }}
                className={`w-full text-left glass rounded-2xl p-4 transition hover:border-gold/50 ${
                  selectedRequest?.id === request.id ? 'border-gold/50' : ''
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h3 className="font-bold">{request.company_name}</h3>
                    <p className="text-sm text-muted">{request.contact_name}</p>
                  </div>
                  <div
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      request.status === 'pending'
                        ? 'bg-gold/20 text-gold'
                        : request.status === 'approved'
                          ? 'bg-green-500/20 text-green-400'
                          : 'bg-red-500/20 text-red-400'
                    }`}
                  >
                    {request.status === 'pending' ? 'In Attesa' : request.status === 'approved' ? 'Approvata' : 'Rifiutata'}
                  </div>
                </div>
                <p className="text-xs text-muted flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  {request.contact_email}
                </p>
              </button>
            ))
          ) : (
            <div className="glass rounded-2xl p-8 text-center">
              <p className="text-muted">Nessuna richiesta partner</p>
            </div>
          )}
        </div>
      </div>

      {/* Details Panel */}
      {selectedRequest && (
        <div className="lg:col-span-1">
          <div className="glass rounded-2xl p-6 sticky top-32">
            <h3 className="font-baloo font-bold mb-4">Dettagli Richiesta</h3>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-xs font-medium text-muted">Azienda</label>
                <p className="font-medium">{selectedRequest.company_name}</p>
              </div>
              <div>
                <label className="text-xs font-medium text-muted">Nome Contatto</label>
                <p className="font-medium">{selectedRequest.contact_name}</p>
              </div>
              <div>
                <label className="text-xs font-medium text-muted">Email</label>
                <a href={`mailto:${selectedRequest.contact_email}`} className="text-gold hover:text-orange text-sm">
                  {selectedRequest.contact_email}
                </a>
              </div>
              <div>
                <label className="text-xs font-medium text-muted">Data Richiesta</label>
                <p className="text-sm">
                  {new Date(selectedRequest.created_at).toLocaleDateString('it-IT', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
            </div>

            {selectedRequest.status === 'pending' && (
              <>
                <textarea
                  placeholder="Note (opzionali)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 placeholder-muted focus:outline-none focus:border-gold/50 mb-3 text-sm"
                  rows={4}
                />

                <label className="text-xs font-medium text-muted">Azienda</label>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 focus:outline-none focus:border-gold/50 mb-1 mt-1 text-sm"
                >
                  <option value="" className="bg-navy-dark">Crea nuova azienda &quot;{selectedRequest.company_name}&quot;</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id} className="bg-navy-dark">Collega a: {c.name}</option>
                  ))}
                </select>
                <p className="text-xs text-muted mb-3">Se l&apos;azienda esiste già scegli quella: verrà segnata come partner, senza duplicati.</p>

                <input
                  type="text"
                  placeholder="Password per il partner (min. 12 caratteri)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 placeholder-muted focus:outline-none focus:border-gold/50 mb-1 text-sm"
                />
                <p className="text-xs text-muted mb-3">Serve solo per Approva. Comunicala tu al partner insieme all&apos;email di accesso.</p>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleApprove(selectedRequest.id)}
                    disabled={processing === selectedRequest.id}
                    className="flex-1 flex items-center justify-center gap-2 bg-green-500/20 hover:bg-green-500/30 disabled:opacity-50 text-green-400 font-bold py-2 px-3 rounded-xl transition text-sm"
                  >
                    {processing === selectedRequest.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    Approva
                  </button>
                  <button
                    onClick={() => handleReject(selectedRequest.id)}
                    disabled={processing === selectedRequest.id}
                    className="flex-1 flex items-center justify-center gap-2 bg-red-500/20 hover:bg-red-500/30 disabled:opacity-50 text-red-400 font-bold py-2 px-3 rounded-xl transition text-sm"
                  >
                    {processing === selectedRequest.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <X className="w-4 h-4" />
                    )}
                    Rifiuta
                  </button>
                </div>
              </>
            )}

            {selectedRequest.status !== 'pending' && (
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-sm">
                <p className="text-muted mb-2">
                  <strong>Stato:</strong>{' '}
                  <span className={selectedRequest.status === 'approved' ? 'text-green-400' : 'text-red-400'}>
                    {selectedRequest.status === 'approved' ? 'Approvata' : 'Rifiutata'}
                  </span>
                </p>
                {selectedRequest.notes && (
                  <p className="text-muted">
                    <strong>Note:</strong> {selectedRequest.notes}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
