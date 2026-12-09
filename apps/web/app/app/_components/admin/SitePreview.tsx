'use client';

import { useEffect, useState } from 'react';
import { api, type Company } from '../../../../lib/api';
import { Loader2 } from 'lucide-react';

export default function SitePreview() {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);

  useEffect(() => {
    const loadCompanies = async () => {
      try {
        const data = await api<{ companies: Company[] }>('/admin/companies');
        setCompanies(data.companies);
        if (data.companies.length > 0) {
          setSelectedCompanyId(data.companies[0].id);
        }
      } catch (err) {
        console.error('Failed to load companies:', err);
      } finally {
        setLoading(false);
      }
    };

    loadCompanies();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 text-gold animate-spin" />
      </div>
    );
  }

  const selectedCompany = companies?.find((c) => c.id === selectedCompanyId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Company List Sidebar */}
      <div className="lg:col-span-1">
        <div className="glass rounded-2xl p-4 sticky top-32">
          <h2 className="font-baloo font-bold mb-4">Aziende</h2>
          <div className="space-y-2 max-h-[calc(100vh-200px)] overflow-y-auto">
            {companies?.map((company) => (
              <button
                key={company.id}
                onClick={() => setSelectedCompanyId(company.id)}
                className={`w-full text-left px-3 py-2 rounded-xl transition text-sm ${
                  selectedCompanyId === company.id
                    ? 'bg-gold/20 text-gold border border-gold/40'
                    : 'bg-white/5 text-muted hover:bg-white/10'
                }`}
              >
                <div className="font-medium">{company.name}</div>
                <div className="text-xs opacity-75">{company.prizes?.length || 0} premi</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Preview Section */}
      <div className="lg:col-span-3">
        {selectedCompany ? (
          <div className="glass rounded-2xl overflow-hidden">
            {/* Company Header */}
            <div
              className="h-32 relative"
              style={{
                backgroundColor: selectedCompany.color || '#0a1540',
              }}
            >
              {selectedCompany.logo_url && (
                <img
                  src={selectedCompany.logo_url}
                  alt={selectedCompany.name}
                  className="absolute inset-0 w-full h-full object-cover opacity-20"
                />
              )}
            </div>

            {/* Company Info */}
            <div className="p-6 border-b border-white/10">
              <div className="flex items-start gap-4 mb-4">
                {selectedCompany.logo_url && (
                  <img
                    src={selectedCompany.logo_url}
                    alt={selectedCompany.name}
                    className="w-16 h-16 rounded-xl object-contain bg-white/5 p-2"
                  />
                )}
                <div className="flex-1">
                  <h2 className="font-baloo font-bold text-2xl mb-1">{selectedCompany.name}</h2>
                  <p className="text-muted text-sm mb-3">{selectedCompany.description}</p>
                  <div className="flex gap-3 text-xs">
                    {selectedCompany.website && (
                      <a
                        href={selectedCompany.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gold hover:text-orange"
                      >
                        🌐 Sito Web
                      </a>
                    )}
                    {selectedCompany.instagram && (
                      <a
                        href={selectedCompany.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gold hover:text-orange"
                      >
                        📱 Instagram
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Prizes Grid */}
            <div className="p-6">
              <h3 className="font-baloo font-bold mb-4">Premi ({selectedCompany.prizes?.length || 0})</h3>
              {selectedCompany.prizes && selectedCompany.prizes.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {selectedCompany.prizes.map((prize) => (
                    <div
                      key={prize.id}
                      className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl p-3 transition"
                    >
                      <div className="font-medium text-sm">{prize.name}</div>
                      {prize.weight && (
                        <div className="text-xs text-muted mt-1">Peso: {prize.weight}</div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted text-sm">Nessun premio ancora</p>
              )}
            </div>
          </div>
        ) : (
          <div className="glass rounded-2xl p-8 text-center">
            <p className="text-muted">Nessuna azienda disponibile</p>
          </div>
        )}
      </div>
    </div>
  );
}
