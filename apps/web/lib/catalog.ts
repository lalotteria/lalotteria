import { API_URL, type Company } from './api';

export type CatalogCategory = {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  icon: string | null;
  display_order: number;
  count: number;
  other_count?: number;
  children?: CatalogCategory[];
};

// minuscolo, senza accenti: "Caffè" == "caffe"
export const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function companyMatches(c: Company, q: string, cats: CatalogCategory[]) {
  const needle = norm(q);
  if (!needle) return true;
  const catNames = cats
    .flatMap((t) => [t, ...(t.children ?? [])])
    .filter((t) => t.id === c.category_id || t.id === c.subcategory_id)
    .map((t) => t.name);
  const hay = norm([c.name, c.description ?? '', c.city ?? '', ...catNames, ...c.prizes.map((p) => p.name)].join(' '));
  return needle.split(/\s+/).every((word) => hay.includes(word));
}

export function categoryLabel(c: Company, cats: CatalogCategory[]) {
  const flat = cats.flatMap((t) => [t, ...(t.children ?? [])]);
  return flat.find((t) => t.id === c.subcategory_id)?.name ?? flat.find((t) => t.id === c.category_id)?.name ?? null;
}

// Tracciamento eventi (anonimo, mai bloccante)
function sessionId() {
  try {
    let id = localStorage.getItem('sid');
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('sid', id);
    }
    return id;
  } catch {
    return undefined;
  }
}

export function track(type: 'visit' | 'search' | 'category_view' | 'company_view' | 'play_click' | 'share', companyId?: string, meta?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    const token = localStorage.getItem('token');
    void fetch(`${API_URL}/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify({ type, company_id: companyId, session_id: sessionId(), meta }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignora */
  }
}
