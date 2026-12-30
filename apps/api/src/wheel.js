// Motore di estrazione: fascia -> azienda -> premio, con budget giornaliero (pacing).
// Stessa logica del simulatore (scripts/wheel-sim.mjs, strategia "paced").
import crypto from 'node:crypto';

export const DEFAULT_SETTINGS = {
  // quota di vincite per fascia (somma 100%). La fascia 1 prende il resto quando la scorta delle altre non basta
  tier_caps: { 1: 0.55, 2: 0.3, 3: 0.12, 4: 0.03 },
  min_companies: 1,
  max_companies: 7,
  min_prizes: 1,
  max_prizes: 10,
  enforce_limits: false,
};

// Traffico tipico per ora locale italiana; qui convertito in ore UTC (picco serale)
const LOCAL_PROFILE = [1, 0.5, 0.3, 0.2, 0.2, 0.4, 1, 2, 3, 3.5, 3.5, 4, 5, 4, 3.5, 3.5, 4, 5, 6, 7, 8, 8, 6, 3];
const DEFAULT_PROFILE = Array.from({ length: 24 }, (_, h) => LOCAL_PROFILE[(h + 2) % 24]);
const HORIZON_DAYS = 30; // premio senza data di fine: la scorta si spalma su 30 giorni
const MIN_FORECAST = 20; // giri/giorno minimi assunti se non c'è storico

const missingTable = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205');
const missingColumn = (e) => !!e && (e.code === '42703' || e.code === 'PGRST204' || /column|schema cache/i.test(e.message || ''));
const todayStr = () => new Date().toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// Motivo per cui un'azienda NON è visibile al pubblico / nella ruota in base allo stato sponsor (null = visibile)
export function sponsorHiddenReason(c, today = new Date().toISOString().slice(0, 10)) {
  if (c.is_platform) return null;
  const st = c.sponsor_status || 'attiva';
  const label = { lead: 'lead', trattativa: 'in trattativa', pausa: 'in pausa', scaduta: 'scaduta' }[st];
  if (st !== 'attiva') return `sponsor ${label || st}`;
  if (c.sponsor_start && c.sponsor_start > today) return `sponsor che inizia il ${c.sponsor_start}`;
  if (c.sponsor_end && c.sponsor_end < today) return `sponsor scaduto il ${c.sponsor_end}`;
  return null;
}

