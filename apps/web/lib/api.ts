export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5555';

export type Prize = { id: string; name: string; weight?: number; display_order?: number };

export type Company = {
  id: string;
  name: string;
  description: string | null;
  website: string | null;
  instagram: string | null;
  logo_url: string | null;
  color: string | null;
  is_partner?: boolean;
  custom_wheel?: boolean;
  is_sponsor?: boolean;
  partner_tagline?: string | null;
  partner_story?: string | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  cover_url?: string | null;
  city?: string | null;
  featured_order?: number | null;
  address?: string | null;
  postal_code?: string | null;
  province?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  public_email?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
  opening_hours?: string | null;
  lose_chance?: number;
  win_message?: string | null;
  lose_message?: string | null;
  prizes: Prize[];
};

export type CategoryRef = { id: string; name: string; slug: string; parent_id?: string | null };

export type SpinResult = {
  id: string;
  company_id: string;
  prize_id: string;
  code: string;
  coupon_code?: string | null;
  won_at: string;
  expires_at: string;
  prize: Prize;
  company: { id: string; name: string; website: string | null };
  next_spin_at: string;
  won?: true;
  message?: string | null;
  draw?: { id: string; name: string; prize_name: string; tickets: number } | null;
};

// Giro senza vincita (solo se l'azienda ha configurato una probabilità di "non vinci")
export type SpinLoss = {
  won: false;
  company_id: string;
  company: { id: string; name: string; website: string | null };
  message: string | null;
  next_spin_at: string;
};

export type UserPremio = {
  id: string;
  code: string;
  coupon_code?: string | null;
  won_at: string;
  expires_at: string;
  used: boolean;
  prize: Prize;
  company: { id: string; name: string; website: string | null; color: string | null };
};

export type LeaderboardType = 'premi' | 'spin';
export type LeaderboardEntry =
  | { nome: string; prize_name: string; company_name: string; total_premi: number }
  | { nome: string; total_spins: number };

export class ApiError extends Error {
  constructor(message: string, public status: number, public data: Record<string, unknown>) {
    super(message);
  }
}

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem('token'));

export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('demo');
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('Server non raggiungibile. Riprova tra poco.', 0, {});
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error || 'Qualcosa è andato storto. Riprova.', response.status, data);
  return data as T;
}

// Colore stabile per azienda quando il DB non ne definisce uno
const PALETTE = ['#fb621f', '#ffc01c', '#67b369', '#1771bd', '#e0457b', '#8b5cf6', '#14b8a6', '#f97316', '#0ea5e9', '#ef4444'];
export function companyColor(company: { id: string; color: string | null }, index: number) {
  return company.color || PALETTE[index % PALETTE.length];
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
