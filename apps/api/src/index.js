import dotenv from 'dotenv';
// Carica il file .env corretto in base a NODE_ENV
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env.local';
dotenv.config({ path: envFile });
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { z } from 'zod';
import { createWheel, sponsorHiddenReason } from './wheel.js';
import { registerDemo, demoGuard } from './demo.js';

const app = express();
const PORT = process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 5555 : 5555; // in locale resta 5555; gli host (Render, Railway…) impostano PORT

// ========== VALIDAZIONE SCHEMA ==========
// versione dei testi legali accettati all'iscrizione (aggiornala quando cambiano)
const PRIVACY_VERSION = '2026-12';

const signupSchema = z.object({
  email: z.string()
    .email('Email non valida')
    .max(255, 'Email troppo lunga'),
  password: z.string()
    .min(12, 'Password deve essere almeno 12 caratteri')
    .regex(/[A-Z]/, 'Password deve contenere almeno una maiuscola')
    .regex(/[a-z]/, 'Password deve contenere almeno una minuscola')
    .regex(/[0-9]/, 'Password deve contenere almeno un numero')
    .regex(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/, 'Password deve contenere almeno un simbolo'),
  nome: z.string()
    .min(2, 'Nome deve essere almeno 2 caratteri')
    .max(100, 'Nome troppo lungo')
    .regex(/^[a-zA-ZÀ-ÿ\s']+$/, 'Nome contiene caratteri non validi'),
  cognome: z.string().trim().max(100, 'Cognome troppo lungo').regex(/^[a-zA-ZÀ-ÿ\s'-]*$/, 'Cognome contiene caratteri non validi').optional(),
  phone: z.string().trim().max(30, 'Telefono troppo lungo').regex(/^[0-9+()\s-]*$/, 'Telefono non valido').optional(),
  marketing_consent: z.boolean().optional(),
  // consenso (privacy policy) a essere contattato dalle aziende di cui vinci un premio
  partner_contact_consent: z.boolean().optional(),
  // accettazione di termini e privacy (obbligatoria) e conferma di maggiore età
  terms_accepted: z.literal(true, { error: 'Devi accettare Termini e Informativa privacy' }),
  city: z.string().trim().max(80, 'Città troppo lunga').optional(),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data di nascita non valida').optional(),
  ref: z.string().trim().max(20).optional(),
});

const loginSchema = z.object({
  email: z.string().email('Email non valida'),
  password: z.string().min(1, 'Password obbligatoria'),
});

// Middleware di validazione
const validateBody = (schema) => (req, res, next) => {
  try {
    req.validated = schema.parse(req.body);
    next();
  } catch (err) {
    if (err.issues) {
      const errors = err.issues.map((e) => `${e.path.join('.')}: ${e.message}`);
      return res.status(400).json({ error: 'Validazione fallita', details: errors });
    }
    res.status(400).json({ error: 'Errore di validazione' });
  }
};

app.use(helmet());
app.use(cors({ origin: (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map((u) => u.trim()), credentials: true }));
// il caricamento di logo/copertina manda l'immagine in base64: serve un limite più alto solo su quella rotta
const jsonSmall = express.json();
const jsonBig = express.json({ limit: '8mb' });
app.use((req, res, next) => (req.path === '/partner/upload' ? jsonBig(req, res, next) : jsonSmall(req, res, next)));

// Registro: errori del server (5xx) e azioni di modifica fatte dagli admin, salvati in `events`
app.use((req, res, next) => {
  const origJson = res.json.bind(res);
  let errMsg = null;
  res.json = (body) => {
    if (res.statusCode >= 500 && body && typeof body.error === 'string') errMsg = body.error;
    return origJson(body);
  };
  res.on('finish', () => {
    try {
      const path = req.originalUrl.split('?')[0].slice(0, 200);
      if (res.statusCode >= 500) {
        logEvent({ type: 'api_error', user_id: req.user?.id ?? null, meta: { method: req.method, path, status: res.statusCode, message: (errMsg || '').slice(0, 300) } });
      } else if (req.method !== 'GET' && path.startsWith('/admin/') && res.statusCode < 400 && req.user?.id) {
        logEvent({ type: 'admin_action', user_id: req.user.id, meta: { method: req.method, path, status: res.statusCode } });
      }
    } catch {
      /* ignora */
    }
  });
  next();
});

// Rate limiting config
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: 1000, // max 1000 richieste per IP ogni 15 minuti (il pannello admin ne fa molte)
  message: { error: 'Troppe richieste, riprova tra qualche minuto' },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: 5, // max 5 tentativi
  message: { error: 'Troppi tentativi, riprova più tardi' },
  skipSuccessfulRequests: true, // non contare i login riusciti
});

const spinLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: 2, // max 2 spin al minuto
  message: { error: 'Troppi spin, aspetta un momento' },
  skip: (req) => !req.user, // saltalo se non autenticato
});

// Apply global limiter
app.use(globalLimiter);

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// TEST ENDPOINT - Dimostra validazione senza rate limiting
app.post('/test/validate-signup', validateBody(signupSchema), (req, res) => {
  res.json({
    success: true,
    message: 'Input valido! Avrebbe superato il DB check',
    validated_data: {
      email: req.validated.email,
      nome: req.validated.nome,
      password_strength: '✓ Strong (12+ char, mixed case, numbers, symbols)'
    }
  });
});

// POST /auth/signup
const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newReferralCode = () => Array.from(crypto.randomBytes(8), (b) => REFERRAL_ALPHABET[b % REFERRAL_ALPHABET.length]).join('');
const REFERRAL_GOAL = 3; // amici da invitare per ottenere una spin gratuita

// Ogni REFERRAL_GOAL amici registrati = 1 spin gratuita (mai bloccante per la registrazione)
const rewardReferrer = async (referrerId) => {
  try {
    const { count } = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('referred_by', referrerId);
    const { data: ref } = await supabase.from('users').select('bonus_spins, referral_rewarded').eq('id', referrerId).maybeSingle();
    if (!ref) return;
    const due = Math.floor((count || 0) / REFERRAL_GOAL) - (ref.referral_rewarded || 0);
    if (due > 0) {
      await supabase
        .from('users')
        .update({ bonus_spins: (ref.bonus_spins || 0) + due, referral_rewarded: (ref.referral_rewarded || 0) + due })
        .eq('id', referrerId);
    }
  } catch {
    /* ignora */
  }
};

app.post('/auth/signup', authLimiter, validateBody(signupSchema), async (req, res) => {
  try {
    const { email, password, nome, cognome, phone, marketing_consent, partner_contact_consent, city, birth_date, ref } = req.validated;

    const hashedPassword = await bcryptjs.hash(password, 10);

    // Referrer (opzionale): codice valido di un altro utente
    let referrerId = null;
    if (ref) {
      const { data: refUser } = await supabase.from('users').select('id').eq('referral_code', ref.toUpperCase()).maybeSingle();
      referrerId = refUser?.id ?? null;
    }

    const base = { email, password_hash: hashedPassword, nome };
    const extended = stripUndefined({
      ...base,
      cognome: cognome || undefined,
      phone: phone || undefined,
      marketing_consent: marketing_consent === true ? true : undefined,
      referred_by: referrerId || undefined,
    });
    // dati per le aziende partner (migrazione 013): se le colonne non ci sono, il retry sotto li scarta
    const partnerFields = stripUndefined({
      city: city || undefined,
      birth_date: birth_date && !Number.isNaN(Date.parse(birth_date)) ? birth_date : undefined,
      partner_contact_consent: partner_contact_consent === true ? true : undefined,
      consent_at: partner_contact_consent === true ? new Date().toISOString() : undefined,
      terms_accepted_at: new Date().toISOString(),
      privacy_version: PRIVACY_VERSION,
    });

    let data;
    let error;
    // referral_code è unique: in caso di collisione (rarissima) riprova
    for (let attempt = 0; attempt < 3; attempt++) {
      ({ data, error } = await supabase.from('users').insert([{ ...extended, ...partnerFields, referral_code: newReferralCode() }]).select());
      if (error && isMissingColumn(error) && Object.keys(partnerFields).length) {
        ({ data, error } = await supabase.from('users').insert([{ ...extended, referral_code: newReferralCode() }]).select());
      }
      if (!error || error.code !== '23505' || /email/i.test(error.message || '')) break;
    }
    // Migrazione 006 non ancora eseguita: iscrizione con i soli campi di base
    if (error && isMissingColumn(error)) ({ data, error } = await supabase.from('users').insert([base]).select());

    if (error) throw error;

    if (referrerId) await rewardReferrer(referrerId);

    const role = data[0].role || 'user';
    const token = jwt.sign({ id: data[0].id, email, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: data[0].id, email, nome, role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /auth/login
app.post('/auth/login', authLimiter, validateBody(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.validated;

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (error || !data) return res.status(401).json({ error: 'Credenziali non valide' });

    const passwordValid = await bcryptjs.compare(password, data.password_hash);
    if (!passwordValid) return res.status(401).json({ error: 'Credenziali non valide' });
    if (data.is_active === false) return res.status(403).json({ error: 'Account disattivato' });

    const role = data.role || 'user';
    const token = jwt.sign({ id: data.id, email, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: data.id, email, nome: data.nome, role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AUTH MIDDLEWARE: l'utente arriva dal JWT, mai dal body
const requireAuth = (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Non autenticato' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Sessione scaduta, accedi di nuovo' });
  }
};

const PRIZE_TTL_DAYS = 30;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // niente 0/O/1/I

const nextUtcMidnight = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toISOString();
};

const generateCode = () => {
  const bytes = crypto.randomBytes(8);
  const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `LOT-${chars.slice(0, 4)}-${chars.slice(4)}`;
};

// ========== COLLABORAZIONE: regole dei codici premio (le decide solo l'admin) ==========
const COLLAB_TYPES = ['apparizione', 'collaborazione', 'sponsor', 'scambio'];
const COLLAB_DEFAULT = {
  custom_wheel: false,
  custom_wheel_fee: null,
  contract_type: 'collaborazione', code_prefix: 'LOT', code_style: 'random', code_length: 8, code_group: 4,
  serial_pad: 5, serial_next: 1, ttl_days: PRIZE_TTL_DAYS, coupon_mode: 'none', fixed_coupon: null, notes: null,
};
const cleanPrefix = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

// Stesso schema dell'anteprima mostrata in admin: PREFISSO-CORPO (casuale a gruppi, oppure seriale con zeri)
const buildCode = (rule, serial) => {
  const prefix = cleanPrefix(rule.code_prefix) || 'LOT';
  let body;
  if (rule.code_style === 'sequential') {
    body = String(serial ?? rule.serial_next ?? 1).padStart(rule.serial_pad || 5, '0');
  } else {
    const bytes = crypto.randomBytes(rule.code_length || 8);
    const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]);
    const g = rule.code_group || 0;
    if (!g) body = chars.join('');
    else {
      const parts = [];
      for (let i = 0; i < chars.length; i += g) parts.push(chars.slice(i, i + g).join(''));
      body = parts.join('-');
    }
  }
  return `${prefix}-${body}`;
};

const loadCollab = async (companyId) => {
  try {
    const { data, error } = await supabase.from('collaborations').select('*').eq('company_id', companyId).maybeSingle();
    if (error || !data) return { ...COLLAB_DEFAULT, exists: false };
    return { ...COLLAB_DEFAULT, ...data, exists: true };
  } catch { return { ...COLLAB_DEFAULT, exists: false }; }
};

// prende il prossimo numero di serie in modo sicuro anche con più giocate contemporanee
const takeSerial = async (companyId, rule) => {
  if (!rule.exists) return null;
  for (let i = 0; i < 8; i++) {
    const { data: cur } = await supabase.from('collaborations').select('serial_next').eq('company_id', companyId).maybeSingle();
    const n = Number(cur?.serial_next ?? rule.serial_next ?? 1);
    const { data: upd } = await supabase.from('collaborations').update({ serial_next: n + 1 }).eq('company_id', companyId).eq('serial_next', n).select('serial_next');
    if (upd?.length) return n;
  }
  return null;
};

// assegna alla vincita un codice sconto dall'elenco caricato dall'admin
const claimCoupon = async (companyId, winId) => {
  for (let i = 0; i < 4; i++) {
    const { data: free } = await supabase.from('collaboration_coupons').select('id, code').eq('company_id', companyId).is('assigned_win_id', null).limit(1);
    if (!free?.length) return null;
    const { data: got } = await supabase.from('collaboration_coupons').update({ assigned_win_id: winId, assigned_at: new Date().toISOString() }).eq('id', free[0].id).is('assigned_win_id', null).select('code');
    if (got?.length) return got[0].code;
  }
  return null;
};

// crea la riga del premio vinto con codice di convalida unico e (se previsto) codice sconto
const issueWin = async ({ userId, prize, companyId }) => {
  const rule = await loadCollab(companyId);
  const expiresAt = new Date(Date.now() + (rule.ttl_days || PRIZE_TTL_DAYS) * 86400000).toISOString();
  const cols = 'id, code, won_at, expires_at, coupon_code';
  for (let attempt = 0; attempt < 6; attempt++) {
    const serial = rule.code_style === 'sequential' ? await takeSerial(companyId, rule) : null;
    const base = { user_id: userId, prize_id: prize.id, company_id: companyId, code: buildCode(rule, serial), expires_at: expiresAt };
    if (rule.coupon_mode === 'fixed' && rule.fixed_coupon) base.coupon_code = rule.fixed_coupon;
    let r = await supabase.from('user_premi').insert([base]).select(cols).single();
    if (r.error && isMissingColumn(r.error)) {
      const { coupon_code, ...rest } = base;
      r = await supabase.from('user_premi').insert([rest]).select('id, code, won_at, expires_at').single();
    }
    if (r.error) { if (r.error.code === '23505') continue; throw r.error; }
    const row = r.data;
    if (rule.coupon_mode === 'list') {
      const c = await claimCoupon(companyId, row.id);
      if (c) { await supabase.from('user_premi').update({ coupon_code: c }).eq('id', row.id); row.coupon_code = c; }
    }
    return { row, rule };
  }
  throw new Error('Impossibile generare il codice');
};

const pickWeighted = (items) => {
  const total = items.reduce((s, p) => s + (p.weight || 1), 0);
  let r = Math.random() * total;
  return items.find((p) => (r -= p.weight || 1) <= 0) ?? items[items.length - 1];
};

// Spin gratuite (referral): se la colonna non esiste ancora, 0
const getBonusSpins = async (userId) => {
  const { data, error } = await supabase.from('users').select('bonus_spins').eq('id', userId).maybeSingle();
  if (error) return 0;
  return data?.bonus_spins || 0;
};

// Consuma una spin gratuita in modo atomico (compare-and-set)
const consumeBonusSpin = async (userId) => {
  const current = await getBonusSpins(userId);
  if (current <= 0) return false;
  const { data, error } = await supabase
    .from('users')
    .update({ bonus_spins: current - 1 })
    .eq('id', userId)
    .eq('bonus_spins', current)
    .select('id');
  return !error && !!data?.length;
};

const refundBonusSpin = async (userId) => {
  const current = await getBonusSpins(userId);
  await supabase.from('users').update({ bonus_spins: current + 1 }).eq('id', userId);
};

const hasSpunToday = async (userId) => {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('user_daily_spins')
    .select('spin_count')
    .eq('user_id', userId)
    .eq('spin_date', today)
    .maybeSingle();
  if (error) throw error;
  return (data?.spin_count ?? 0) >= 1;
};

// GET /spin/status — il client lo usa per il countdown al caricamento
app.get('/spin/status', requireAuth, async (req, res) => {
  try {
    const played = await hasSpunToday(req.user.id);
    const bonus = await getBonusSpins(req.user.id);
    res.json({ can_spin: !played || bonus > 0, daily_used: played, bonus_spins: bonus, next_spin_at: played ? nextUtcMidnight() : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /spin — 1 giro al giorno (reset mezzanotte UTC), si vince sempre.
// La ruota atterra su un'azienda, poi esce un premio random (pesato) di quell'azienda.
app.post('/spin', requireAuth, spinLimiter, async (req, res) => {
  // le ruote sono dei giocatori: admin e aziende partner non giocano (lo dice già l'interfaccia, qui lo si fa rispettare)
  if (req.user.role && req.user.role !== 'user') return res.status(403).json({ error: 'Gli account admin e azienda non partecipano al gioco' });
  const userId = req.user.id;
  let requestedCompany = typeof req.body?.company_id === 'string' ? req.body.company_id : null;
  const requestedCategory = typeof req.body?.category_id === 'string' ? req.body.category_id : null;
  const custom = req.body?.custom_wheel === true;
  try {
    if (requestedCompany && !UUID_RE.test(requestedCompany)) return res.status(400).json({ error: 'Azienda non valida' });
    if (custom) {
      // Ruota Personalizzata: solo i premi dell'azienda scelta, e solo se il pacchetto è attivo
      if (!requestedCompany) return res.status(400).json({ error: 'Azienda non valida' });
      if (!(await loadCollab(requestedCompany)).custom_wheel) return res.status(403).json({ error: 'Questa ruota personalizzata non è attiva', code: 'locked' });
    }
    if (requestedCategory && !UUID_RE.test(requestedCategory)) return res.status(400).json({ error: 'Categoria non valida' });
    if (!requestedCompany && !requestedCategory) {
      // Giro generico: parte da un'azienda giocabile qualsiasi
      const r = await selectCompanies(PRIZES_SEL, (q) => q);
      if (r.error) throw r.error;
      const list = await playableCompanies(r.data);
      if (!list.length) return res.status(404).json({ error: 'Nessun premio disponibile' });
      requestedCompany = list[crypto.randomInt(list.length)].id;
    }
    // Ruota della categoria dell'azienda: deve avere almeno un premio disponibile (prima di consumare il giro)
    const pool0 = await wheel.loadPool(requestedCategory ? null : requestedCompany, requestedCategory, custom);
    if (pool0.error) return res.status(pool0.status || 404).json({ error: pool0.error });
    if (!pool0.prizes.some((p) => p.remaining > 0)) {
      return res.status(404).json({ error: 'Questa ruota non ha premi disponibili' });
    }

    const { data: claimed, error: claimErr } = await supabase.rpc('claim_daily_spin', { p_user: userId });
    if (claimErr) throw claimErr;
    let usedBonus = false;
    if (!claimed) {
      // Giro del giorno già usato: prova con una spin gratuita (referral)
      usedBonus = await consumeBonusSpin(userId);
      if (!usedBonus) {
        return res.status(429).json({ error: 'Hai già girato oggi', next_spin_at: nextUtcMidnight() });
      }
    }

    let reservedPrize = null;
    try {
      const pool = await wheel.loadPool(requestedCategory ? null : requestedCompany, requestedCategory, custom);
      if (pool.error) throw new Error(pool.error);
      const result = await wheel.draw(pool);
      if (result.error) throw new Error(result.error);
      const askedCompany = pool.companies.find((c) => c.id === requestedCompany);

      if (!result.won) {
        logEvent({ type: 'spin_lose', user_id: userId, company_id: requestedCompany, meta: result.meta });
        return res.json({
          won: false,
          company_id: requestedCompany,
          message: askedCompany?.lose_message || null,
          next_spin_at: nextUtcMidnight(),
          used_bonus: usedBonus,
        });
      }

      const { prize, company, tier } = result;
      reservedPrize = prize.id;
      const companyId = company.id;
      const { row } = await issueWin({ userId, prize, companyId });

      logEvent({ type: 'spin', user_id: userId, company_id: companyId, meta: custom ? { ...result.meta, custom_wheel: true } : result.meta });
      const draw = await drawInfoForPrize(prize.id, userId);
      res.json({
        draw,
        id: row.id,
        company_id: companyId,
        prize_id: prize.id,
        code: row.code,
        coupon_code: row.coupon_code ?? null,
        won_at: row.won_at,
        expires_at: row.expires_at,
        won: true,
        tier,
        message: company.win_message || null,
        prize: { id: prize.id, name: prize.name },
        company: { id: company.id, name: company.name, website: company.website ?? null, instagram: company.instagram ?? null, description: company.description ?? null },
        next_spin_at: nextUtcMidnight(),
        used_bonus: usedBonus,
      });
    } catch (err) {
      // Il giro non è andato a buon fine: restituisci premio e giro all'utente
      if (reservedPrize) await wheel.releasePrize(reservedPrize).catch(() => {});
      if (usedBonus) await refundBonusSpin(userId);
      else await supabase.rpc('release_daily_spin', { p_user: userId });
      throw err;
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /wheel?category_id=… | company_id=… — la ruota di una categoria: nome e aziende che ne fanno parte
app.get('/wheel', async (req, res) => {
  try {
    const cat = typeof req.query.category_id === 'string' ? req.query.category_id : null;
    const comp = typeof req.query.company_id === 'string' ? req.query.company_id : null;
    if ((cat && !UUID_RE.test(cat)) || (comp && !UUID_RE.test(comp)) || (!cat && !comp)) return res.status(400).json({ error: 'Parametri non validi' });
    if (comp && !cat && req.query.custom === '1') {
      // Ruota Personalizzata: gli spicchi sono i premi dell'azienda
      if (!(await loadCollab(comp)).custom_wheel) return res.status(403).json({ error: 'Questa ruota personalizzata non è attiva', code: 'locked' });
      const sp = await wheel.loadPool(comp, null, true);
      if (sp.error) return res.status(sp.status || 404).json({ error: sp.error });
      const co = sp.companies.find((c) => c.id === comp);
      if (!co) return res.status(404).json({ error: 'Ruota non trovata' });
      const prizes = sp.prizes.filter((p) => p.remaining > 0).map((p) => ({ id: p.id, name: p.name, tier: p.tier }));
      return res.json({ custom: true, category: { id: co.id, name: co.name, slug: '' }, companies: [{ id: co.id, name: co.name, logo_url: co.logo_url ?? null, color: co.color ?? null }], prizes, has_prizes: prizes.length > 0 });
    }
    const pool = await wheel.loadPool(cat ? null : comp, cat);
    if (pool.error) return res.status(pool.status || 404).json({ error: pool.error });
    let category = null;
    let parent = null;
    if (pool.categoryId) {
      const { data } = await supabase.from('categories').select('id, name, slug, icon').eq('id', pool.categoryId).maybeSingle();
      category = data || null;
    }
    if (pool.parentId && pool.kind === 'sub') {
      const { data } = await supabase.from('categories').select('id, name, slug, icon').eq('id', pool.parentId).maybeSingle();
      parent = data || null;
    }
    // ruota "Altro": porta il nome della categoria + "Altro"
    if (pool.kind === 'altro' && category) category = { ...category, name: `${category.name} · Altro`, is_other: true };
    const companies = (pool.companies || [])
      .filter((c) => !c.is_platform && !sponsorHiddenReason(c))
      .map((c) => ({ id: c.id, name: c.name, logo_url: c.logo_url ?? null, color: c.color ?? null }));
    res.json({ category, parent, kind: pool.kind, companies, has_prizes: (pool.prizes || []).some((p) => p.remaining > 0) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /feed — ultime vincite reali (nomi abbreviati), per il box "Vincite live"
app.get('/feed', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('user_premi')
      .select('id, won_at, user:users(nome, cognome, role), prize:prizes(name, draw_id), company:companies(name)')
      .order('won_at', { ascending: false })
      .limit(30);
    if (error) {
      if (isMissingColumn(error)) {
        // draw_id non ancora creato: rilancia senza
        const r = await supabase
          .from('user_premi')
          .select('id, won_at, user:users(nome, cognome, role), prize:prizes(name), company:companies(name)')
          .order('won_at', { ascending: false })
          .limit(30);
        if (r.error) throw r.error;
        return res.json({ feed: (r.data || []).filter((w) => (w.user?.role || 'user') === 'user').slice(0, 10).map((w) => ({ id: w.id, name: maskName(w.user), prize: w.prize?.name || '', company: w.company?.name || '', is_ticket: false, at: w.won_at })) });
      }
      throw error;
    }
    const feed = (data || [])
      .filter((w) => (w.user?.role || 'user') === 'user')
      .slice(0, 10)
      .map((w) => ({ id: w.id, name: maskName(w.user), prize: w.prize?.name || '', company: w.company?.name || '', is_ticket: !!w.prize?.draw_id, at: w.won_at }));
    res.json({ feed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /user/stats — numeri personali veri per l'Hub
app.get('/user/stats', requireAuth, async (req, res) => {
  try {
    const head = (type) => supabase.from('events').select('*', { count: 'exact', head: true }).eq('type', type).eq('user_id', req.user.id);
    const [w, l] = await Promise.all([head('spin'), head('spin_lose')]);
    res.json({ plays: (w.count || 0) + (l.count || 0), wins: w.count || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /referral/me — il mio codice, quanti amici ho invitato, spin gratuite
app.get('/referral/me', requireAuth, async (req, res) => {
  try {
    let { data: me, error } = await supabase.from('users').select('referral_code, bonus_spins').eq('id', req.user.id).maybeSingle();
    if (error) {
      if (isMissingColumn(error)) return res.json({ available: false });
      throw error;
    }
    if (!me) return res.status(404).json({ error: 'Utente non trovato' });
    if (!me.referral_code) {
      for (let i = 0; i < 3 && !me.referral_code; i++) {
        const code = newReferralCode();
        const { error: e2 } = await supabase.from('users').update({ referral_code: code }).eq('id', req.user.id);
        if (!e2) me.referral_code = code;
      }
    }
    const { count } = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('referred_by', req.user.id);
    const invited = count || 0;
    res.json({
      available: true,
      code: me.referral_code,
      invited,
      goal: REFERRAL_GOAL,
      progress: invited % REFERRAL_GOAL,
      bonus_spins: me.bonus_spins || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /user/premi — premi vinti dall'utente, più recenti prima
app.get('/user/premi', requireAuth, async (req, res) => {
  try {
    const q = (cols) => supabase.from('user_premi').select(cols).eq('user_id', req.user.id).order('won_at', { ascending: false });
    const rel = 'prize:prizes(id, name), company:companies(id, name, website, color)';
    let { data, error } = await q(`id, code, coupon_code, won_at, expires_at, used, ${rel}`);
    if (error && isMissingColumn(error)) ({ data, error } = await q(`id, code, won_at, expires_at, used, ${rel}`));
    if (error) throw error;
    res.json({ premi: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /user/premi/:id — segna come usato (o di nuovo disponibile)
app.patch('/user/premi/:id', requireAuth, async (req, res) => {
  try {
    const used = req.body?.used ?? true;
    if (typeof used !== 'boolean') return res.status(400).json({ error: 'Campo "used" non valido' });
    const { data, error } = await supabase
      .from('user_premi')
      .update({ used })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select('id, used')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Premio non trovato' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Tracciamento eventi: mai bloccante, mai fatale (se la tabella non esiste ancora, si ignora)
const wheel = createWheel(supabase);

const logEvent = (row) => {
  void (async () => {
    try {
      await supabase.from('events').insert([row]);
    } catch {
      /* ignora */
    }
  })();
};

const COMPANY_BASE_COLS = 'id, name, description, website, instagram, logo_url, color, is_partner, partner_tagline, partner_story';
const COMPANY_CATALOG_COLS = `${COMPANY_BASE_COLS}, category_id, subcategory_id, cover_url, city, featured_order`;
// profilo pubblico dell'azienda (migrazione 013); vat_number e legal_name restano privati
const COMPANY_PROFILE_COLS = 'address, postal_code, province, phone, whatsapp, public_email, facebook, tiktok, opening_hours';
const COMPANY_WHEEL_COLS = 'wheel_active, lose_chance, win_message, lose_message';
const PRIZES_SEL = 'prizes(id, name, weight, is_active, display_order, quantity, available_from, available_until, tier, won_count)';
const PRIZES_SEL_007 = 'prizes(id, name, weight, is_active, display_order, quantity, available_from, available_until)';
const PRIZES_SEL_LEGACY = 'prizes(id, name, weight, is_active, display_order)';

// Se le migrazioni 005/007 non sono state eseguite (colonne mancanti) scala verso colonne più semplici
// Aziende con vetrina attiva oggi (è l'unica fonte di verità per "partner in vetrina")
const activeSlotCompanyIds = async () => {
  const { data, error } = await supabase.from('vetrina_slots').select('company_id, starts_at, ends_at');
  if (error) return new Set();
  const t = new Date().toISOString().slice(0, 10);
  return new Set((data || []).filter((s) => (!s.starts_at || s.starts_at <= t) && (!s.ends_at || s.ends_at >= t)).map((s) => s.company_id));
};

const SPONSOR_COLS = 'sponsor_status, sponsor_start, sponsor_end, sponsor_package, sponsor_fee';
const selectCompanies = async (extra, build) => {
  const attempts = [
    [`${COMPANY_CATALOG_COLS}, ${COMPANY_PROFILE_COLS}, ${COMPANY_WHEEL_COLS}, is_platform, ${SPONSOR_COLS}`, extra],
    [`${COMPANY_CATALOG_COLS}, ${COMPANY_WHEEL_COLS}, is_platform, ${SPONSOR_COLS}`, extra],
    [`${COMPANY_CATALOG_COLS}, ${COMPANY_WHEEL_COLS}, is_platform`, extra],
    [`${COMPANY_CATALOG_COLS}, ${COMPANY_WHEEL_COLS}`, extra],
    [`${COMPANY_CATALOG_COLS}, ${COMPANY_WHEEL_COLS}`, extra.replace(PRIZES_SEL, PRIZES_SEL_007)],
    [COMPANY_CATALOG_COLS, extra.replace(PRIZES_SEL, PRIZES_SEL_LEGACY)],
    [COMPANY_BASE_COLS, extra.replace(PRIZES_SEL, PRIZES_SEL_LEGACY)],
  ];
  let res;
  for (const [cols, ex] of attempts) {
    res = await build(supabase.from('companies').select(`${cols}, ${ex}`));
    if (!res.error || !(res.error.code === '42703' || /column/i.test(res.error.message || ''))) break;
  }
  if (res && !res.error) {
    const hidden = (c) => !!c.is_platform || !!sponsorHiddenReason(c);
    const slotIds = await activeSlotCompanyIds();
    // sponsor_fee e pacchetto restano privati: al pubblico esce solo se l'azienda è sponsor attivo ("partner")
    const decorate = ({ sponsor_status, sponsor_start, sponsor_end, sponsor_package, sponsor_fee, is_platform, ...c }) => ({ ...c, is_partner: slotIds.has(c.id), is_sponsor: !!(sponsor_package || Number(sponsor_fee) > 0) });
    if (Array.isArray(res.data)) res.data = res.data.filter((c) => !hidden(c)).map(decorate);
    else if (res.data && res.data.id) res.data = hidden(res.data) ? null : decorate(res.data);
  }
  return res;
};

const sortCompanies = (a, b) =>
  (a.featured_order ?? 1e9) - (b.featured_order ?? 1e9) || String(a.name).localeCompare(String(b.name), 'it');

const todayStr = () => new Date().toISOString().slice(0, 10);
const prizeInWindow = (p, t = todayStr()) =>
  (!p.available_from || p.available_from <= t) && (!p.available_until || p.available_until >= t);

// Quanti esemplari di ciascun premio (con quantità limitata) sono già stati vinti
const wonCounts = async (prizes) => {
  const limited = (prizes || []).filter((p) => p.quantity != null);
  const out = new Map();
  await Promise.all(
    limited.map(async (p) => {
      if (p.won_count !== undefined && p.won_count !== null) { out.set(p.id, p.won_count); return; }
      const { count, error } = await supabase.from('user_premi').select('*', { count: 'exact', head: true }).eq('prize_id', p.id);
      if (error) throw error;
      out.set(p.id, count || 0);
    })
  );
  return out;
};

// Premi estraibili ora: attivi, nella finestra di date e non esauriti
const resolvePrizes = async (prizes) => {
  const won = await wonCounts((prizes || []).filter((p) => p.is_active));
  return (prizes || [])
    .filter((p) => p.is_active && prizeInWindow(p) && (p.quantity == null || (won.get(p.id) || 0) < p.quantity))
    .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
    .map(({ id, name, weight, tier }) => ({ id, name, weight, tier }));
};

// Elenco di aziende con premi estraibili (ruota attiva, almeno un premio disponibile)
const playableCompanies = async (rows) => {
  const out = [];
  for (const { prizes, ...c } of rows) {
    if (c.wheel_active === false) continue;
    const list = await resolvePrizes(prizes);
    if (list.length) out.push({ ...c, prizes: list });
  }
  return out.sort(sortCompanies);
};

// GET /companies — aziende con la lista dei premi attivi (solo quelle giocabili)
app.get('/companies', async (req, res) => {
  try {
    const { data, error } = await selectCompanies(PRIZES_SEL, (q) => q);
    if (error) throw error;
    const companies = await withCustomFlag((await playableCompanies(data)).map(({ wheel_active, win_message, lose_message, ...c }) => c));
    res.json({ companies });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// aggiunge a ogni azienda il flag "ha la ruota personalizzata"
const withCustomFlag = async (list) => {
  try {
    const { data } = await supabase.from('collaborations').select('company_id, custom_wheel').eq('custom_wheel', true);
    const on = new Set((data || []).map((r) => r.company_id));
    return list.map((c) => ({ ...c, custom_wheel: on.has(c.id) }));
  } catch { return list; }
};

// GET /vetrina — fino a 4 aziende in vetrina: slot programmati attivi oggi, poi riempimento automatico
const computeVetrina = async () => {
  const { data, error } = await selectCompanies(PRIZES_SEL, (q) => q);
  if (error) throw error;
  const playable = (await playableCompanies(data)).map(({ wheel_active, win_message, lose_message, ...c }) => c);
  const byId = new Map(playable.map((c) => [c.id, c]));

  const today = new Date().toISOString().slice(0, 10);
  let slots = [];
  const { data: sl, error: slErr } = await supabase.from('vetrina_slots').select('*');
  if (slErr && !['42P01', 'PGRST205'].includes(slErr.code)) throw slErr;
  if (!slErr) slots = sl || [];

  const chosen = new Map(); // position -> slot (il più recente vince)
  for (const s of slots) {
    if (s.starts_at && s.starts_at > today) continue;
    if (s.ends_at && s.ends_at < today) continue;
    if (!byId.has(s.company_id)) continue;
    const cur = chosen.get(s.position);
    if (!cur || String(s.created_at) > String(cur.created_at)) chosen.set(s.position, s);
  }
  const list = [];
  const used = new Set();
  for (const pos of [...chosen.keys()].sort((a, b) => a - b)) {
    const c = byId.get(chosen.get(pos).company_id);
    if (c && !used.has(c.id)) { list.push(c); used.add(c.id); }
  }
  // posti non occupati da uno slot: riempimento automatico con aziende visibili
  for (const c of playable) {
    if (list.length >= 4) break;
    if (!used.has(c.id)) { list.push(c); used.add(c.id); }
  }
  return list.slice(0, 4);
};

app.get('/vetrina', async (req, res) => {
  try {
    res.json({ companies: await withCustomFlag(await computeVetrina()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /companies/:id — scheda pubblica di una singola azienda
app.get('/companies/:id', async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Azienda non trovata' });
    const { data, error } = await selectCompanies(PRIZES_SEL, (q) =>
      q.eq('id', req.params.id).maybeSingle()
    );
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Azienda non trovata' });
    const { prizes, ...company } = data;

    let category = null;
    let subcategory = null;
    const ids = [company.category_id, company.subcategory_id].filter(Boolean);
    if (ids.length) {
      const { data: cats } = await supabase.from('categories').select('id, name, slug, parent_id').in('id', ids);
      category = cats?.find((c) => c.id === company.category_id) ?? null;
      subcategory = cats?.find((c) => c.id === company.subcategory_id) ?? null;
    }
    const list = company.wheel_active === false ? [] : await resolvePrizes(prizes);
    const custom_wheel = !!(await loadCollab(company.id)).custom_wheel;
    res.json({ company: { ...company, prizes: list, category, subcategory, custom_wheel } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /categories — categorie attive con sottocategorie e numero di aziende giocabili
app.get('/categories', async (req, res) => {
  try {
    const { data: cats, error } = await supabase
      .from('categories')
      .select('id, parent_id, name, slug, icon, display_order')
      .eq('is_active', true)
      .order('display_order')
      .order('name');
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') return res.json({ categories: [] }); // migrazione non ancora eseguita
      throw error;
    }
    const { data: comps } = await selectCompanies('prizes(id, is_active)', (q) => q);
    const playable = (comps || []).filter((c) => (c.prizes || []).some((p) => p.is_active));
    const countBy = (key, id) => playable.filter((c) => c[key] === id).length;

    const top = cats
      .filter((c) => !c.parent_id)
      .map((c) => ({
        ...c,
        count: countBy('category_id', c.id),
        children: cats
          .filter((s) => s.parent_id === c.id)
          .map((s) => ({ ...s, count: countBy('subcategory_id', s.id) })),
        other_count: playable.filter((x) => x.category_id === c.id && !x.subcategory_id).length,
      }));
    // Elenco piatto delle ruote: una per sottocategoria + "Altro" per le aziende della categoria senza sottocategoria
    const wheels = [];
    for (const c of top) {
      for (const s of c.children) {
        if (s.count > 0) wheels.push({ id: s.id, name: s.name, slug: c.slug, sub_slug: s.slug, icon: s.icon || c.icon, parent_id: c.id, parent_name: c.name, kind: 'sub', count: s.count });
      }
      if (c.other_count > 0) wheels.push({ id: c.id, name: c.children.length ? 'Altro' : c.name, slug: c.slug, sub_slug: null, icon: c.icon, parent_id: c.id, parent_name: c.name, kind: 'altro', count: c.other_count });
    }
    res.json({ categories: top, wheels });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /track — evento anonimo o autenticato (visite, ricerche, schede, click su Gioca)
const TRACK_TYPES = new Set(['visit', 'search', 'category_view', 'company_view', 'play_click', 'share']);
const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { error: 'Troppe richieste' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.post('/track', trackLimiter, (req, res) => {
  const { type, company_id, session_id, meta } = req.body || {};
  if (!TRACK_TYPES.has(type)) return res.status(400).json({ error: 'Evento non valido' });
  let userId = null;
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme === 'Bearer' && token) {
    try {
      userId = jwt.verify(token, process.env.JWT_SECRET).id ?? null;
    } catch {
      /* anonimo */
    }
  }
  let safeMeta = null;
  if (meta && typeof meta === 'object') {
    const json = JSON.stringify(meta);
    if (json.length <= 1000) safeMeta = JSON.parse(json);
  }
  logEvent({
    type,
    user_id: userId,
    company_id: typeof company_id === 'string' && UUID_RE.test(company_id) ? company_id : null,
    session_id: typeof session_id === 'string' ? session_id.slice(0, 64) : null,
    meta: safeMeta,
  });
  res.json({ ok: true });
});

// GET /stats — numeri reali per la landing (pubblico)
app.get('/stats', async (req, res) => {
  try {
    const [users, premi, comps] = await Promise.all([
      supabase.from('users').select('*', { count: 'exact', head: true }),
      supabase.from('user_premi').select('*', { count: 'exact', head: true }),
      selectCompanies(PRIZES_SEL, (q) => q),
    ]);
    // aziende partner = quelle visibili al pubblico con almeno un premio attivo (stesso elenco del catalogo)
    const partners = comps.error ? 0 : (await playableCompanies(comps.data)).length;
    res.json({ users: users.count || 0, prizes_won: premi.count || 0, partners });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /leaderboard?type=premi|spin — top 5 (il client fa polling)
app.get('/leaderboard', async (req, res) => {
  try {
    const type = req.query.type === 'spin' ? 'spin' : 'premi';
    const query = type === 'spin'
      ? supabase.from('leaderboard_spins').select('user_id, nome, total_spins').limit(5)
      : supabase
          .from('leaderboard_premi')
          .select('user_id, nome, prize_name, company_name, weight, total_premi')
          .order('weight', { ascending: true })
          .order('total_premi', { ascending: false })
          .limit(5);
    const { data, error } = await query;
    if (error) throw error;
    // Solo il nome di battesimo: niente email o cognomi in classifica
    const entries = data.map(({ user_id, nome, ...rest }) => ({ ...rest, nome: (nome || 'Anonimo').split(' ')[0] }));
    res.json({ type, entries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// POST /spin/reset — development only, resets today's spin for testing
app.post('/spin/reset', requireAuth, async (req, res) => {
  if (process.env.NODE_ENV !== 'development') {
    return res.status(403).json({ error: 'Reset available only in development mode' });
  }
  try {
    const { error } = await supabase.rpc('release_daily_spin', { p_user: req.user.id });
    if (error) throw error;
    console.log('🔄 Reset spin for user:', req.user.id);
    res.json({ success: true, message: '✅ Timer resettato! Puoi girare di nuovo.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// ========== ADMIN ENDPOINTS ==========
// These endpoints should be added to /apps/api/src/index.js before app.listen()
// Middleware for role-based access control included

// Demo: protezione dati personali nelle sessioni demo + rotte /demo/*
app.use('/admin', demoGuard(jwt));
registerDemo(app, { supabase, jwt });

// ========== ROLE-BASED MIDDLEWARE ==========
// requireAdmin/requirePartner devono funzionare anche se usati da soli (senza requireAuth
// incatenato prima): verificano il JWT direttamente, poi controllano il ruolo.
const authenticate = (req, res) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    res.status(401).json({ error: 'Non autenticato' });
    return false;
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return true;
  } catch {
    res.status(401).json({ error: 'Sessione scaduta, accedi di nuovo' });
    return false;
  }
};

const requireAdmin = (req, res, next) => {
  if (!authenticate(req, res)) return;
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accesso ristretto ai soli amministratori' });
  }
  next();
};

// Staff = amministratore oppure commerciale (il commerciale vede solo CRM sponsor, panoramica e richieste partner)
const requireStaff = (req, res, next) => {
  if (!authenticate(req, res)) return;
  if (req.user.role !== 'admin' && req.user.role !== 'commerciale') {
    return res.status(403).json({ error: 'Accesso riservato allo staff' });
  }
  next();
};

const requirePartner = (req, res, next) => {
  if (!authenticate(req, res)) return;
  if (req.user.role !== 'partner') {
    return res.status(403).json({ error: 'Accesso ristretto ai soli partner' });
  }
  next();
};

// GET /admin/summary — Platform summary numbers for the admin hub
app.get('/admin/summary', requireStaff, async (req, res) => {
  try {
    const { data: companies, error: companiesErr } = await supabase
      .from('companies')
      .select('id, prizes(id, is_active)');
    if (companiesErr) throw companiesErr;

    const totalCompanies = companies.length;
    const activePrizes = companies.reduce(
      (sum, c) => sum + (c.prizes?.filter((p) => p.is_active).length || 0),
      0
    );

    const { count: activeCodes, error: codesErr } = await supabase
      .from('discount_codes')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true);
    if (codesErr) throw codesErr;

    const { count: pendingRequests, error: reqErr } = await supabase
      .from('partner_requests')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending');
    if (reqErr) throw reqErr;

    res.json({
      summary: {
        companies: totalCompanies,
        active_prizes: activePrizes,
        active_codes: activeCodes || 0,
        pending_requests: pendingRequests || 0,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /admin/overview — numeri del giorno + elenco "Da sistemare" per la Panoramica
app.get('/admin/overview', requireStaff, async (req, res) => {
  try {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const since = startOfDay.toISOString();
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const count = async (q) => {
      const { count: c, error } = await q;
      return error ? null : c || 0;
    };
    const head = (t) => supabase.from(t).select('*', { count: 'exact', head: true });
    const ev = (type, from) => head('events').eq('type', type).gte('created_at', from);

    const [users, spinsToday, lossToday, spins7, loss7, premiTotal, pendingReq] = await Promise.all([
      count(head('users')),
      count(ev('spin', since)),
      count(ev('spin_lose', since)),
      count(ev('spin', weekAgo)),
      count(ev('spin_lose', weekAgo)),
      count(head('user_premi')),
      count(head('partner_requests').eq('status', 'pending')),
    ]);

    const { data: companies, error: cErr } = await supabase.from('companies').select('*, prizes(*)');
    if (cErr) throw cErr;
    const { data: cats } = await supabase.from('categories').select('id, name');
    const catName = Object.fromEntries((cats || []).map((c) => [c.id, c.name]));
    const st = await wheel.getSettings();
    const today = todayStr();

    const issues = [];
    const add = (severity, text, section, company_id) => issues.push({ severity, text, section, company_id: company_id || null });
    const perCat = {};
    let activePrizes = 0;
    for (const c of companies) {
      if (c.is_platform) continue;
      const prizes = c.prizes || [];
      const active = prizes.filter((p) => p.is_active !== false);
      activePrizes += active.length;
      if (!c.category_id) add('warn', `${c.name}: nessuna categoria (non entra in nessuna ruota)`, 'companies', c.id);
      else {
        if (!c.subcategory_id) add('info', `${c.name}: nessuna sottocategoria, gioca nella ruota "Altro" di ${catName[c.category_id] || 'categoria'}`, 'companies', c.id);
        const wk = c.subcategory_id || `altro:${c.category_id}`;
        perCat[wk] = (perCat[wk] || 0) + (c.wheel_active === false ? 0 : active.length ? 1 : 0);
      }
      if (active.length === 0) add('error', `${c.name}: nessun premio attivo (${prizes.length} premi in totale${prizes.length ? ', tutti disattivati' : ''})`, 'companies', c.id);
      else if (active.length < st.min_prizes) add('info', `${c.name}: ${active.length} premi attivi (minimo consigliato ${st.min_prizes})`, 'companies', c.id);
      if (active.length > st.max_prizes) add('info', `${c.name}: ${active.length} premi attivi (massimo consigliato ${st.max_prizes})`, 'companies', c.id);
      if (!c.description && !c.logo_url) add('info', `${c.name}: scheda incompleta (manca logo e descrizione)`, 'companies', c.id);
      for (const p of active) {
        if (p.available_until && p.available_until < today) add('warn', `${c.name} · ${p.name}: premio scaduto ma ancora attivo`, 'companies', c.id);
        if (p.quantity != null) {
          const left = p.quantity - (p.won_count || 0);
          if (left <= 0) add('error', `${c.name} · ${p.name}: scorte esaurite`, 'companies', c.id);
          else if (left <= Math.max(3, Math.ceil(p.quantity * 0.1))) add('warn', `${c.name} · ${p.name}: scorte basse (restano ${left})`, 'companies', c.id);
        }
        if ((p.tier || 1) >= 3 && (p.quantity == null || !p.available_until)) add('info', `${c.name} · ${p.name}: fascia ${p.tier} senza quantità o data di fine`, 'companies', c.id);
      }
    }
    const byName = {};
    for (const c of companies) if (!c.is_platform) (byName[String(c.name).trim().toLowerCase()] ||= []).push(c);
    for (const list of Object.values(byName)) {
      if (list.length > 1) for (const c of list) add('warn', `${c.name}: nome duplicato (${list.length} aziende con lo stesso nome), controlla quale tenere`, 'companies', c.id);
    }
    for (const [id, n] of Object.entries(perCat)) {
      const label = id.startsWith('altro:') ? `${catName[id.slice(6)] || '—'} › Altro` : (catName[id] || id);
      if (n < st.min_companies) add('info', `Ruota ${label}: ${n} aziende attive (minimo consigliato ${st.min_companies})`, 'wheel');
    }
    for (const c of companies) {
      if (c.sponsor_status === 'scaduta' || (c.sponsor_end && c.sponsor_end < today && c.sponsor_status === 'attiva')) add('warn', `${c.name}: sponsorizzazione scaduta${c.sponsor_end ? ` il ${c.sponsor_end}` : ''}`, 'crm', c.id);
      else if (c.sponsor_end && c.sponsor_status === 'attiva' && c.sponsor_end <= new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)) add('warn', `${c.name}: sponsorizzazione in scadenza il ${c.sponsor_end}`, 'crm', c.id);
      if (c.next_followup && c.next_followup <= today) add('warn', `${c.name}: follow-up da fare (${c.next_followup})`, 'crm', c.id);
    }
    try {
      const { data: ds } = await supabase.from('draws').select('name, draw_at, status').eq('status', 'open');
      for (const d of ds || []) if (d.draw_at && new Date(d.draw_at) <= new Date()) add('warn', `Estrazione finale "${d.name}" da effettuare (prevista ${new Date(d.draw_at).toLocaleDateString('it-IT')})`, 'draws');
    } catch { /* tabella non ancora creata */ }
    const errs24 = await count(ev('api_error', new Date(Date.now() - 86400000).toISOString()));
    if (errs24) add('error', `${errs24} errori del server nelle ultime 24 ore`, 'logs');
    try {
      const { data: sl } = await supabase.from('vetrina_slots').select('company_id, starts_at, ends_at');
      for (const sx of sl || []) {
        if ((sx.starts_at && sx.starts_at > today) || (sx.ends_at && sx.ends_at < today)) continue;
        const c = companies.find((x) => x.id === sx.company_id);
        const why = c && (sponsorHiddenReason(c) || (c.wheel_active === false ? 'ruota disattivata' : null) || (!(c.prizes || []).some((p) => p.is_active !== false && prizeInWindow(p, today)) ? 'nessun premio attivo' : null));
        if (c && why) add('warn', `${c.name}: è in vetrina ma non è visibile (${why})`, 'crm', c.id);
      }
    } catch { /* tabella vetrina assente */ }
    if (pendingReq) add('warn', `${pendingReq} richieste partner in attesa`, 'partners');

    const order = { error: 0, warn: 1, info: 2 };
    issues.sort((a, b) => order[a.severity] - order[b.severity]);
    const played7 = (spins7 || 0) + (loss7 || 0);
    const playedToday = (spinsToday || 0) + (lossToday || 0);
    res.json({
      stats: {
        users,
        companies: companies.length,
        partners: companies.filter((c) => !c.is_platform && c.sponsor_status !== 'lead' && (c.sponsor_package || Number(c.sponsor_fee) > 0) && c.sponsor_status === 'attiva').length,
        active_prizes: activePrizes,
        premi_total: premiTotal,
        plays_today: playedToday,
        wins_today: spinsToday,
        win_rate_today: playedToday ? spinsToday / playedToday : null,
        plays_7d: played7,
        win_rate_7d: played7 ? (spins7 || 0) / played7 : null,
        pending_requests: pendingReq,
      },
      issues,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /admin/users/:id/detail — attività di un utente
app.get('/admin/users/:id/detail', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Utente non trovato' });
    const id = req.params.id;
    const cnt = async (q) => {
      const { count, error } = await q;
      return error ? null : count || 0;
    };
    const head = (t) => supabase.from(t).select('*', { count: 'exact', head: true });
    const [wins, losses, invited, premiRes, userRes, lastEv] = await Promise.all([
      cnt(head('events').eq('type', 'spin').eq('user_id', id)),
      cnt(head('events').eq('type', 'spin_lose').eq('user_id', id)),
      cnt(head('users').eq('referred_by', id)),
      supabase.from('user_premi').select('code, won_at, expires_at, used, prize:prizes(name), company:companies(name)').eq('user_id', id).order('won_at', { ascending: false }).limit(50),
      supabase.from('users').select('*').eq('id', id).maybeSingle(),
      supabase.from('events').select('created_at').eq('user_id', id).order('created_at', { ascending: false }).limit(1),
    ]);
    if (!userRes.data) return res.status(404).json({ error: 'Utente non trovato' });
    const u = userRes.data;
    let referredBy = null;
    if (u.referred_by) {
      const { data: r } = await supabase.from('users').select('nome, email').eq('id', u.referred_by).maybeSingle();
      referredBy = r ? r.nome || r.email : null;
    }
    const premi = (premiRes.data || []).map((p) => ({
      code: p.code, won_at: p.won_at, expires_at: p.expires_at, used: !!p.used,
      prize: p.prize?.name || '—', company: p.company?.name || '—',
    }));
    res.json({
      stats: {
        plays: (wins ?? 0) + (losses ?? 0), wins: wins ?? 0, losses: losses ?? 0, invited: invited ?? 0,
        bonus_spins: u.bonus_spins ?? 0, last_active: lastEv.data?.[0]?.created_at || null,
        marketing_consent: u.marketing_consent ?? u.consenso_marketing ?? null,
      },
      referred_by: referredBy,
      premi,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /admin/wheel-status — stato della ruota: fasce, categorie, scorte
app.get('/admin/wheel-status', requireAdmin, async (req, res) => {
  try {
    const { data: companies, error } = await supabase.from('companies').select('*, prizes(*)');
    if (error) throw error;
    const { data: cats } = await supabase.from('categories').select('id, name, parent_id');
    const st = await wheel.getSettings();
    const today = todayStr();
    const { data: dayStats } = await supabase.from('prize_day_stats').select('prize_id, wins').eq('day', today);
    const winsToday = Object.fromEntries((dayStats || []).map((r) => [r.prize_id, r.wins]));
    const inWindow = (p) => (!p.available_from || p.available_from <= today) && (!p.available_until || p.available_until >= today);
    const tiers = [1, 2, 3, 4].map((t) => ({ tier: t, cap: st.tier_caps?.[t] ?? 0, prizes: 0, unlimited: 0, remaining: 0, wins_today: 0 }));
    const byCat = {};
    for (const c of companies) {
      if (c.is_platform) continue;
      const key = c.subcategory_id || (c.category_id ? `altro:${c.category_id}` : '__none__');
      const row = (byCat[key] ||= { category_id: c.subcategory_id || c.category_id || null, wheel_key: key, parent_id: c.category_id || null, kind: c.subcategory_id ? 'sub' : c.category_id ? 'altro' : 'none', name: null, companies: 0, prizes: 0, tiers: { 1: 0, 2: 0, 3: 0, 4: 0 } });
      let counted = false;
      for (const p of c.prizes || []) {
        if (!p.is_active || !inWindow(p)) continue;
        const left = p.quantity == null ? Infinity : p.quantity - (p.won_count || 0);
        if (left <= 0) continue;
        const tier = tiers[Math.min(4, Math.max(1, p.tier || 1)) - 1];
        tier.prizes++;
        if (left === Infinity) tier.unlimited++; else tier.remaining += left;
        tier.wins_today += winsToday[p.id] || 0;
        row.prizes++;
        row.tiers[tier.tier]++;
        counted = true;
      }
      if (counted && c.wheel_active !== false) row.companies++;
    }
    const catName = Object.fromEntries((cats || []).map((c) => [c.id, c.name]));
    const categories = Object.values(byCat).map((r) => {
      const parentName = r.parent_id ? catName[r.parent_id] || '—' : null;
      const name = r.kind === 'sub' ? `${parentName} › ${catName[r.category_id] || '—'}` : r.kind === 'altro' ? `${parentName} › Altro` : 'Senza categoria';
      return { ...r, name, below_min: r.kind !== 'none' ? r.companies < st.min_companies : false };
    });
    categories.sort((a, b) => b.companies - a.companies);
    res.json({ settings: { min_companies: st.min_companies, max_companies: st.max_companies, enforce_limits: st.enforce_limits }, tiers, categories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /admin/logs — registro errori del server e azioni admin
app.get('/admin/logs', requireAdmin, async (req, res) => {
  try {
    const kind = req.query.kind === 'admin' ? ['admin_action'] : req.query.kind === 'errors' ? ['api_error'] : ['api_error', 'admin_action'];
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 300);
    const { data, error } = await supabase.from('events').select('id, type, user_id, meta, created_at').in('type', kind).order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    const ids = [...new Set((data || []).map((e) => e.user_id).filter(Boolean))];
    const names = {};
    if (ids.length) {
      const { data: us } = await supabase.from('users').select('id, nome, email').in('id', ids);
      for (const u of us || []) names[u.id] = u.nome || u.email;
    }
    const since = new Date(Date.now() - 86400000).toISOString();
    const { count: errors24h } = await supabase.from('events').select('*', { count: 'exact', head: true }).eq('type', 'api_error').gte('created_at', since);
    res.json({ errors_24h: errors24h || 0, logs: (data || []).map((e) => ({ id: e.id, type: e.type, user: e.user_id ? names[e.user_id] || null : null, meta: e.meta, created_at: e.created_at })) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== ESTRAZIONE FINALE ==========
const DRAW_MIGRATION_MSG = 'Esegui prima la migrazione 010_final_draw.sql su Supabase';
const maskName = (u) => {
  const first = String(u?.nome || '').trim().split(/\s+/)[0] || 'Utente';
  const last = String(u?.cognome || '').trim();
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
};
// biglietti di un'estrazione = premi vinti il cui premio è collegato all'estrazione
const drawTickets = async (drawId, onlyBefore) => {
  const { data: prizes, error } = await supabase.from('prizes').select('id').eq('draw_id', drawId);
  if (error) throw error;
  const ids = (prizes || []).map((p) => p.id);
  if (!ids.length) return [];
  let q = supabase.from('user_premi').select('user_id, code, won_at').in('prize_id', ids).limit(100000);
  if (onlyBefore) q = q.lte('won_at', onlyBefore);
  const { data, error: e2 } = await q;
  if (e2) throw e2;
  return data || [];
};
// info per la risposta di /spin quando il premio è un biglietto
const drawInfoForPrize = async (prizeId, userId) => {
  try {
    const { data: pr, error } = await supabase.from('prizes').select('draw_id').eq('id', prizeId).maybeSingle();
    if (error || !pr?.draw_id) return null;
    const { data: d } = await supabase.from('draws').select('id, name, prize_name, status').eq('id', pr.draw_id).maybeSingle();
    if (!d) return null;
    const mine = (await drawTickets(d.id)).filter((t) => t.user_id === userId).length;
    return { id: d.id, name: d.name, prize_name: d.prize_name, tickets: mine };
  } catch {
    return null;
  }
};

// GET /draws/:id — pagina pubblica dell'estrazione
app.get('/draws/:id', async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Estrazione non trovata' });
    const { data: d, error } = await supabase.from('draws').select('*').eq('id', req.params.id).maybeSingle();
    if (error) {
      if (isMissingColumn(error) || error.code === '42P01' || error.code === 'PGRST205') return res.status(404).json({ error: 'Estrazione non trovata' });
      throw error;
    }
    if (!d) return res.status(404).json({ error: 'Estrazione non trovata' });
    const tickets = await drawTickets(d.id, d.status === 'done' ? d.drawn_at : undefined);
    const userIds = [...new Set(tickets.map((t) => t.user_id))];
    let names = [];
    if (userIds.length && d.status === 'open') {
      const { data: us } = await supabase.from('users').select('id, nome, cognome').in('id', userIds.slice(0, 300));
      names = [...new Set((us || []).map(maskName))].slice(0, 60);
    }
    res.json({
      id: d.id, name: d.name, prize_name: d.prize_name, description: d.description, draw_at: d.draw_at, status: d.status,
      tickets: d.status === 'done' ? d.tickets_at_draw ?? tickets.length : tickets.length, participants: userIds.length,
      winner: d.status === 'done' ? d.winner_label : null, drawn_at: d.drawn_at, names,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const drawFields = (b = {}) => {
  const out = {};
  for (const k of ['name', 'prize_name']) if (b[k] !== undefined) out[k] = String(b[k]).trim().slice(0, 120);
  if (b.description !== undefined) out.description = b.description ? String(b.description).slice(0, 1000) : null;
  if (b.draw_at !== undefined) {
    if (!b.draw_at) out.draw_at = null;
    else if (!Number.isNaN(Date.parse(b.draw_at))) out.draw_at = new Date(b.draw_at).toISOString();
    else throw Object.assign(new Error('Data non valida'), { status: 400 });
  }
  return out;
};
const drawErr = (res, err) => {
  if (err.status === 400) return res.status(400).json({ error: err.message });
  if (isMissingColumn(err) || err.code === '42P01' || err.code === 'PGRST205') return res.status(409).json({ error: DRAW_MIGRATION_MSG });
  return res.status(500).json({ error: err.message });
};

// GET /admin/draws — elenco con biglietti e premi collegati
app.get('/admin/draws', requireAdmin, async (req, res) => {
  try {
    const { data: draws, error } = await supabase.from('draws').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    const { data: prizes, error: pErr } = await supabase.from('prizes').select('id, name, draw_id, quantity, won_count, company:companies(name)');
    if (pErr) throw pErr;
    const out = [];
    for (const d of draws || []) {
      const tickets = await drawTickets(d.id, d.status === 'done' ? d.drawn_at : undefined);
      out.push({ ...d, tickets: tickets.length, participants: new Set(tickets.map((t) => t.user_id)).size,
        prizes: (prizes || []).filter((p) => p.draw_id === d.id).map((p) => ({ id: p.id, name: p.name, company: p.company?.name || '—', quantity: p.quantity ?? null, won: p.won_count ?? 0 })) });
    }
    res.json({
      draws: out,
      available_prizes: (prizes || []).filter((p) => !p.draw_id).map((p) => ({ id: p.id, name: p.name, company: p.company?.name || '—' })),
    });
  } catch (err) {
    drawErr(res, err);
  }
});

app.post('/admin/draws', requireAdmin, async (req, res) => {
  try {
    const f = drawFields(req.body);
    if (!f.name || !f.prize_name) return res.status(400).json({ error: 'Nome e premio sono obbligatori' });
    const { data, error } = await supabase.from('draws').insert([f]).select('*').single();
    if (error) throw error;
    res.status(201).json({ draw: data });
  } catch (err) {
    drawErr(res, err);
  }
});

app.patch('/admin/draws/:id', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Estrazione non trovata' });
    const f = drawFields(req.body);
    if (f.name === '' || f.prize_name === '') return res.status(400).json({ error: 'Nome e premio sono obbligatori' });
    if (!Object.keys(f).length) return res.status(400).json({ error: 'Nessuna modifica' });
    const { data, error } = await supabase.from('draws').update(f).eq('id', req.params.id).eq('status', 'open').select('id');
    if (error) throw error;
    if (!data?.length) return res.status(409).json({ error: 'Estrazione già effettuata o non trovata' });
    res.json({ ok: true });
  } catch (err) {
    drawErr(res, err);
  }
});

app.delete('/admin/draws/:id', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Estrazione non trovata' });
    const { data, error } = await supabase.from('draws').delete().eq('id', req.params.id).eq('status', 'open').select('id');
    if (error) throw error;
    if (!data?.length) return res.status(409).json({ error: 'Si possono eliminare solo estrazioni non ancora effettuate' });
    res.json({ ok: true });
  } catch (err) {
    drawErr(res, err);
  }
});

app.post('/admin/draws/:id/prizes', requireAdmin, async (req, res) => {
  try {
    const prizeId = req.body?.prize_id;
    if (!UUID_RE.test(req.params.id) || !UUID_RE.test(String(prizeId))) return res.status(400).json({ error: 'Dati non validi' });
    const { error } = await supabase.from('prizes').update({ draw_id: req.params.id }).eq('id', prizeId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    drawErr(res, err);
  }
});

app.delete('/admin/draws/:id/prizes/:prizeId', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id) || !UUID_RE.test(req.params.prizeId)) return res.status(400).json({ error: 'Dati non validi' });
    const { error } = await supabase.from('prizes').update({ draw_id: null }).eq('id', req.params.prizeId).eq('draw_id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    drawErr(res, err);
  }
});

// POST /admin/draws/:id/tickets — crea il premio-biglietto dedicato (azienda "La Lotteria") e lo collega
app.post('/admin/draws/:id/tickets', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Estrazione non trovata' });
    const { data: d, error } = await supabase.from('draws').select('*').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!d) return res.status(404).json({ error: 'Estrazione non trovata' });
    if (d.status !== 'open') return res.status(409).json({ error: 'Estrazione già effettuata' });
    const quantity = Number.parseInt(req.body?.quantity, 10);
    const tier = Number.parseInt(req.body?.tier ?? 3, 10);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000) return res.status(400).json({ error: 'Quantità non valida' });
    if (![1, 2, 3, 4].includes(tier)) return res.status(400).json({ error: 'Fascia non valida' });

    let company;
    const found = await supabase.from('companies').select('id').eq('is_platform', true).limit(1);
    if (found.error) {
      if (isMissingColumn(found.error)) return res.status(409).json({ error: 'Esegui prima la migrazione 011_platform_company.sql su Supabase' });
      throw found.error;
    }
    if (found.data?.[0]) company = found.data[0];
    else {
      const ins = await supabase.from('companies').insert([{ name: 'La Lotteria', description: 'Premi speciali della piattaforma', is_platform: true, is_partner: false }]).select('id').single();
      if (ins.error) throw ins.error;
      company = ins.data;
    }
    const { data: last } = await supabase.from('prizes').select('display_order').eq('company_id', company.id).order('display_order', { ascending: false }).limit(1);
    const name = String(req.body?.name || `Biglietto: ${d.prize_name}`).trim().slice(0, 120);
    const row = {
      company_id: company.id, name, label: name, weight: 1, is_active: true, display_order: (last?.[0]?.display_order || 0) + 1,
      quantity, tier, draw_id: d.id, available_until: d.draw_at ? d.draw_at.slice(0, 10) : undefined,
    };
    const { data, error: pErr } = await supabase.from('prizes').insert([Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined))]).select('id').single();
    if (pErr) {
      if (isMissingColumn(pErr)) return res.status(409).json({ error: `${WHEEL_MIGRATION_MSG}, 010 e 011` });
      throw pErr;
    }
    res.status(201).json({ prize_id: data.id });
  } catch (err) {
    drawErr(res, err);
  }
});

// POST /admin/draws/:id/run — estrae un biglietto a caso; si può fare una sola volta
app.post('/admin/draws/:id/run', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Estrazione non trovata' });
    const { data: d, error } = await supabase.from('draws').select('*').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!d) return res.status(404).json({ error: 'Estrazione non trovata' });
    if (d.status === 'done') return res.status(409).json({ error: 'Estrazione già effettuata' });
    const tickets = await drawTickets(d.id);
    if (!tickets.length) return res.status(400).json({ error: 'Nessun biglietto in gioco: collega un premio e aspetta che qualcuno lo vinca' });
    const win = tickets[crypto.randomInt(tickets.length)];
    const { data: u } = await supabase.from('users').select('id, nome, cognome, email, phone').eq('id', win.user_id).maybeSingle();
    const upd = { status: 'done', winner_user_id: win.user_id, winner_ticket_code: win.code, winner_label: maskName(u), tickets_at_draw: tickets.length, drawn_at: new Date().toISOString() };
    const { data: done, error: uErr } = await supabase.from('draws').update(upd).eq('id', d.id).eq('status', 'open').select('id');
    if (uErr) throw uErr;
    if (!done?.length) return res.status(409).json({ error: 'Estrazione già effettuata' });
    res.json({
      winner: { label: upd.winner_label, ticket_code: win.code, nome: u?.nome ?? null, cognome: u?.cognome ?? null, email: u?.email ?? null, phone: u?.phone ?? null },
      tickets: tickets.length,
      participants: new Set(tickets.map((t) => t.user_id)).size,
    });
  } catch (err) {
    drawErr(res, err);
  }
});

// ========== CRM AZIENDE / SPONSOR (ADMIN) ==========
const SPONSOR_STATUS = ['lead', 'trattativa', 'attiva', 'pausa', 'scaduta'];
const CRM_MIGRATION_MSG = 'Esegui prima la migrazione 009_sponsor_crm.sql su Supabase';
const CRM_TEXT = ['sponsor_package', 'contact_name', 'contact_email', 'contact_phone', 'internal_notes'];

// GET /admin/crm/companies — lista aziende con stato sponsor e metriche
app.get('/admin/crm/companies', requireStaff, async (req, res) => {
  try {
    const { data: companies, error } = await supabase.from('companies').select('*, prizes(*)').order('name');
    if (error) throw error;
    const { data: cats } = await supabase.from('categories').select('id, name');
    const catName = Object.fromEntries((cats || []).map((c) => [c.id, c.name]));
    const since30 = new Date(Date.now() - 30 * 86400000).toISOString();
    const metrics = {};
    const bump = (id, k) => {
      if (!id) return;
      (metrics[id] ||= { views: 0, plays: 0, wins: 0, losses: 0 })[k]++;
    };
    const { data: evs } = await supabase
      .from('events')
      .select('type, company_id')
      .in('type', ['company_view', 'play_click', 'spin', 'spin_lose'])
      .gte('created_at', since30)
      .limit(50000);
    for (const e of evs || []) bump(e.company_id, { company_view: 'views', play_click: 'plays', spin: 'wins', spin_lose: 'losses' }[e.type]);
    const today = todayStr();
    const slotIds = await activeSlotCompanyIds();
    const out = companies.filter((c) => !c.is_platform).map((c) => {
      const prizes = c.prizes || [];
      const m = metrics[c.id] || { views: 0, plays: 0, wins: 0, losses: 0 };
      return {
        id: c.id,
        name: c.name,
        logo_url: c.logo_url,
        color: c.color,
        is_partner: !!c.is_partner,
        category_id: c.category_id || null,
        category_name: c.category_id ? catName[c.category_id] || null : null,
        wheel_active: c.wheel_active !== false,
        active_prizes: prizes.filter((p) => p.is_active !== false).length,
        prizes_total: prizes.length,
        sponsor_status: c.sponsor_status || 'attiva',
        sponsor_package: c.sponsor_package ?? null,
        sponsor_start: c.sponsor_start ?? null,
        sponsor_end: c.sponsor_end ?? null,
        sponsor_fee: c.sponsor_fee ?? null,
        contact_name: c.contact_name ?? null,
        contact_email: c.contact_email ?? null,
        contact_phone: c.contact_phone ?? null,
        next_followup: c.next_followup ?? null,
        internal_notes: c.internal_notes ?? null,
        expiring: !!c.sponsor_end && c.sponsor_end >= today && c.sponsor_end <= new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        expired: !!c.sponsor_end && c.sponsor_end < today,
        followup_due: !!c.next_followup && c.next_followup <= today,
        metrics_30d: m,
        hidden_reason: sponsorHiddenReason(c),
        in_vetrina: slotIds.has(c.id),
      };
    });
    res.json({ companies: out, missing_migration: companies.length > 0 && !('sponsor_status' in companies[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/crm/companies/:id — aggiorna i campi sponsor/contatto
app.patch('/admin/crm/companies/:id', requireStaff, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Azienda non trovata' });
    const b = req.body || {};
    const upd = {};
    if (b.sponsor_status !== undefined) {
      if (!SPONSOR_STATUS.includes(b.sponsor_status)) return res.status(400).json({ error: 'Stato sponsor non valido' });
      upd.sponsor_status = b.sponsor_status;
    }
    for (const k of CRM_TEXT) if (b[k] !== undefined) upd[k] = b[k] === null || b[k] === '' ? null : String(b[k]).slice(0, k === 'internal_notes' ? 5000 : 200);
    for (const k of ['sponsor_start', 'sponsor_end', 'next_followup']) {
      if (b[k] === undefined) continue;
      if (b[k] === null || b[k] === '') upd[k] = null;
      else if (typeof b[k] === 'string' && DATE_RE.test(b[k])) upd[k] = b[k];
      else return res.status(400).json({ error: `Data non valida (${k})` });
    }
    if (b.sponsor_fee !== undefined) {
      if (b.sponsor_fee === null || b.sponsor_fee === '') upd.sponsor_fee = null;
      else {
        const n = Number(b.sponsor_fee);
        if (!Number.isFinite(n) || n < 0) return res.status(400).json({ error: 'Importo non valido' });
        upd.sponsor_fee = n;
      }
    }
    if (upd.sponsor_start && upd.sponsor_end && upd.sponsor_end < upd.sponsor_start) {
      return res.status(400).json({ error: 'La data di fine è precedente a quella di inizio' });
    }
    if (!Object.keys(upd).length) return res.status(400).json({ error: 'Nessuna modifica' });
    const { error } = await supabase.from('companies').update(upd).eq('id', req.params.id);
    if (error) {
      if (isMissingColumn(error)) return res.status(409).json({ error: CRM_MIGRATION_MSG });
      throw error;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== USERS MANAGEMENT (ADMIN) ==========
const publicUser = ({ password_hash, ...u }) => u;
const ROLES = ['user', 'partner', 'admin', 'commerciale'];

// GET /admin/users — lista utenti (mai l'hash della password)
app.get('/admin/users', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase.from('users').select('*');
    if (error) throw error;
    const users = data.map(publicUser).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /admin/vetrina — slot programmati
app.get('/admin/vetrina', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase.from('vetrina_slots').select('*, company:companies(id, name)');
    if (error) {
      if (['42P01', 'PGRST205'].includes(error.code)) {
        return res.json({ slots: [], missing: true });
      }
      throw error;
    }
    const today = todayStr();
    const { data: comps } = await supabase.from('companies').select('*, prizes(*)');
    const byId = new Map((comps || []).map((c) => [c.id, c]));
    const reasonFor = (s) => {
      if (s.starts_at && s.starts_at > today) return `programmato dal ${s.starts_at}`;
      if (s.ends_at && s.ends_at < today) return 'periodo di vetrina terminato';
      const c = byId.get(s.company_id);
      if (!c) return 'azienda non trovata';
      const sp = sponsorHiddenReason(c);
      if (sp) return `azienda nascosta: ${sp}`;
      if (c.wheel_active === false) return 'azienda nascosta: partecipazione alla ruota disattivata';
      if (!(c.prizes || []).some((p) => p.is_active !== false && prizeInWindow(p, today))) return 'azienda nascosta: nessun premio attivo';
      return null;
    };
    const slots = (data || [])
      .sort((a, b) => a.position - b.position || String(b.starts_at || '').localeCompare(String(a.starts_at || '')))
      .map((s) => ({ ...s, hidden_reason: reasonFor(s) }));
    const current = (await computeVetrina()).map((c) => ({ id: c.id, name: c.name }));
    res.json({ slots, current });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
app.post('/admin/vetrina', requireAdmin, async (req, res) => {
  try {
    const { position, company_id, starts_at, ends_at, note } = req.body || {};
    const pos = Number(position);
    if (!Number.isInteger(pos) || pos < 1 || pos > 4) return res.status(400).json({ error: 'Posizione non valida (1-4)' });
    if (!UUID_RE.test(String(company_id || ''))) return res.status(400).json({ error: 'Azienda non valida' });
    for (const d of [starts_at, ends_at]) {
      if (d && !DATE_RE.test(d)) return res.status(400).json({ error: 'Data non valida' });
    }
    if (starts_at && ends_at && ends_at < starts_at) return res.status(400).json({ error: 'La data di fine precede quella di inizio' });
    const { data, error } = await supabase
      .from('vetrina_slots')
      .insert({ position: pos, company_id, starts_at: starts_at || null, ends_at: ends_at || null, note: note ? String(note).slice(0, 200) : null })
      .select()
      .single();
    if (error) {
      if (['42P01', 'PGRST205'].includes(error.code)) return res.status(400).json({ error: 'Esegui prima la migrazione 006_growth.sql su Supabase' });
      throw error;
    }
    res.status(201).json({ slot: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/admin/vetrina/:id', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Slot non trovato' });
    const { error } = await supabase.from('vetrina_slots').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /admin/export/users — Excel utenti (filtri: from, to, company_id, only_winners, marketing_only)
app.get('/admin/export/users', requireAdmin, async (req, res) => {
  try {
    const { from, to, company_id, only_winners, marketing_only } = req.query;
    for (const d of [from, to]) if (d && !DATE_RE.test(String(d))) return res.status(400).json({ error: 'Data non valida' });
    if (company_id && !UUID_RE.test(String(company_id))) return res.status(400).json({ error: 'Azienda non valida' });

    const { data: usersAll, error: uErr } = await supabase.from('users').select('*');
    if (uErr) throw uErr;
    const { data: premi, error: pErr } = await supabase
      .from('user_premi')
      .select('user_id, company_id, used, won_at, company:companies(name)');
    if (pErr) throw pErr;

    const stats = new Map();
    for (const p of premi || []) {
      const s = stats.get(p.user_id) || { plays: 0, used: 0, companies: new Set(), byCompany: 0 };
      s.plays += 1;
      if (p.used) s.used += 1;
      if (p.company?.name) s.companies.add(p.company.name);
      if (company_id && p.company_id === company_id) s.byCompany += 1;
      stats.set(p.user_id, s);
    }
    const invited = new Map();
    for (const u of usersAll) if (u.referred_by) invited.set(u.referred_by, (invited.get(u.referred_by) || 0) + 1);

    const fromTs = from ? `${from}T00:00:00.000Z` : null;
    const toTs = to ? `${to}T23:59:59.999Z` : null;
    const rows = usersAll
      .filter((u) => !['admin', 'partner', 'commerciale'].includes(u.role))
      .filter((u) => !fromTs || String(u.created_at) >= fromTs)
      .filter((u) => !toTs || String(u.created_at) <= toTs)
      .filter((u) => !company_id || (stats.get(u.id)?.byCompany || 0) > 0)
      .filter((u) => !(only_winners === '1') || (stats.get(u.id)?.plays || 0) > 0)
      .filter((u) => !(marketing_only === '1') || u.marketing_consent === true)
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Utenti');
    ws.columns = [
      { header: 'ID', key: 'id', width: 38 },
      { header: 'Nome', key: 'nome', width: 18 },
      { header: 'Cognome', key: 'cognome', width: 18 },
      { header: 'Email', key: 'email', width: 32 },
      { header: 'Telefono', key: 'phone', width: 16 },
      { header: 'Registrato il', key: 'created', width: 18 },
      { header: 'Giocate', key: 'plays', width: 10 },
      { header: 'Premi usati', key: 'used', width: 12 },
      { header: 'Aziende giocate', key: 'companies', width: 40 },
      { header: 'Invitati', key: 'invited', width: 10 },
      { header: 'Consenso marketing', key: 'mk', width: 20 },
    ];
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    for (const u of rows) {
      const s = stats.get(u.id);
      ws.addRow({
        id: u.id,
        nome: u.nome || '',
        cognome: u.cognome || '',
        email: u.email || '',
        phone: u.phone || '',
        created: u.created_at ? new Date(u.created_at).toISOString().slice(0, 16).replace('T', ' ') : '',
        plays: s?.plays || 0,
        used: s?.used || 0,
        companies: s ? [...s.companies].join(', ') : '',
        invited: invited.get(u.id) || 0,
        mk: u.marketing_consent === true ? 'Sì' : 'No',
      });
    }
    ws.autoFilter = { from: 'A1', to: 'K1' };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="utenti-${new Date().toISOString().slice(0, 10)}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/users/:id — ruolo, attivo/disattivo, azienda collegata
app.patch('/admin/users/:id', requireAdmin, async (req, res) => {
  try {
    const { role, is_active, company_id } = req.body;
    const updates = {};
    if (role !== undefined) {
      if (!ROLES.includes(role)) return res.status(400).json({ error: 'Ruolo non valido' });
      updates.role = role;
    }
    if (is_active !== undefined) updates.is_active = !!is_active;
    if (company_id !== undefined) updates.company_id = company_id || null;

    if (req.params.id === req.user.id && (updates.role && updates.role !== 'admin' || updates.is_active === false)) {
      return res.status(400).json({ error: 'Non puoi togliere i permessi o disattivare il tuo stesso account' });
    }
    if (!Object.keys(updates).length) return res.status(400).json({ error: 'Nessuna modifica' });

    const { data, error } = await supabase.from('users').update(updates).eq('id', req.params.id).select();
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Utente non trovato' });
    res.json({ user: publicUser(data[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/users/:id/reset-password
app.post('/admin/users/:id/reset-password', requireAdmin, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 12) return res.status(400).json({ error: 'Password deve essere almeno 12 caratteri' });
    const password_hash = await bcryptjs.hash(password, 10);
    const { data, error } = await supabase.from('users').update({ password_hash }).eq('id', req.params.id).select('id');
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Utente non trovato' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== COMPANIES MANAGEMENT (ADMIN) ==========
// GET /admin/companies — List all companies
app.get('/admin/companies', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('companies')
      .select('*, prizes(id, name, weight, is_active, display_order)')
      .order('name');
    if (error) throw error;
    const { data: linked } = await supabase
      .from('users')
      .select('id, email, nome, is_active, company_id')
      .not('company_id', 'is', null);
    const slotIds = await activeSlotCompanyIds();
    const companies = data.map((c) => ({ ...c, accounts: (linked || []).filter((u) => u.company_id === c.id), in_vetrina: slotIds.has(c.id), hidden_reason: sponsorHiddenReason(c) }));
    res.json({ companies });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Limite di aziende per ruota (sottocategoria, oppure "Altro" della categoria) — solo se i limiti sono attivi
const categoryRoomError = async (categoryId, excludeCompanyId, subcategoryId = null) => {
  if (!categoryId && !subcategoryId) return null;
  const st = await wheel.getSettings();
  if (!st.enforce_limits) return null;
  let q = supabase.from('companies').select('*', { count: 'exact', head: true });
  q = subcategoryId ? q.eq('subcategory_id', subcategoryId) : q.eq('category_id', categoryId).is('subcategory_id', null);
  if (excludeCompanyId) q = q.neq('id', excludeCompanyId);
  const { count, error } = await q;
  if (error) return null;
  return (count || 0) >= st.max_companies ? `Questa ruota ha già ${st.max_companies} aziende (massimo consentito)` : null;
};

// POST /admin/companies — Create new company
app.post('/admin/companies', requireAdmin, async (req, res) => {
  try {
    const { name, description, website, instagram, logo_url, color, is_partner, partner_story, partner_tagline, contact_email, contact_name } = req.body;
    const catalog = catalogFields(req.body);
    const roomErr = await categoryRoomError(catalog.category_id, null, catalog.subcategory_id);
    if (roomErr) return res.status(400).json({ error: roomErr });

    if (!name) return res.status(400).json({ error: 'Nome azienda obbligatorio' });
    
    const baseFields = {
      name,
      description,
      website,
      instagram,
      logo_url,
      color,
      is_partner: is_partner || false,
      partner_story,
      partner_tagline,
      contact_email,
      contact_name,
    };
    const insertCompany = (extra) =>
      supabase.from('companies').insert([stripUndefined({ ...baseFields, ...extra })]).select();
    let { data, error } = await insertCompany(catalog);
    // Migrazione 005 non ancora eseguita: salva comunque i campi di base
    if (error && isMissingColumn(error) && Object.keys(catalog).length) ({ data, error } = await insertCompany({}));
    
    if (error) throw error;
    res.status(201).json({ company: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/companies/:id — Update company
app.patch('/admin/companies/:id', requireAdmin, async (req, res) => {
  try {
    const { name, description, website, instagram, logo_url, color, is_partner, partner_story, partner_tagline, contact_email, contact_name } = req.body;
    
    const baseFields = {
      name,
      description,
      website,
      instagram,
      logo_url,
      color,
      is_partner,
      partner_story,
      partner_tagline,
      contact_email,
      contact_name,
    };
    const catalog = catalogFields(req.body);
    if (catalog.category_id || catalog.subcategory_id) {
      const { data: cur } = await supabase.from('companies').select('category_id, subcategory_id').eq('id', req.params.id).maybeSingle();
      if (cur?.category_id !== catalog.category_id || cur?.subcategory_id !== catalog.subcategory_id) {
        const roomErr = await categoryRoomError(catalog.category_id, req.params.id, catalog.subcategory_id);
        if (roomErr) return res.status(400).json({ error: roomErr });
      }
    }
    const updateCompany = (extra) =>
      supabase.from('companies').update(stripUndefined({ ...baseFields, ...extra })).eq('id', req.params.id).select();
    let { data, error } = await updateCompany(catalog);
    // Migrazione 005 non ancora eseguita: salva comunque i campi di base
    if (error && isMissingColumn(error) && Object.keys(catalog).length) ({ data, error } = await updateCompany({}));
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Azienda non trovata' });
    res.json({ company: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /admin/companies/:id — Delete company (soft delete with is_active or hard delete)
app.delete('/admin/companies/:id', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('companies')
      .delete()
      .eq('id', req.params.id)
      .select();
    
    if (error && error.code === '23503') {
      // Ha premi già vinti: disattiva premi e toglie dalla vetrina, storico intatto
      await supabase.from('prizes').update({ is_active: false }).eq('company_id', req.params.id);
      await supabase.from('companies').update({ is_partner: false }).eq('id', req.params.id);
      return res.json({ success: true, deactivated: true, message: 'Azienda con premi già vinti: premi disattivati e rimossa dalla vetrina' });
    }
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Azienda non trovata' });
    res.json({ success: true, message: 'Azienda eliminata' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Campi catalogo accettati da create/update azienda ('' -> null, undefined -> non toccare)
const isMissingColumn = (e) => !!e && (e.code === '42703' || e.code === 'PGRST204' || /column|schema cache/i.test(e.message || ''));
const stripUndefined = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
const catalogFields = (body = {}) => {
  const out = {};
  for (const key of ['category_id', 'subcategory_id']) {
    if (body[key] === undefined) continue;
    out[key] = body[key] && UUID_RE.test(String(body[key])) ? body[key] : null;
  }
  for (const key of ['cover_url', 'city']) {
    if (body[key] === undefined) continue;
    out[key] = typeof body[key] === 'string' && body[key].trim() ? body[key].trim().slice(0, 500) : null;
  }
  if (body.featured_order !== undefined) {
    const n = Number(body.featured_order);
    out.featured_order = Number.isInteger(n) && n > 0 ? n : null;
  }
  return out;
};

const slugify = (str) =>
  String(str)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'categoria';

// ========== CATEGORIES MANAGEMENT (ADMIN) ==========
app.get('/admin/categories', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('id, parent_id, name, slug, icon, display_order, is_active')
      .order('display_order')
      .order('name');
    if (error) throw error;
    res.json({ categories: data });
  } catch (err) {
    if (err.code === '42P01' || err.code === 'PGRST205') return res.status(500).json({ error: 'Tabella categorie assente: esegui la migrazione 005_catalog.sql su Supabase' });
    res.status(500).json({ error: err.message });
  }
});

app.post('/admin/categories', requireAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    if (!name) return res.status(400).json({ error: 'Nome categoria obbligatorio' });
    const parent_id = req.body?.parent_id && UUID_RE.test(String(req.body.parent_id)) ? req.body.parent_id : null;
    const icon = typeof req.body?.icon === 'string' ? req.body.icon.trim().slice(0, 40) || null : null;
    const base = slugify(name);
    let row;
    for (let i = 0; i < 5 && !row; i++) {
      const slug = i === 0 ? base : `${base}-${i + 1}`;
      const { data, error } = await supabase
        .from('categories')
        .insert([{ name, slug, parent_id, icon, display_order: Number(req.body?.display_order) || 99 }])
        .select()
        .single();
      if (error && error.code !== '23505') throw error;
      row = data;
    }
    if (!row) return res.status(409).json({ error: 'Esiste già una categoria con questo nome' });
    res.status(201).json({ category: row });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/admin/categories/:id', requireAdmin, async (req, res) => {
  try {
    const { name, icon, display_order, is_active } = req.body || {};
    const update = stripUndefined({
      name: typeof name === 'string' ? name.trim().slice(0, 80) || undefined : undefined,
      icon: typeof icon === 'string' ? icon.trim().slice(0, 40) || null : undefined,
      display_order: Number.isFinite(Number(display_order)) && display_order !== undefined ? Number(display_order) : undefined,
      is_active: typeof is_active === 'boolean' ? is_active : undefined,
    });
    if (!Object.keys(update).length) return res.status(400).json({ error: 'Nessuna modifica' });
    const { data, error } = await supabase.from('categories').update(update).eq('id', req.params.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Categoria non trovata' });
    res.json({ category: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/admin/categories/:id', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase.from('categories').delete().eq('id', req.params.id).select('id');
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Categoria non trovata' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== PRIZES MANAGEMENT (ADMIN) ==========
// GET /admin/prizes — List all prizes with company info
app.get('/admin/prizes', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('prizes')
      .select('*, companies(id, name)')
      .order('name');
    if (error) throw error;
    res.json({ prizes: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/prizes — Create new prize
app.post('/admin/prizes', requireAdmin, async (req, res) => {
  try {
    const { company_id, name, description, image_url, weight, is_active, expires_at } = req.body;
    const cfg = prizeConfigFields(req.body);
    if (cfg.error) return res.status(400).json({ error: cfg.error });

    if (!company_id || !name) return res.status(400).json({ error: 'ID azienda e nome premio obbligatori' });

    const st = await wheel.getSettings();
    if (st.enforce_limits) {
      const { count } = await supabase.from('prizes').select('*', { count: 'exact', head: true }).eq('company_id', company_id).eq('is_active', true);
      if ((count || 0) >= st.max_prizes) return res.status(400).json({ error: `Ogni azienda può avere al massimo ${st.max_prizes} premi attivi` });
    }

    const { data: existing, error: existingErr } = await supabase
      .from('prizes')
      .select('display_order')
      .eq('company_id', company_id)
      .order('display_order', { ascending: false })
      .limit(1);
    if (existingErr) throw existingErr;
    const nextOrder = (existing?.[0]?.display_order || 0) + 1;
    
    const { data, error } = await supabase
      .from('prizes')
      .insert([Object.fromEntries(Object.entries({
        company_id,
        name,
        label: name, // la colonna label è NOT NULL nello schema originale
        description,
        image_url,
        weight: weight || 1,
        is_active: is_active !== false,
        expires_at,
        display_order: nextOrder,
        ...cfg.fields,
      }).filter(([, v]) => v !== undefined))])
      .select();
    
    if (error) {
      if (isMissingColumn(error)) return res.status(400).json({ error: WHEEL_MIGRATION_MSG });
      throw error;
    }
    res.status(201).json({ prize: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/prizes/:id — Update prize
// PATCH /admin/prizes/reorder — update visual order only (never touches weight/probability)
app.patch('/admin/prizes/reorder', requireAdmin, async (req, res) => {
  try {
    const { order } = req.body; // [{ id, display_order }, ...]
    if (!Array.isArray(order) || order.length === 0) {
      return res.status(400).json({ error: 'Lista ordine non valida' });
    }
    await Promise.all(
      order.map(({ id, display_order }) =>
        supabase.from('prizes').update({ display_order }).eq('id', id)
      )
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/admin/prizes/:id', requireAdmin, async (req, res) => {
  try {
    const { name, description, image_url, weight, is_active, expires_at } = req.body;
    const extra = prizeConfigFields(req.body);
    if (extra.error) return res.status(400).json({ error: extra.error });

    const { data, error } = await supabase
      .from('prizes')
      .update(stripUndefined({ name, label: name, description, image_url, weight, is_active, expires_at, ...extra.fields }))
      .eq('id', req.params.id)
      .select();

    if (error) {
      if (isMissingColumn(error)) return res.status(400).json({ error: WHEEL_MIGRATION_MSG });
      throw error;
    }
    if (!data?.length) return res.status(404).json({ error: 'Premio non trovato' });
    res.json({ prize: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Campi di configurazione premio: quantità, finestra di disponibilità (null = nessun limite)
function prizeConfigFields(body) {
  const fields = {};
  if ('quantity' in body) {
    if (body.quantity === null || body.quantity === '') fields.quantity = null;
    else {
      const q = Number(body.quantity);
      if (!Number.isInteger(q) || q < 0 || q > 1000000) return { error: 'Quantità non valida' };
      fields.quantity = q;
    }
  }
  for (const k of ['available_from', 'available_until']) {
    if (k in body) {
      if (!body[k]) fields[k] = null;
      else if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body[k]))) return { error: 'Data non valida' };
      else fields[k] = body[k];
    }
  }
  if (fields.available_from && fields.available_until && fields.available_until < fields.available_from) {
    return { error: 'La data di fine precede quella di inizio' };
  }
  if ('tier' in body && body.tier != null) {
    const t = Number(body.tier);
    if (!Number.isInteger(t) || t < 1 || t > 4) return { error: 'Fascia non valida (1-4)' };
    fields.tier = t;
  }
  if ('weight' in body && body.weight != null) {
    const w = Number(body.weight);
    if (!Number.isInteger(w) || w < 1 || w > 1000) return { error: 'Peso non valido (1-1000)' };
  }
  return { fields };
}
const WHEEL_MIGRATION_MSG = 'Esegui prima le migrazioni 007_wheel_config.sql e 008_wheel_tiers.sql su Supabase';

// GET /admin/companies/:id/wheel — configurazione completa della ruota di un'azienda
app.get('/admin/companies/:id/wheel', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Azienda non trovata' });
    const { data: company, error } = await supabase.from('companies').select('*').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!company) return res.status(404).json({ error: 'Azienda non trovata' });
    const { data: prizes, error: pErr } = await supabase.from('prizes').select('*').eq('company_id', req.params.id).order('display_order');
    if (pErr) throw pErr;
    const won = new Map();
    await Promise.all(
      prizes.map(async (p) => {
        if (p.won_count !== undefined && p.won_count !== null) { won.set(p.id, p.won_count); return; }
        const { count } = await supabase.from('user_premi').select('*', { count: 'exact', head: true }).eq('prize_id', p.id);
        won.set(p.id, count || 0);
      })
    );
    const missing = !('wheel_active' in company) || (prizes[0] && !('quantity' in prizes[0]) ) || (prizes[0] && !('tier' in prizes[0]));
    const settings = await wheel.getSettings();
    res.json({
      missing_migration: missing,
      company: {
        id: company.id,
        name: company.name,
        wheel_active: company.wheel_active !== false,
        lose_chance: company.lose_chance ?? 0,
        win_message: company.win_message ?? '',
        lose_message: company.lose_message ?? '',
      },
      settings: { min_prizes: settings.min_prizes, max_prizes: settings.max_prizes, enforce_limits: settings.enforce_limits },
      prizes: prizes.map((p) => ({
        id: p.id,
        name: p.name,
        tier: p.tier || 1,
        weight: p.weight || 1,
        is_active: p.is_active,
        quantity: p.quantity ?? null,
        available_from: p.available_from ?? null,
        available_until: p.available_until ?? null,
        won: won.get(p.id) || 0,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/companies/:id/wheel — attiva/disattiva ruota, probabilità di "non vinci", messaggi
app.patch('/admin/companies/:id/wheel', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.id)) return res.status(404).json({ error: 'Azienda non trovata' });
    const { wheel_active, lose_chance, win_message, lose_message } = req.body || {};
    const fields = {};
    if (wheel_active !== undefined) {
      if (typeof wheel_active !== 'boolean') return res.status(400).json({ error: 'Valore non valido' });
      fields.wheel_active = wheel_active;
    }
    if (lose_chance !== undefined) {
      const n = Number(lose_chance);
      if (!Number.isInteger(n) || n < 0 || n > 90) return res.status(400).json({ error: 'La probabilità di non vincere deve essere tra 0 e 90' });
      fields.lose_chance = n;
    }
    for (const [k, v] of [['win_message', win_message], ['lose_message', lose_message]]) {
      if (v !== undefined) fields[k] = v ? String(v).slice(0, 300) : null;
    }
    const { data, error } = await supabase.from('companies').update(fields).eq('id', req.params.id).select('id');
    if (error) {
      if (isMissingColumn(error)) return res.status(400).json({ error: WHEEL_MIGRATION_MSG });
      throw error;
    }
    if (!data?.length) return res.status(404).json({ error: 'Azienda non trovata' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET/PATCH /admin/wheel-settings — impostazioni globali della ruota (percentuali massime per fascia, limiti)
app.get('/admin/wheel-settings', requireAdmin, async (req, res) => {
  try {
    const settings = await wheel.getSettings(true);
    const { error } = await supabase.from('wheel_settings').select('id').limit(1);
    res.json({ settings, missing_migration: !!error });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/admin/wheel-settings', requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const patch = {};
    if (b.tier_caps !== undefined) {
      const caps = {};
      let total = 0;
      for (const t of ['1', '2', '3', '4']) {
        const v = Number(b.tier_caps?.[t]);
        if (!Number.isFinite(v) || v < 0 || v > 1) return res.status(400).json({ error: 'Percentuali non valide' });
        caps[t] = Math.round(v * 10000) / 10000;
        total += caps[t];
      }
      if (Math.abs(total - 1) > 0.001) return res.status(400).json({ error: 'Le percentuali delle quattro fasce devono fare esattamente 100%' });
      patch.tier_caps = caps;
    }
    for (const k of ['min_companies', 'max_companies', 'min_prizes', 'max_prizes']) {
      if (b[k] !== undefined) {
        const n = Number(b[k]);
        if (!Number.isInteger(n) || n < 1 || n > 1000) return res.status(400).json({ error: `Valore non valido per ${k}` });
        patch[k] = n;
      }
    }
    if (b.enforce_limits !== undefined) {
      if (typeof b.enforce_limits !== 'boolean') return res.status(400).json({ error: 'Valore non valido' });
      patch.enforce_limits = b.enforce_limits;
    }
    const cur = await wheel.getSettings(true);
    const merged = { ...cur, ...patch };
    if (merged.min_companies > merged.max_companies || merged.min_prizes > merged.max_prizes) {
      return res.status(400).json({ error: 'Il minimo non può superare il massimo' });
    }
    const saved = await wheel.saveSettings(patch);
    res.json({ settings: saved });
  } catch (err) {
    if (err.code === '42P01' || err.code === 'PGRST205') return res.status(400).json({ error: WHEEL_MIGRATION_MSG });
    res.status(500).json({ error: err.message });
  }
});

// DELETE /admin/prizes/:id
app.delete('/admin/prizes/:id', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('prizes')
      .delete()
      .eq('id', req.params.id)
      .select();
    
    if (error && error.code === '23503') {
      // Premio già vinto da qualcuno: non si può cancellare, lo disattiviamo (storico intatto)
      const { error: e2 } = await supabase.from('prizes').update({ is_active: false }).eq('id', req.params.id);
      if (e2) throw e2;
      return res.json({ success: true, deactivated: true, message: 'Premio già vinto da utenti: disattivato (non sarà più estratto)' });
    }
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Premio non trovato' });
    res.json({ success: true, message: 'Premio eliminato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== DISCOUNT CODES MANAGEMENT (ADMIN) ==========
// GET /admin/discount-codes — List all discount codes
app.get('/admin/discount-codes', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('discount_codes')
      .select('*, companies(id, name)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ codes: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/discount-codes — Generate new discount code (auto-generates format)
app.post('/admin/discount-codes', requireAdmin, async (req, res) => {
  try {
    const { company_id, max_uses, discount_type, discount_value, valid_from, valid_until, validation_method, api_endpoint, api_key_encrypted } = req.body;
    
    if (!company_id || !discount_type || discount_value === undefined) {
      return res.status(400).json({ error: 'ID azienda, tipo sconto e valore obbligatori' });
    }
    
    // Auto-generate code in format LOTTERIA-XXXXXX
    const codeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const randomCode = Array.from({ length: 8 }, () => 
      codeAlphabet[Math.floor(Math.random() * codeAlphabet.length)]
    ).join('');
    const code = `LOTTERIA-${randomCode}`;
    
    const { data, error } = await supabase
      .from('discount_codes')
      .insert([{
        company_id,
        code,
        max_uses: max_uses || 1,
        discount_type,
        discount_value,
        valid_from: valid_from || new Date().toISOString(),
        valid_until,
        validation_method: validation_method || 'manual',
        api_endpoint,
        api_key_encrypted,
        is_active: true,
      }])
      .select();
    
    if (error) throw error;
    res.status(201).json({ code: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /admin/discount-codes/:id — Update discount code
app.patch('/admin/discount-codes/:id', requireAdmin, async (req, res) => {
  try {
    const { max_uses, is_active, valid_until, discount_value } = req.body;
    
    const { data, error } = await supabase
      .from('discount_codes')
      .update({
        max_uses,
        is_active,
        valid_until,
        discount_value,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Codice sconto non trovato' });
    res.json({ code: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== COLLABORAZIONI (ADMIN): tipo di accordo e regole dei codici ==========
const COLLAB_MISSING = 'Per attivare la gestione delle collaborazioni serve la migrazione 015 (supabase/migrations/015_collaborations.sql).';
const collabMissing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /collaborations|collaboration_coupons|collaboration_log|schema cache/i.test(e.message || ''));
const RULE_KEYS = ['custom_wheel', 'custom_wheel_fee', 'contract_type', 'code_prefix', 'code_style', 'code_length', 'code_group', 'serial_pad', 'serial_next', 'ttl_days', 'coupon_mode', 'fixed_coupon', 'notes'];

const collabLog = async (companyId, actorId, action, detail) => {
  try { await supabase.from('collaboration_log').insert([{ company_id: companyId, actor_id: actorId ?? null, action, detail: detail ?? null }]); } catch { /* il registro non deve bloccare */ }
};

const couponCounts = async (companyId) => {
  const { data } = await supabase.from('collaboration_coupons').select('assigned_win_id').eq('company_id', companyId).limit(20000);
  const rows = data || [];
  const assigned = rows.filter((r) => r.assigned_win_id).length;
  return { free: rows.length - assigned, assigned, total: rows.length };
};

// GET /admin/collaborations — tutte le aziende con il loro accordo
app.get('/admin/collaborations', requireAdmin, async (req, res) => {
  try {
    const { data: companies, error } = await supabase.from('companies').select('*').order('name');
    if (error) throw error;
    const { data: collabs, error: ce } = await supabase.from('collaborations').select('*');
    if (ce) {
      if (collabMissing(ce)) return res.json({ items: [], missing_migration: true });
      throw ce;
    }
    const { data: coupons } = await supabase.from('collaboration_coupons').select('company_id, assigned_win_id').limit(50000);
    const cnt = {};
    for (const c of coupons || []) {
      const o = (cnt[c.company_id] ||= { free: 0, assigned: 0 });
      if (c.assigned_win_id) o.assigned++; else o.free++;
    }
    const byCo = Object.fromEntries((collabs || []).map((c) => [c.company_id, c]));
    const { data: reqs } = await supabase.from('wheel_unlock_requests').select('company_id').eq('status', 'pending');
    const pendingBy = {};
    for (const r of reqs || []) pendingBy[r.company_id] = (pendingBy[r.company_id] || 0) + 1;
    const items = companies.filter((c) => !c.is_platform).map((c) => ({
      company: { id: c.id, name: c.name, logo_url: c.logo_url ?? null, color: c.color ?? null },
      collaboration: byCo[c.id] ?? null,
      sponsor_status: c.sponsor_status ?? null,
      sponsor_start: c.sponsor_start ?? null,
      sponsor_end: c.sponsor_end ?? null,
      sponsor_fee: c.sponsor_fee ?? null,
      coupons: cnt[c.id] ?? { free: 0, assigned: 0 },
      unlock_requests: pendingBy[c.id] ?? 0,
    }));
    res.json({ items, missing_migration: false });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /admin/collaborations/:companyId — dettaglio: regole, anteprima codici, registro modifiche
app.get('/admin/collaborations/:companyId', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.companyId)) return res.status(404).json({ error: 'Azienda non trovata' });
    const { data: co, error } = await supabase.from('companies').select('*').eq('id', req.params.companyId).maybeSingle();
    if (error) throw error;
    if (!co) return res.status(404).json({ error: 'Azienda non trovata' });
    const rule = await loadCollab(co.id);
    const { data: logRows, error: le } = await supabase.from('collaboration_log').select('id, action, detail, created_at, actor_id').eq('company_id', co.id).order('created_at', { ascending: false }).limit(12);
    if (le && collabMissing(le)) return res.status(409).json({ error: COLLAB_MISSING });
    const actorIds = [...new Set((logRows || []).map((l) => l.actor_id).filter(Boolean))];
    const { data: actors } = actorIds.length ? await supabase.from('users').select('id, nome, cognome').in('id', actorIds) : { data: [] };
    const actorBy = Object.fromEntries((actors || []).map((a) => [a.id, { nome: a.nome, cognome: a.cognome }]));
    const log = (logRows || []).map(({ actor_id, ...l }) => ({ ...l, actor: actorBy[actor_id] ?? null }));
    const counts = await couponCounts(co.id);
    const { data: ur } = await supabase.from('wheel_unlock_requests').select('id, contact, message, status, created_at, handled_at').eq('company_id', co.id).order('created_at', { ascending: false }).limit(10);
    const unlockRows = ur || [];
    const { count: wins } = await supabase.from('user_premi').select('id', { count: 'exact', head: true }).eq('company_id', co.id);
    res.json({
      company: { id: co.id, name: co.name },
      rule: Object.fromEntries(RULE_KEYS.map((k) => [k, rule[k] ?? null])),
      unlock_requests: unlockRows,
      saved: rule.exists,
      sponsor: { status: co.sponsor_status ?? null, start: co.sponsor_start ?? null, end: co.sponsor_end ?? null, fee: co.sponsor_fee ?? null },
      coupons: counts,
      wins: wins ?? 0,
      examples: Array.from({ length: 3 }, (_, i) => buildCode(rule, Number(rule.serial_next || 1) + i)),
      log: log || [],
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /admin/collaborations/:companyId — salva tipo di accordo, durata e regole dei codici
app.put('/admin/collaborations/:companyId', requireAdmin, async (req, res) => {
  try {
    const id = req.params.companyId;
    if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Azienda non trovata' });
    const b = req.body || {};
    const prev = await loadCollab(id);
    const int = (v, min, max, label) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) throw Object.assign(new Error(`${label}: valore tra ${min} e ${max}`), { status: 400 });
      return n;
    };
    let fee = b.custom_wheel_fee === undefined ? prev.custom_wheel_fee : (b.custom_wheel_fee === null || b.custom_wheel_fee === '' ? null : Number(b.custom_wheel_fee));
    if (fee !== null && fee !== undefined && (!Number.isFinite(fee) || fee < 0)) return res.status(400).json({ error: 'Importo della ruota personalizzata non valido' });
    const rule = {
      custom_wheel: b.custom_wheel === undefined ? !!prev.custom_wheel : b.custom_wheel === true,
      custom_wheel_fee: fee ?? null,
      contract_type: b.contract_type ?? prev.contract_type,
      code_prefix: cleanPrefix(b.code_prefix ?? prev.code_prefix),
      code_style: b.code_style ?? prev.code_style,
      code_length: int(b.code_length ?? prev.code_length, 4, 16, 'Lunghezza codice'),
      code_group: int(b.code_group ?? prev.code_group, 0, 8, 'Gruppi di caratteri'),
      serial_pad: int(b.serial_pad ?? prev.serial_pad, 3, 10, 'Cifre del seriale'),
      serial_next: int(b.serial_next ?? prev.serial_next, 1, 2000000000, 'Prossimo numero seriale'),
      ttl_days: int(b.ttl_days ?? prev.ttl_days, 1, 730, 'Validità dei codici (giorni)'),
      coupon_mode: b.coupon_mode ?? prev.coupon_mode,
      fixed_coupon: b.fixed_coupon === undefined ? prev.fixed_coupon : (String(b.fixed_coupon || '').trim().slice(0, 40) || null),
      notes: b.notes === undefined ? prev.notes : (String(b.notes || '').slice(0, 2000) || null),
    };
    if (!COLLAB_TYPES.includes(rule.contract_type)) return res.status(400).json({ error: 'Tipologia di accordo non valida' });
    if (!['random', 'sequential'].includes(rule.code_style)) return res.status(400).json({ error: 'Stile del codice non valido' });
    if (!['none', 'fixed', 'list'].includes(rule.coupon_mode)) return res.status(400).json({ error: 'Tipo di codice sconto non valido' });
    if (rule.code_prefix.length < 2) return res.status(400).json({ error: 'Il prefisso deve avere almeno 2 caratteri (lettere o numeri)' });
    if (rule.coupon_mode === 'fixed' && !rule.fixed_coupon) return res.status(400).json({ error: 'Inserisci il codice sconto fisso' });
    if (rule.code_style === 'sequential') {
      const { data: clash } = await supabase.from('collaborations').select('company_id').eq('code_prefix', rule.code_prefix).eq('code_style', 'sequential').neq('company_id', id).limit(1);
      if (clash?.length) return res.status(409).json({ error: 'Questo prefisso seriale è già usato da un\'altra azienda: scegline uno diverso' });
    }
    const { error } = await supabase.from('collaborations').upsert({ company_id: id, ...rule, updated_by: req.user.id, updated_at: new Date().toISOString() });
    if (error) {
      if (collabMissing(error)) return res.status(409).json({ error: COLLAB_MISSING });
      throw error;
    }

    // durata e compenso restano nella scheda sponsor dell'azienda (un'unica fonte)
    const upd = {};
    for (const k of ['sponsor_start', 'sponsor_end']) {
      if (b[k] === undefined) continue;
      if (b[k] === null || b[k] === '') upd[k] = null;
      else if (typeof b[k] === 'string' && DATE_RE.test(b[k])) upd[k] = b[k];
      else return res.status(400).json({ error: 'Data non valida' });
    }
    if (b.sponsor_fee !== undefined) {
      if (b.sponsor_fee === null || b.sponsor_fee === '') upd.sponsor_fee = null;
      else { const n = Number(b.sponsor_fee); if (!Number.isFinite(n) || n < 0) return res.status(400).json({ error: 'Importo non valido' }); upd.sponsor_fee = n; }
    }
    if (upd.sponsor_start && upd.sponsor_end && upd.sponsor_end < upd.sponsor_start) return res.status(400).json({ error: 'La data di fine è precedente a quella di inizio' });
    if (Object.keys(upd).length) await supabase.from('companies').update(upd).eq('id', id);

    const changed = {};
    for (const k of RULE_KEYS) if ((prev[k] ?? null) !== (rule[k] ?? null)) changed[k] = { da: prev[k] ?? null, a: rule[k] ?? null };
    await collabLog(id, req.user.id, prev.exists ? 'regole aggiornate' : 'accordo creato', { changed, ...upd });
    res.json({ ok: true });
  } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

// POST /admin/collaborations/:companyId/coupons — aggiunge codici sconto all'elenco dell'azienda
app.post('/admin/collaborations/:companyId/coupons', requireAdmin, async (req, res) => {
  try {
    const id = req.params.companyId;
    if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Azienda non trovata' });
    const raw = Array.isArray(req.body?.codes) ? req.body.codes : String(req.body?.codes || '').split(/[\n,;]+/);
    const codes = [...new Set(raw.map((c) => String(c).trim()).filter((c) => c && c.length <= 40))];
    if (!codes.length) return res.status(400).json({ error: 'Nessun codice valido da aggiungere' });
    if (codes.length > 5000) return res.status(400).json({ error: 'Massimo 5000 codici per volta' });
    const { data: existing } = await supabase.from('collaboration_coupons').select('code').eq('company_id', id).in('code', codes.slice(0, 1000));
    const have = new Set((existing || []).map((e) => e.code));
    const fresh = codes.filter((c) => !have.has(c));
    for (let i = 0; i < fresh.length; i += 500) {
      const { error } = await supabase.from('collaboration_coupons').upsert(fresh.slice(i, i + 500).map((code) => ({ company_id: id, code })), { onConflict: 'company_id,code', ignoreDuplicates: true });
      if (error) { if (collabMissing(error)) return res.status(409).json({ error: COLLAB_MISSING }); throw error; }
    }
    await collabLog(id, req.user.id, 'codici sconto aggiunti', { aggiunti: fresh.length, gia_presenti: codes.length - fresh.length });
    res.json({ ok: true, added: fresh.length, skipped: codes.length - fresh.length, coupons: await couponCounts(id) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /admin/collaborations/:companyId/coupons — svuota i codici sconto non ancora assegnati
app.delete('/admin/collaborations/:companyId/coupons', requireAdmin, async (req, res) => {
  try {
    const id = req.params.companyId;
    if (!UUID_RE.test(id)) return res.status(404).json({ error: 'Azienda non trovata' });
    const { error } = await supabase.from('collaboration_coupons').delete().eq('company_id', id).is('assigned_win_id', null);
    if (error) throw error;
    await collabLog(id, req.user.id, 'codici sconto liberi rimossi', null);
    res.json({ ok: true, coupons: await couponCounts(id) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /admin/collaborations/:companyId/unlock-requests/:rid/handled — segna una richiesta di sblocco come gestita
app.post('/admin/collaborations/:companyId/unlock-requests/:rid/handled', requireAdmin, async (req, res) => {
  try {
    if (!UUID_RE.test(req.params.companyId) || !UUID_RE.test(req.params.rid)) return res.status(404).json({ error: 'Richiesta non trovata' });
    const { error } = await supabase.from('wheel_unlock_requests').update({ status: 'handled', handled_at: new Date().toISOString(), handled_by: req.user.id }).eq('id', req.params.rid).eq('company_id', req.params.companyId);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ========== PARTNER REQUESTS MANAGEMENT (ADMIN) ==========
// GET /admin/partner-requests — List all pending partner signup requests
app.get('/admin/partner-requests', requireStaff, async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    const query = supabase
      .from('partner_requests')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (status !== 'all') {
      query.eq('status', status);
    }
    
    const { data, error } = await query;
    if (error) throw error;
    res.json({ requests: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/partner-requests/:id/approve — Approve request and create partner account
app.post('/admin/partner-requests/:id/approve', requireAdmin, async (req, res) => {
  try {
    const { password } = req.body;
    
    if (!password || password.length < 12) {
      return res.status(400).json({ error: 'Password deve essere almeno 12 caratteri' });
    }
    
    // Get the partner request
    const { data: requestData, error: fetchErr } = await supabase
      .from('partner_requests')
      .select('*')
      .eq('id', req.params.id)
      .single();
    
    if (fetchErr || !requestData) return res.status(404).json({ error: 'Richiesta non trovata' });
    
    const { data: existingUser } = await supabase.from('users').select('id').eq('email', requestData.contact_email).maybeSingle();
    if (existingUser) return res.status(409).json({ error: 'Esiste già un account con questa email' });

    // Collega ad azienda esistente (company_id) oppure creane una nuova
    let companyData;
    const { company_id: existingCompanyId } = req.body;
    if (existingCompanyId) {
      const { data, error: companyErr } = await supabase
        .from('companies')
        .update({ is_partner: true, contact_email: requestData.contact_email, contact_name: requestData.contact_name })
        .eq('id', existingCompanyId)
        .select();
      if (companyErr) throw companyErr;
      if (!data?.length) return res.status(404).json({ error: 'Azienda selezionata non trovata' });
      companyData = data;
    } else {
      const { data, error: companyErr } = await supabase
        .from('companies')
        .insert([{
          name: requestData.company_name,
          contact_email: requestData.contact_email,
          contact_name: requestData.contact_name,
          is_partner: true,
        }])
        .select();
      if (companyErr) throw companyErr;
      companyData = data;
    }

    const companyId = companyData[0].id;
    
    // Hash password
    const hashedPassword = await bcryptjs.hash(password, 10);
    
    // Create user account
    const { data: userData, error: userErr } = await supabase
      .from('users')
      .insert([{
        email: requestData.contact_email,
        password_hash: hashedPassword,
        nome: requestData.contact_name,
        role: 'partner',
        company_id: companyId,
        is_active: true,
      }])
      .select();
    
    if (userErr) throw userErr;
    
    // Update request status
    const { error: updateErr } = await supabase
      .from('partner_requests')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', req.params.id);
    
    if (updateErr) throw updateErr;
    
    res.json({ 
      success: true, 
      message: 'Partner account creato con successo',
      company: companyData[0],
      user: { email: userData[0].email, nome: userData[0].nome },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /admin/partner-requests/:id/reject — Reject request
app.post('/admin/partner-requests/:id/reject', requireAdmin, async (req, res) => {
  try {
    const { notes } = req.body;
    
    const { data, error } = await supabase
      .from('partner_requests')
      .update({ 
        status: 'rejected', 
        notes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select();
    
    if (error) throw error;
    if (!data?.length) return res.status(404).json({ error: 'Richiesta non trovata' });
    res.json({ success: true, message: 'Richiesta rifiutata' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== PORTALE PARTNER (area riservata dell'azienda) ==========
// Ogni account partner è collegato a UNA azienda (users.company_id): tutto ciò che segue lavora solo su quella.
const partnerCompanyId = async (req) => {
  const { data, error } = await supabase.from('users').select('company_id').eq('id', req.user.id).maybeSingle();
  if (error) throw error;
  if (!data?.company_id) { const e = new Error('Nessuna azienda collegata a questo account'); e.status = 404; throw e; }
  return data.company_id;
};
const partnerFail = (res, err) => res.status(err.status || 500).json({ error: err.message });

// Campi del profilo che l'azienda può modificare da sola: [colonna, lunghezza massima, tipo]
const PARTNER_PROFILE_FIELDS = {
  name: [120, 'text'], legal_name: [160, 'text'], vat_number: [32, 'text'],
  description: [600, 'text'], partner_tagline: [140, 'text'], partner_story: [3000, 'text'],
  address: [200, 'text'], postal_code: [12, 'text'], city: [80, 'text'], province: [40, 'text'],
  phone: [40, 'text'], whatsapp: [40, 'text'], public_email: [160, 'email'], opening_hours: [400, 'text'],
  contact_name: [120, 'text'], contact_email: [160, 'email'], contact_phone: [40, 'text'],
  website: [300, 'url'], instagram: [200, 'handle'], facebook: [300, 'url'], tiktok: [300, 'handle'],
  logo_url: [600, 'media'], cover_url: [600, 'media'], color: [9, 'color'],
};
const cleanProfileValue = (kind, raw, max) => {
  if (raw === null || raw === undefined) return null;
  const v = String(raw).trim().slice(0, max);
  if (!v) return null;
  if (kind === 'email') { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error('Email non valida'); return v; }
  if (kind === 'color') { if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error('Colore non valido (esempio: #fb621f)'); return v; }
  if (kind === 'url') return /^https?:\/\//i.test(v) ? v : /^[a-z][a-z0-9+.-]*:/i.test(v) ? (() => { throw new Error('Link non valido'); })() : `https://${v}`;
  if (kind === 'media') { if (!/^https?:\/\//i.test(v) && !v.startsWith('/')) throw new Error('Immagine non valida'); return v; }
  if (kind === 'handle') { if (/^(javascript|data|vbscript):/i.test(v)) throw new Error('Link non valido'); return v; }
  return v;
};
const PARTNER_PRIVATE = new Set(['sponsor_fee', 'sponsor_package', 'sponsor_status', 'sponsor_start', 'sponsor_end', 'internal_notes', 'next_followup', 'is_platform']);
const partnerSafeCompany = (c) => Object.fromEntries(Object.entries(c).filter(([k]) => !PARTNER_PRIVATE.has(k)));
const profileCompleteness = (c) => {
  const keys = ['name', 'description', 'logo_url', 'cover_url', 'address', 'city', 'phone', 'website', 'instagram', 'opening_hours', 'partner_tagline', 'partner_story'];
  const done = keys.filter((k) => c[k] && String(c[k]).trim()).length;
  return { percent: Math.round((done / keys.length) * 100), missing: keys.filter((k) => !(c[k] && String(c[k]).trim())) };
};

// GET /partner/me — scheda completa della propria azienda
app.get('/partner/me', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const [{ data: company, error }, { data: user }] = await Promise.all([
      supabase.from('companies').select('*').eq('id', companyId).single(),
      supabase.from('users').select('nome, cognome, email').eq('id', req.user.id).maybeSingle(),
    ]);
    if (error) throw error;
    let category = null;
    const ids = [company.category_id, company.subcategory_id].filter(Boolean);
    if (ids.length) {
      const { data: cats } = await supabase.from('categories').select('id, name').in('id', ids);
      category = { category: cats?.find((c) => c.id === company.category_id)?.name ?? null, subcategory: cats?.find((c) => c.id === company.subcategory_id)?.name ?? null };
    }
    const safe = partnerSafeCompany(company);
    res.json({ company: safe, user, category, completeness: profileCompleteness(safe) });
  } catch (err) { partnerFail(res, err); }
});

// PATCH /partner/me — l'azienda aggiorna il proprio profilo (è lo stesso che vedono gli utenti sul sito)
app.patch('/partner/me', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const body = req.body || {};
    const fields = {};
    for (const [key, [max, kind]] of Object.entries(PARTNER_PROFILE_FIELDS)) {
      if (body[key] === undefined) continue;
      fields[key] = cleanProfileValue(kind, body[key], max);
    }
    if ('name' in fields && !fields.name) return res.status(400).json({ error: 'Il nome dell’azienda è obbligatorio' });
    if (!Object.keys(fields).length) return res.status(400).json({ error: 'Nessuna modifica da salvare' });

    // se la migrazione 013 non è stata eseguita, salva almeno i campi che esistono già
    let skipped = [];
    let attempt = { ...fields };
    let result;
    for (let i = 0; i < 20; i++) {
      result = await supabase.from('companies').update(attempt).eq('id', companyId).select('*').single();
      if (!result.error) break;
      const m = /'([a-z_]+)' column|column "?([a-z_]+)"?/i.exec(result.error.message || '');
      const col = m && (m[1] || m[2]);
      if (isMissingColumn(result.error) && col && col in attempt) { skipped.push(col); delete attempt[col]; if (!Object.keys(attempt).length) break; continue; }
      break;
    }
    if (result?.error) throw result.error;
    const safe = partnerSafeCompany(result.data);
    res.json({ company: safe, completeness: profileCompleteness(safe), skipped });
  } catch (err) {
    if (/non valid|obbligatori/i.test(err.message || '')) return res.status(400).json({ error: err.message });
    partnerFail(res, err);
  }
});

// POST /partner/upload — logo o copertina (immagine in base64, max 5 MB) su Supabase Storage
let mediaBucketReady = false;
app.post('/partner/upload', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const { kind, data } = req.body || {};
    if (!['logo', 'cover'].includes(kind)) return res.status(400).json({ error: 'Tipo di immagine non valido' });
    const m = /^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(data || ''));
    if (!m) return res.status(400).json({ error: 'Carica un’immagine PNG, JPG o WebP' });
    const buf = Buffer.from(m[3], 'base64');
    if (buf.length > 5 * 1024 * 1024) return res.status(400).json({ error: 'Immagine troppo pesante (massimo 5 MB)' });
    if (!mediaBucketReady) {
      const { error: bErr } = await supabase.storage.createBucket('company-media', { public: true });
      if (bErr && !/already exists|duplicate/i.test(bErr.message || '')) throw bErr;
      mediaBucketReady = true;
    }
    const ext = m[2] === 'jpeg' ? 'jpg' : m[2];
    const path = `${companyId}/${kind}-${Date.now()}.${ext}`;
    const up = await supabase.storage.from('company-media').upload(path, buf, { contentType: m[1], upsert: true });
    if (up.error) throw up.error;
    const url = supabase.storage.from('company-media').getPublicUrl(path).data.publicUrl;
    const column = kind === 'logo' ? 'logo_url' : 'cover_url';
    const { error } = await supabase.from('companies').update({ [column]: url }).eq('id', companyId);
    if (error) throw error;
    res.json({ url, kind });
  } catch (err) { partnerFail(res, err); }
});

// GET /partner/codes — codici sconto dell'azienda con l'utilizzo
app.get('/partner/codes', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const { data, error } = await supabase.from('discount_codes').select('*').eq('company_id', companyId).order('created_at', { ascending: false });
    if (error) throw error;
    const now = Date.now();
    const codes = (data || []).map((c) => {
      const max = Number(c.max_uses) || 0;
      const used = Number(c.used_count) || 0;
      const expired = !!c.valid_until && new Date(c.valid_until).getTime() < now;
      return {
        ...c,
        redemption_count: used,
        remaining: max ? Math.max(max - used, 0) : null,
        usage_percentage: max ? ((used / max) * 100).toFixed(1) : '0',
        status: !c.is_active ? 'disattivo' : expired ? 'scaduto' : max && used >= max ? 'esaurito' : 'attivo',
      };
    });
    res.json({
      codes,
      totals: { active: codes.filter((c) => c.status === 'attivo').length, uses: codes.reduce((a, c) => a + (Number(c.used_count) || 0), 0) },
    });
  } catch (err) { partnerFail(res, err); }
});

// GET /partner/collaboration — il proprio accordo, SOLO in lettura (le regole le decide l'admin)
app.get('/partner/collaboration', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const rule = await loadCollab(companyId);
    const { data: co } = await supabase.from('companies').select('sponsor_start, sponsor_end').eq('id', companyId).maybeSingle();
    const counts = rule.coupon_mode === 'list' ? await couponCounts(companyId) : null;
    const { data: pend } = await supabase.from('wheel_unlock_requests').select('created_at').eq('company_id', companyId).eq('status', 'pending').order('created_at', { ascending: false }).limit(1);
    const pending = pend?.[0]?.created_at ?? null;
    res.json({
      configured: rule.exists,
      custom_wheel: !!rule.custom_wheel,
      unlock_pending: pending,
      company_id: companyId,
      contract_type: rule.contract_type,
      example: buildCode(rule, rule.serial_next),
      ttl_days: rule.ttl_days,
      coupon_mode: rule.coupon_mode,
      fixed_coupon: rule.coupon_mode === 'fixed' ? rule.fixed_coupon : null,
      coupons_free: counts?.free ?? null,
      start: co?.sponsor_start ?? null,
      end: co?.sponsor_end ?? null,
    });
  } catch (err) { partnerFail(res, err); }
});

// POST /partner/wheel-unlock — il partner chiede di sbloccare la Ruota Personalizzata (la gestisce l'admin)
app.post('/partner/wheel-unlock', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    if ((await loadCollab(companyId)).custom_wheel) return res.status(409).json({ error: 'La tua ruota personalizzata è già attiva' });
    const { data: open } = await supabase.from('wheel_unlock_requests').select('id').eq('company_id', companyId).eq('status', 'pending').limit(1);
    if (open?.length) return res.json({ ok: true, already: true });
    const contact = String(req.body?.contact || '').trim().slice(0, 120) || null;
    const message = String(req.body?.message || '').trim().slice(0, 1000) || null;
    const { error } = await supabase.from('wheel_unlock_requests').insert([{ company_id: companyId, requested_by: req.user.id, contact, message }]);
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') return res.status(409).json({ error: 'Serve la migrazione 016 (supabase/migrations/016_custom_wheel.sql).' });
      throw error;
    }
    logEvent({ type: 'wheel_unlock_request', user_id: req.user.id, company_id: companyId });
    res.json({ ok: true });
  } catch (err) { partnerFail(res, err); }
});

// GET /partner/overview — numeri della propria azienda: visite, giocate, premi vinti e riscattati
app.get('/partner/overview', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const since30 = new Date(Date.now() - 30 * 86400000).toISOString();
    const since14 = new Date(Date.now() - 14 * 86400000);
    since14.setUTCHours(0, 0, 0, 0);

    const [evs, wins, prizes] = await Promise.all([
      supabase.from('events').select('type, created_at').eq('company_id', companyId).in('type', ['company_view', 'play_click']).gte('created_at', since30).limit(50000),
      supabase.from('user_premi').select('id, user_id, prize_id, won_at, expires_at, used').eq('company_id', companyId).limit(50000),
      supabase.from('prizes').select('id, name, tier, quantity, won_count, is_active').eq('company_id', companyId),
    ]);
    if (evs.error) throw evs.error;
    if (wins.error) throw wins.error;
    if (prizes.error) throw prizes.error;

    const now = Date.now();
    const w = wins.data || [];
    const views = (evs.data || []).filter((e) => e.type === 'company_view');
    const plays = (evs.data || []).filter((e) => e.type === 'play_click');
    const w30 = w.filter((x) => x.won_at >= since30);
    const redeemed = w.filter((x) => x.used).length;
    const expired = w.filter((x) => !x.used && new Date(x.expires_at).getTime() < now).length;

    const days = Array.from({ length: 14 }, (_, i) => new Date(since14.getTime() + i * 86400000).toISOString().slice(0, 10));
    const bucket = (rows, key) => { const m = Object.fromEntries(days.map((d) => [d, 0])); for (const r of rows) { const d = String(r[key]).slice(0, 10); if (d in m) m[d] += 1; } return m; };
    const vs = bucket(views, 'created_at'); const ws = bucket(w, 'won_at');

    const perPrize = new Map();
    for (const x of w) perPrize.set(x.prize_id, (perPrize.get(x.prize_id) || 0) + 1);
    const top = (prizes.data || [])
      .map((p) => ({ id: p.id, name: p.name, tier: p.tier, won: perPrize.get(p.id) || 0, quantity: p.quantity, left: p.quantity == null ? null : Math.max(p.quantity - (p.won_count || 0), 0), active: p.is_active }))
      .sort((a, b) => b.won - a.won);

    res.json({
      kpi: {
        views_30d: views.length,
        plays_30d: plays.length,
        wins_30d: w30.length,
        wins_total: w.length,
        unique_winners: new Set(w.map((x) => x.user_id)).size,
        redeemed,
        pending: w.length - redeemed - expired,
        expired,
        redemption_rate: w.length ? Math.round((redeemed / w.length) * 100) : 0,
        play_rate: views.length ? Math.round((plays.length / views.length) * 100) : 0,
      },
      series: days.map((d) => ({ date: d, views: vs[d], wins: ws[d] })),
      top_prizes: top,
    });
  } catch (err) { partnerFail(res, err); }
});

// GET /partner/winners — chi ha giocato e vinto un premio di questa azienda.
// I contatti (email e telefono) escono solo per chi ha accettato di essere ricontattato dalle aziende.
const ageFrom = (iso) => {
  if (!iso) return null;
  const b = new Date(iso);
  if (Number.isNaN(b.getTime())) return null;
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a -= 1;
  return a >= 0 && a < 120 ? a : null;
};
app.get('/partner/winners', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const sel = (cols) => supabase.from('user_premi').select(cols).eq('company_id', companyId).order('won_at', { ascending: false }).limit(1000);
    const U = 'users(nome, cognome, email, phone, city, birth_date, partner_contact_consent, marketing_consent)';
    let r = await sel(`id, code, won_at, expires_at, used, redeemed_at, prizes(name, tier), ${U}`);
    if (r.error && isMissingColumn(r.error)) r = await sel('id, code, won_at, expires_at, used, prizes(name, tier), users(nome, cognome, email, phone, marketing_consent)');
    if (r.error) throw r.error;
    const now = Date.now();
    const winners = (r.data || []).map((x) => {
      const u = x.users || {};
      const consent = u.partner_contact_consent === true || u.marketing_consent === true;
      return {
        id: x.id,
        code: x.code,
        won_at: x.won_at,
        expires_at: x.expires_at,
        redeemed_at: x.redeemed_at ?? null,
        status: x.used ? 'riscattato' : new Date(x.expires_at).getTime() < now ? 'scaduto' : 'da riscattare',
        prize: x.prizes?.name ?? '—',
        tier: x.prizes?.tier ?? null,
        nome: u.nome ?? null,
        cognome: consent ? u.cognome ?? null : (u.cognome ? `${String(u.cognome).charAt(0)}.` : null),
        age: ageFrom(u.birth_date),
        city: u.city ?? null,
        contactable: consent,
        email: consent ? u.email ?? null : null,
        phone: consent ? u.phone ?? null : null,
      };
    });
    res.json({
      winners,
      totals: { all: winners.length, contactable: winners.filter((x) => x.contactable).length, to_redeem: winners.filter((x) => x.status === 'da riscattare').length, redeemed: winners.filter((x) => x.status === 'riscattato').length },
    });
  } catch (err) { partnerFail(res, err); }
});

// POST /partner/redeem — il partner convalida il codice mostrato dal cliente (in negozio o online)
app.post('/partner/redeem', requirePartner, async (req, res) => {
  try {
    const companyId = await partnerCompanyId(req);
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Inserisci il codice del premio' });
    const { data: win, error } = await supabase.from('user_premi').select('id, used, expires_at, prizes(name), users(nome, cognome)').eq('company_id', companyId).eq('code', code).maybeSingle();
    if (error) throw error;
    if (!win) return res.status(404).json({ error: 'Codice non trovato per la tua azienda' });
    if (win.used) return res.status(409).json({ error: 'Questo premio è già stato riscattato' });
    if (new Date(win.expires_at).getTime() < Date.now()) return res.status(400).json({ error: 'Questo premio è scaduto' });
    let up = await supabase.from('user_premi').update({ used: true, redeemed_at: new Date().toISOString() }).eq('id', win.id);
    if (up.error && isMissingColumn(up.error)) up = await supabase.from('user_premi').update({ used: true }).eq('id', win.id);
    if (up.error) throw up.error;
    res.json({ ok: true, prize: win.prizes?.name ?? null, player: [win.users?.nome, win.users?.cognome].filter(Boolean).join(' ') || null });
  } catch (err) { partnerFail(res, err); }
});

// ========== DISCOUNT CODE VALIDATION (PUBLIC/ECOMMERCE) ==========
// POST /validate-discount — Validate discount code for ecommerce integration
app.post('/validate-discount', async (req, res) => {
  try {
    const { code, user_id } = req.body;
    
    if (!code) return res.status(400).json({ error: 'Codice sconto obbligatorio' });
    
    const { data: codeData, error: codeErr } = await supabase
      .from('discount_codes')
      .select('*, companies(id, name)')
      .eq('code', code)
      .single();
    
    if (codeErr || !codeData) return res.status(404).json({ error: 'Codice non valido' });
    
    // Check if code is active and within validity period
    const now = new Date().toISOString();
    if (!codeData.is_active || 
        new Date(codeData.valid_from) > new Date(now) ||
        (codeData.valid_until && new Date(codeData.valid_until) < new Date(now))) {
      return res.status(400).json({ error: 'Codice scaduto o non valido' });
    }
    
    // Check usage limit
    if (codeData.used_count >= codeData.max_uses) {
      return res.status(400).json({ error: 'Codice esaurito' });
    }
    
    res.json({
      valid: true,
      code: codeData.code,
      company: codeData.companies,
      discount_type: codeData.discount_type,
      discount_value: codeData.discount_value,
      remaining_uses: codeData.max_uses - codeData.used_count,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /redeem-discount — Mark code as used and record redemption
app.post('/redeem-discount', async (req, res) => {
  try {
    const { code, user_id, prize_id, redemption_method } = req.body;
    
    if (!code || !user_id) return res.status(400).json({ error: 'Codice e utente obbligatori' });
    
    // Get code info
    const { data: codeData, error: codeErr } = await supabase
      .from('discount_codes')
      .select('id, used_count, max_uses')
      .eq('code', code)
      .single();
    
    if (codeErr || !codeData) return res.status(404).json({ error: 'Codice non trovato' });
    
    // Check if we can use it
    if (codeData.used_count >= codeData.max_uses) {
      return res.status(400).json({ error: 'Codice esaurito' });
    }
    
    // Increment used_count
    const { error: updateErr } = await supabase
      .from('discount_codes')
      .update({ used_count: codeData.used_count + 1 })
      .eq('id', codeData.id);
    
    if (updateErr) throw updateErr;
    
    // Record redemption
    const { data: redemption, error: redemptionErr } = await supabase
      .from('redeemed_codes')
      .insert([{
        user_id,
        code_id: codeData.id,
        prize_id,
        redemption_method: redemption_method || 'online',
        validation_status: 'validated',
      }])
      .select();
    
    if (redemptionErr) throw redemptionErr;
    
    res.json({ 
      success: true, 
      message: 'Codice riscattato con successo',
      redemption: redemption[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== PUBLIC ENDPOINTS ==========
// POST /partner-request — Public endpoint for companies to request partner status
const partnerRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 ora
  max: 20,
  message: { error: 'Troppe richieste inviate, riprova più tardi' },
});

app.post('/partner-request', partnerRequestLimiter, async (req, res) => {
  try {
    const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const company_name = clean(req.body.company_name, 120);
    const contact_name = clean(req.body.contact_name, 120);
    const contact_email = clean(req.body.contact_email, 200).toLowerCase();
    const phone = clean(req.body.phone, 40);
    const website = clean(req.body.website, 200);
    const message = clean(req.body.message, 1000);

    // Honeypot anti-bot: un campo invisibile che una persona non compila
    if (clean(req.body.hp, 50)) return res.status(201).json({ success: true, message: 'Richiesta inviata con successo. Ti contatteremo presto!' });

    if (!company_name || !contact_email || !contact_name) {
      return res.status(400).json({ error: 'Nome azienda, email e nome contatto obbligatori' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact_email)) {
      return res.status(400).json({ error: 'Inserisci un indirizzo email valido' });
    }

    const { data: dup } = await supabase
      .from('partner_requests')
      .select('id')
      .eq('contact_email', contact_email)
      .in('status', ['pending', 'approved'])
      .limit(1);
    if (dup?.length) {
      return res.status(409).json({ error: 'Abbiamo già una richiesta con questa email. Ti ricontatteremo presto!' });
    }

    const notes = [phone && `Telefono: ${phone}`, website && `Sito: ${website}`, message && `Messaggio: ${message}`]
      .filter(Boolean)
      .join('\n') || null;

    const { data, error } = await supabase
      .from('partner_requests')
      .insert([{ company_name, contact_email, contact_name, status: 'pending', notes }])
      .select();

    if (error) throw error;
    res.status(201).json({ success: true, message: 'Richiesta inviata con successo. Ti contatteremo presto!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.listen(PORT, () => {
  console.log(`\n🎡 La Lotteria API\n🚀 http://localhost:${PORT}\n`);
});