export function createWheel(supabase) {
  let settingsCache = { at: 0, value: DEFAULT_SETTINGS };
  const trafficCache = new Map(); // chiave pool -> { at, profile, avg }

  async function getSettings(force = false) {
    if (!force && Date.now() - settingsCache.at < 30000) return settingsCache.value;
    const { data, error } = await supabase.from('wheel_settings').select('*').eq('id', 1).maybeSingle();
    if (error && !missingTable(error)) throw error;
    const value = { ...DEFAULT_SETTINGS, ...(data || {}) };
    value.tier_caps = { ...DEFAULT_SETTINGS.tier_caps, ...(data?.tier_caps || {}) };
    settingsCache = { at: Date.now(), value };
    return value;
  }

  async function saveSettings(patch) {
    const { data, error } = await supabase
      .from('wheel_settings')
      .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() })
      .select()
      .single();
    if (error) throw error;
    settingsCache = { at: 0, value: DEFAULT_SETTINGS };
    return data;
  }

  // Traffico atteso del pool: profilo orario (ultimi 7 giorni) e giri medi al giorno
  async function traffic(companyIds, key) {
    const hit = trafficCache.get(key);
    if (hit && Date.now() - hit.at < 5 * 60000) return hit;
    let profile = DEFAULT_PROFILE;
    let avg = 0;
    try {
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      const { data, error } = await supabase
        .from('events')
        .select('created_at')
        .in('type', ['spin', 'spin_lose'])
        .in('company_id', companyIds)
        .gte('created_at', since)
        .limit(20000);
      if (!error && data?.length) {
        const buckets = new Array(24).fill(0);
        for (const r of data) buckets[new Date(r.created_at).getUTCHours()] += 1;
        const first = Math.min(...data.map((r) => Date.parse(r.created_at)));
        const days = Math.min(7, Math.max(1, Math.ceil((Date.now() - first) / 86400000)));
        avg = data.length / days;
        if (data.length >= 200) profile = buckets.map((b, i) => b + DEFAULT_PROFILE[i] * 0.2); // smorza i buchi
      }
    } catch {
      /* usa i default */
    }
    const value = { at: Date.now(), profile, avg };
    trafficCache.set(key, value);
    return value;
  }

  // Carica la ruota: UNA RUOTA PER SOTTOCATEGORIA. Le aziende che hanno solo la categoria
  // (nessuna sottocategoria) stanno nella ruota "Altro" della loro categoria.
  // `wheelOverride` è l'id di una sottocategoria (ruota della sottocategoria) oppure di una categoria (ruota "Altro").
  async function loadPool(companyId, wheelOverride = null, solo = false) {
    const settings = await getSettings();
    let subId = null;
    let catId = null;
    if (wheelOverride) {
      const { data: row, error } = await supabase.from('categories').select('id, parent_id').eq('id', wheelOverride).maybeSingle();
      if (error) throw error;
      if (!row) return { error: 'Ruota non trovata', status: 404 };
      if (row.parent_id) { subId = row.id; catId = row.parent_id; } else { catId = row.id; }
    } else {
      let anchor = await supabase.from('companies').select('id, category_id, subcategory_id').eq('id', companyId).maybeSingle();
      if (anchor.error && missingColumn(anchor.error)) anchor = await supabase.from('companies').select('id').eq('id', companyId).maybeSingle();
      if (anchor.error) throw anchor.error;
      if (!anchor.data) return { error: 'Azienda non trovata', status: 404 };
      catId = anchor.data.category_id ?? null;
      subId = anchor.data.subcategory_id ?? null;
      if (subId && !catId) catId = null;
    }
    // chiave della ruota: sottocategoria, oppure "altro" della categoria, oppure nessuna
    const kind = subId ? 'sub' : catId ? 'altro' : 'none';
    const categoryId = subId || catId || null; // id della riga categories che dà il nome alla ruota
    const wheelKey = solo ? `solo:${companyId}` : (subId || (catId ? `altro:${catId}` : 'none'));

    let q = supabase.from('companies').select('*');
    if (subId) q = q.eq('subcategory_id', subId);
    else if (catId) q = q.eq('category_id', catId).is('subcategory_id', null);
    else q = q.is('category_id', null);
    let comp = await q;
    if (comp.error && missingColumn(comp.error) && companyId) comp = await supabase.from('companies').select('*').eq('id', companyId);
    if (comp.error) throw comp.error;
    const companies = comp.data.filter((c) => (!solo || c.id === companyId) && c.wheel_active !== false && !sponsorHiddenReason(c));
    const ids = companies.map((c) => c.id);
    if (!ids.length) return { companies: [], prizes: [], categoryId, parentId: catId, kind, wheelKey, settings };

    const pz = await supabase.from('prizes').select('*').in('company_id', ids).eq('is_active', true);
    if (pz.error) throw pz.error;
    const t = todayStr();
    let prizes = pz.data.filter((p) => (!p.available_from || p.available_from <= t) && (!p.available_until || p.available_until >= t));
    if (settings.enforce_limits) {
      const count = new Map();
      for (const p of pz.data) count.set(p.company_id, (count.get(p.company_id) || 0) + 1);
      const ok = new Set([...count].filter(([, n]) => n >= settings.min_prizes).map(([id]) => id));
      prizes = prizes.filter((p) => ok.has(p.company_id));
    }
    // i premi-biglietto (collegati a un'estrazione finale) entrano in ogni ruota
    let ticketCompanies = [];
    const tk = solo ? { data: [] } : await supabase.from('prizes').select('*').not('draw_id', 'is', null).eq('is_active', true);
    if (!tk.error && tk.data?.length) {
      const have = new Set(prizes.map((p) => p.id));
      const extra = tk.data.filter((p) => !have.has(p.id) && (!p.available_from || p.available_from <= t) && (!p.available_until || p.available_until >= t));
      if (extra.length) {
        const cids = [...new Set(extra.map((p) => p.company_id))];
        const cc = await supabase.from('companies').select('*').in('id', cids);
        if (!cc.error) {
          ticketCompanies = cc.data.filter((c) => c.wheel_active !== false);
          const okIds = new Set(ticketCompanies.map((c) => c.id));
          prizes = prizes.concat(extra.filter((p) => okIds.has(p.company_id)));
        }
      }
    }
    prizes = prizes.map((p) => ({ ...p, tier: p.tier || 1, remaining: p.quantity == null ? Infinity : Math.max(p.quantity - (p.won_count || 0), 0) }));

    // vincite di oggi per premio
    const ds = await supabase.from('prize_day_stats').select('prize_id, wins').eq('day', t).in('prize_id', prizes.map((p) => p.id));
    const winsToday = new Map();
    if (!ds.error) for (const r of ds.data) winsToday.set(r.prize_id, r.wins);

    // giri di oggi nel pool, per correggere la stima se il traffico sale all'improvviso
    let spinsToday = 0;
    const startDay = `${t}T00:00:00.000Z`;
    const sc = await supabase
      .from('events').select('*', { count: 'exact', head: true })
      .in('type', ['spin', 'spin_lose']).in('company_id', ids).gte('created_at', startDay);
    if (!sc.error) spinsToday = sc.count || 0;

    const tr = await traffic(ids, wheelKey);
    const known = new Set(companies.map((c) => c.id));
    const allCompanies = companies.concat(ticketCompanies.filter((c) => !known.has(c.id)));
    return { companies: allCompanies, prizes, categoryId, parentId: catId, kind, wheelKey, settings, winsToday, spinsToday, traffic: tr, today: t };
  }

  // Probabilità reale di ciascuna fascia in questo istante (budget del giorno / giri attesi)
  function tierProbabilities(pool, now = new Date()) {
    const { prizes, winsToday, settings, traffic: tr, spinsToday, today } = pool;
    const prof = tr.profile;
    const sum = prof.reduce((a, b) => a + b, 0);
    const share = prof.map((x) => x / sum);
    const h = now.getUTCHours();
    const frac = now.getUTCMinutes() / 60;
    const remainingShare = share[h] * (1 - frac) + share.slice(h + 1).reduce((a, b) => a + b, 0);
    const passed = 1 - remainingShare;
    const forecast = Math.max(tr.avg, spinsToday / Math.max(passed, 0.05), MIN_FORECAST);
    const expectedRemaining = Math.max(forecast * remainingShare, 1);

    const probs = {};
    for (const tier of [1, 2, 3, 4]) {
      const cap = Number(settings.tier_caps[tier]) || 0;
      const all = prizes.filter((p) => p.tier === tier);
      if (!all.some((p) => p.remaining > 0) || cap <= 0) { probs[tier] = 0; continue; }
      // budget del giorno a livello di fascia: somma dei budget dei premi meno le vincite già date oggi
      let budget = 0;
      for (const p of all) {
        if (p.remaining === Infinity) { budget = Infinity; break; }
        const wt = winsToday.get(p.id) || 0;
        const daysLeft = p.available_until ? Math.max(1, daysBetween(today, p.available_until) + 1) : HORIZON_DAYS;
        budget += (p.remaining + wt) / daysLeft - wt;
      }
      probs[tier] = budget === Infinity ? cap : Math.min(cap, Math.max(budget, 0) / expectedRemaining);
    }
    // la fascia 1 (premi piccoli) assorbe tutto il resto: ogni giro vince sempre
    probs[1] = Math.max(0, 1 - probs[2] - probs[3] - probs[4]);
    return { probs, forecast, expectedRemaining };
  }

  // Prenota un esemplare di un premio della fascia indicata (atomico; riprova se qualcuno lo ha appena preso)
  async function claimFromTier(pool, tier, meta) {
    const excluded = new Set();
    for (let attempt = 0; attempt < 6; attempt++) {
      const list = pool.prizes.filter((p) => p.tier === tier && p.remaining > 0 && !excluded.has(p.id));
      const byCompany = new Map();
      for (const p of list) byCompany.set(p.company_id, [...(byCompany.get(p.company_id) || []), p]);
      const cids = [...byCompany.keys()];
      if (!cids.length) break;
      const cid = cids[crypto.randomInt(cids.length)];
      const options = byCompany.get(cid);
      const prize = options[crypto.randomInt(options.length)];
      const { data: ok, error } = await supabase.rpc('claim_prize_unit', { p_prize: prize.id });
      if (error) {
        if (missingColumn(error) || error.code === '42883' || error.code === 'PGRST202') {
          return { won: false, meta, error: 'Esegui la migrazione 008_wheel_tiers.sql su Supabase' };
        }
        throw error;
      }
      if (ok) {
        const company = pool.companies.find((c) => c.id === cid);
        return { won: true, tier, prize, company, meta: { ...meta, tier, prize_id: prize.id } };
      }
      excluded.add(prize.id);
    }
    return null;
  }

  // Estrae l'esito. OGNI GIRO VINCE: se l'estrazione per fasce non assegna nulla (o il premio estratto
  // è finito nel frattempo) si ripiega sulle fasce più basse che hanno ancora premi disponibili.
  async function draw(pool, now = new Date()) {
    const { probs, forecast } = tierProbabilities(pool, now);
    const u = crypto.randomInt(1_000_000_000) / 1_000_000_000;
    let acc = 0;
    let tier = 0;
    for (const t of [1, 2, 3, 4]) {
      acc += probs[t];
      if (u < acc) { tier = t; break; }
    }
    const meta = { category_id: pool.categoryId, pool_size: pool.companies.length, probs, forecast: Math.round(forecast) };
    const order = [];
    if (tier) order.push(tier);
    for (const t of [1, 2, 3, 4]) if (!order.includes(t)) order.push(t);
    for (const t of order) {
      if (!pool.prizes.some((p) => p.tier === t && p.remaining > 0)) continue;
      const r = await claimFromTier(pool, t, t === tier ? meta : { ...meta, guaranteed: true });
      if (r) return r;
    }
    return { won: false, meta };
  }

  async function releasePrize(prizeId) {
    await supabase.rpc('release_prize_unit', { p_prize: prizeId });
  }

  return { getSettings, saveSettings, loadPool, tierProbabilities, draw, releasePrize };
}
