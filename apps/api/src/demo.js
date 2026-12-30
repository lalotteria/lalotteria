// Modalità demo: profili di accesso in un click + dati finti coerenti, azzerabili.
// Tutto ciò che crea è marcato is_demo (migrazione 012), quindi il reset non tocca mai i dati veri.
import crypto from 'node:crypto';
import bcryptjs from 'bcryptjs';

export const DEMO_DOMAIN = 'demo.lalotteria.test';
export const DEMO_PROFILES = {
  // solo due profili a un clic. L'amministratore entra con le sue credenziali (non esiste un admin demo).
  partner: { email: `demo.partner@${DEMO_DOMAIN}`, nome: 'Cinquantasei', cognome: '56', role: 'partner' },
  // azienda già presente nel catalogo ma NON partner: nessun pacchetto, non è in vetrina, ruota generica (serve a confrontare le due viste)
  base: { email: `demo.base@${DEMO_DOMAIN}`, nome: 'Moda', cognome: 'Urbana', role: 'partner' },
  utente: { email: `demo.utente@${DEMO_DOMAIN}`, nome: 'Alessandro', cognome: 'Cairo', role: 'user' },
};

// ---------- DATI DI ESEMPIO ----------
// categoria -> sottocategorie
const TREE = [
  { slug: 'sport', name: 'Sport', icon: 'dumbbell', subs: [['palestre', 'Palestre'], ['calcio', 'Calcio'], ['basket', 'Basket'], ['tennis', 'Tennis e padel'], ['nuoto', 'Nuoto']] },
  { slug: 'ristorazione', name: 'Ristorazione', icon: 'utensils', subs: [['pizzerie', 'Pizzerie'], ['bar-e-caffe', 'Bar e caffè'], ['ristoranti', 'Ristoranti'], ['gelaterie', 'Gelaterie'], ['pasticcerie', 'Pasticcerie']] },
  { slug: 'benessere', name: 'Benessere', icon: 'sparkles', subs: [['parrucchieri', 'Parrucchieri'], ['centri-estetici', 'Centri estetici'], ['spa', 'Spa e massaggi']] },
  { slug: 'shopping', name: 'Shopping', icon: 'shopping-bag', subs: [['abbigliamento', 'Abbigliamento'], ['calzature', 'Calzature'], ['elettronica', 'Elettronica']] },
  { slug: 'auto', name: 'Auto e moto', icon: 'car', subs: [['autolavaggi', 'Autolavaggi'], ['officine', 'Officine']] },
];

// premi tipo per sottocategoria: [nome, fascia, quantità (null = illimitata)]
const PRIZES = {
  palestre: [['Ingresso di prova gratuito', 1, null], ['Borraccia in omaggio', 1, 40], ['10% di sconto sull\'abbonamento annuale', 2, 20], ['Lezione con personal trainer', 3, 6], ['1 mese di abbonamento gratis', 4, 8]],
  calcio: [['Una birra al post-partita', 1, null], ['10% di sconto sul campo', 2, 30], ['Campetto gratis per 1 ora', 3, 8], ['Pallone ufficiale', 3, 8], ['Torneo gratis per la squadra', 4, 6]],
  basket: [['Ingresso a una partita', 1, null], ['Maglietta della squadra', 2, 20], ['Palla da basket', 3, 8], ['Abbonamento stagionale', 4, 8], ['Allenamento di prova', 1, 50]],
  pizzerie: [['Bibita in omaggio', 1, null], ['Dolce della casa', 1, 60], ['10% di sconto sul conto', 2, 40], ['Pizza margherita gratis', 3, 15], ['Cena per due', 4, 8]],
  'bar-e-caffe': [['Caffè in omaggio', 1, null], ['Cornetto in omaggio', 1, 80], ['Aperitivo scontato del 20%', 2, 30], ['Colazione per due', 3, 10], ['Buono da 50 € da consumare', 4, 8]],
  ristoranti: [['Caffè e amaro offerti', 1, null], ['Antipasto in omaggio', 2, 30], ['10% di sconto sul menù', 2, 40], ['Dessert per due', 3, 10], ['Cena degustazione per due', 4, 8]],
  parrucchieri: [['Trattamento lucidante in omaggio', 1, 30], ['Piega scontata del 20%', 2, 25], ['Taglio gratis', 3, 6], ['Colore + piega', 4, 6]],
  'centri-estetici': [['Smalto in omaggio', 1, 30], ['Manicure scontata del 25%', 2, 20], ['Massaggio di 30 minuti', 3, 6], ['Giornata benessere per due', 4, 8]],
  abbigliamento: [['Sconto del 10% sul prossimo acquisto', 1, null], ['Sconto del 20% su un capo', 2, 25], ['Accessorio in omaggio', 3, 8], ['Buono da 100 €', 4, 6]],
  tennis: [['Un\'ora di campo gratis', 2, 30], ['Noleggio racchetta gratis', 1, null], ['Lezione con il maestro', 3, 8], ['Tessera annuale', 4, 8], ['Pallina personalizzata', 1, 60]],
  nuoto: [['Ingresso singolo in piscina', 1, null], ['Cuffia in omaggio', 1, 50], ['10% di sconto sul corso', 2, 25], ['Lezione di prova', 3, 8], ['Abbonamento mensile', 4, 8]],
  gelaterie: [['Pallina in omaggio', 1, null], ['Cono grande al prezzo del piccolo', 1, 80], ['Coppa speciale gratis', 2, 30], ['Torta gelato', 3, 6], ['Buono da 40 €', 4, 6]],
  pasticcerie: [['Biscotti in omaggio', 1, null], ['Cornetto + caffè', 1, 70], ['10% di sconto sulle torte', 2, 30], ['Vassoio di dolci', 3, 8], ['Torta personalizzata', 4, 8]],
  spa: [['Tisana in omaggio', 1, null], ['Sconto del 15% sul massaggio', 2, 30], ['Ingresso spa di 2 ore', 3, 8], ['Percorso benessere per due', 4, 8]],
  calzature: [['Sconto del 10% sul prossimo paio', 1, null], ['Calze in omaggio', 1, 50], ['Sconto del 20% sui saldi', 2, 25], ['Buono da 50 €', 3, 8], ['Sneakers in regalo', 4, 8]],
  elettronica: [['Sconto del 5% sugli accessori', 1, null], ['Cover in omaggio', 2, 30], ['Buono da 30 €', 3, 8], ['Cuffie wireless', 4, 8], ['Smartwatch', 4, 8]],
  autolavaggi: [['Lavaggio esterno gratis', 2, 30], ['Profumatore in omaggio', 1, null], ['Lavaggio completo', 3, 10], ['Pacchetto 5 lavaggi', 4, 8]],
  officine: [['Controllo gratuito dei livelli', 1, null], ['Sconto del 10% sul tagliando', 2, 30], ['Cambio gomme gratis', 3, 6], ['Tagliando completo gratis', 4, 8]],
  altro: [['Sconto del 5% sul prossimo acquisto', 1, null], ['Cover in omaggio', 2, 20], ['Buono da 30 €', 3, 6], ['Cuffie wireless', 4, 8]],
};

const SPONSOR = { start: -20, end: 40 };
// nome per ruota (3-7 aziende ciascuna); stato/pacchetto/importo si ricavano dalla posizione, salvo eccezioni
const SPEC = {
  'sport/palestre': ['Fit Club Adriatico', 'PowerHouse Palestra', 'Studio Yoga Luna', 'CrossFit Delta', 'Body Lab Pescara', 'Iron Gym', 'Pilates Corner'],
  'sport/calcio': ['Calcetto Il Campo', 'Soccer Arena', 'Scuola Calcio Azzurra', 'Campo dei Pini', 'Five Stars'],
  'sport/basket': ['Basket Arena Club', 'Playground 3x3', 'Hoops Academy', 'Canestro Club', 'Dream Team Basket', 'Slam Dunk Pescara'],
  'sport/tennis': ['Tennis Club Pineta', 'Padel Point', 'Racket Center', 'Match Point'],
  'sport/nuoto': ['Piscina Acquamarina', 'Nuoto Blu', 'Aqua Fit Center'],
  'ristorazione/pizzerie': ['Pizzeria Da Gennaro', 'Pizza & Co.', 'La Fornace', 'Napoli Verace', 'Il Tagliere', 'Margherita Reale', 'Forno e Fantasia'],
  'ristorazione/bar-e-caffe': ['Caffè del Corso', 'Bar Centrale Nord', 'Caffè Letterario', 'Aperitivo Lab', 'Il Chicco d\'Oro', 'Bar Sport Adriatico'],
  'ristorazione/ristoranti': ['Trattoria Il Ponte', 'Osteria del Borgo', 'Ristorante La Terrazza', 'Sapori d\'Abruzzo', 'Il Cortile', 'Mare Nostrum'],
  'ristorazione/gelaterie': ['Gelateria Nuvola', 'Gelato Fiordilatte', 'Cremeria Dolce Vita', 'Polo Nord'],
  'ristorazione/pasticcerie': ['Pasticceria Rossi', 'Dolce Sosta', 'Forno del Corso'],
  'benessere/parrucchieri': ['Salon Chiara', 'Hair Studio Max', 'Taglio & Stile', 'La Chioma', 'Barber Shop 1960'],
  'benessere/centri-estetici': ['Estetica Aurora', 'Beauty Lounge', 'Nail & Co.', 'Pelle Perfetta', 'Centro Armonia'],
  'benessere/spa': ['Spa Terme Adriatiche', 'Relax Hub', 'Zen Massage', 'Oasi del Benessere'],
  'shopping/abbigliamento': ['Cinquantasei 56', 'Moda Urbana', 'Boutique Elena', 'Jeans & Co.', 'Uomo Style', 'Kids Fashion', 'Vintage Corner'],
  'shopping/calzature': ['Scarpe & Passione', 'Sneakers Lab', 'Passo Elegante', 'Calzature Marino'],
  'shopping/elettronica': ['TechPoint Store', 'Smart Phone House', 'Digital Planet', 'Gaming Zone', 'PC Service'],
  'shopping/altro': ['Casa & Regali', 'Libreria Il Faro'],
  'auto/autolavaggi': ['Autolavaggio Splash', 'Wash Express', 'Clean Car Pescara'],
  'auto/officine': ['Officina Rossi', 'Auto Service Centro', 'Gomme e Motori'],
};
const OVERRIDE = {
  'Cinquantasei 56': ['attiva', 'Premium', 450, { note: 'Azienda reale (negozio di abbigliamento donna, Codogno): è l\'account partner della demo.' }],
  'Moda Urbana': ['attiva', null, null, { note: 'Profilo demo «azienda non partner»: è nel catalogo e nella ruota generica, ma senza pacchetto, vetrina né ruota personalizzata.' }],
  'Fit Club Adriatico': ['attiva', 'Premium', 450, { end: 9, note: 'Rinnovo da proporre: ha chiesto più visibilità nel weekend.' }],
  'Studio Yoga Luna': ['trattativa', null, null, { followup: -1, note: 'Preventivo inviato, aspetta risposta dalla titolare.' }],
  'Basket Arena Club': ['pausa', 'Base', 150, { note: 'In pausa fino a settembre (stagione chiusa).' }],
  'Pizzeria Da Gennaro': ['attiva', 'Top', 800, { note: 'Partner storico. Referente molto attivo.' }],
  'Caffè del Corso': ['attiva', 'Premium', 450, {}],
  'Trattoria Il Ponte': ['attiva', 'Premium', 450, {}],
  'Gelateria Nuvola': ['scaduta', 'Base', 150, { end: -12, note: 'Scaduta: richiamare per il rinnovo.' }],
  'Osteria del Borgo': ['lead', null, null, { followup: 3, note: 'Primo contatto fatto via Instagram.' }],
  'Hoops Academy': ['lead', null, null, { followup: 5, note: 'Interessati, chiedono una demo.' }],
  'Gaming Zone': ['trattativa', null, null, { followup: 2, note: 'Vogliono il pacchetto Premium, trattiamo sul prezzo.' }],
  'TechPoint Store': ['attiva', 'Base', 150, { note: 'Gioca nella ruota «Altro» di Shopping.' }],
};
const CITIES = ['Pescara', 'Pescara', 'Chieti', 'Montesilvano', 'Francavilla', 'Penne', 'Pescara', 'Spoltore'];
const COLORS = ['#fb621f', '#1771bd', '#67b369', '#ffc01c', '#022664'];
const PKGS = [['Base', 150], ['Premium', 450], ['Base', 150], ['Premium', 450], ['Top', 800]];
const COMPANIES = Object.entries(SPEC).flatMap(([path, names]) => names.map((name, i) => {
  const o = OVERRIDE[name];
  const [pkg, fee] = PKGS[(i + path.length) % PKGS.length];
  return o ? [name, path, CITIES[(i * 3 + path.length) % CITIES.length], COLORS[(i + path.length) % COLORS.length], ...o] : [name, path, CITIES[(i * 3 + path.length) % CITIES.length], COLORS[(i + path.length) % COLORS.length], 'attiva', pkg, fee, {}];
}));

// Azienda reale usata come profilo partner della demo: i campi riempiti sono quelli forniti dal titolare
const REAL = {
  'Cinquantasei 56': {
    city: 'Codogno', color: '#8f8a8d',
    description: 'Negozio di abbigliamento donna a Codogno, in Via Roma 56.',
    partner_tagline: 'Abbigliamento donna · Via Roma 56, Codogno',
    instagram: '56viaroma', address: 'Via Roma 56', postal_code: '26845', province: 'LO',
    logo_url: '/demo/56-logo.png', cover_url: '/demo/56-cover.jpg',
    featured_order: 1, // prima in tutti gli elenchi (aziende in evidenza)
  },
};
const LOMBARDIA = ['Codogno', 'Lodi', 'Casalpusterlengo', 'Piacenza', 'Milano', 'Pavia', 'Cremona', 'Sant\'Angelo Lodigiano', 'Crema', 'Fiorenzuola d\'Arda'];

const VETRINA = ['Cinquantasei 56', 'Pizzeria Da Gennaro', 'Fit Club Adriatico', 'Caffè del Corso'];
const NOMI = ['Luca', 'Sara', 'Matteo', 'Chiara', 'Andrea', 'Martina', 'Davide', 'Elisa', 'Fabio', 'Valentina', 'Simone', 'Federica', 'Alessio', 'Noemi', 'Marco', 'Giorgia', 'Stefano', 'Francesca', 'Riccardo', 'Alice'];
const COGNOMI = ['Rossi', 'Bianchi', 'Ferrari', 'Romano', 'Colombo', 'Ricci', 'Greco', 'Conti', 'De Luca', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi'];
const FILLERS = Array.from({ length: 36 }, (_, i) => [NOMI[i % NOMI.length], COGNOMI[(i * 5 + 3) % COGNOMI.length]]);
const fakePhone = () => `+39 3${rnd(20, 99)} ${rnd(1000000, 9999999)}`;
const fakeBirth = () => `${rnd(1964, 2005)}-${String(rnd(1, 12)).padStart(2, '0')}-${String(rnd(1, 28)).padStart(2, '0')}`;

// ---------- utilità ----------
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const isoDaysAgo = (d, hour = 12) => { const t = new Date(Date.now() - d * 86400000); t.setUTCHours(hour, Math.floor(Math.random() * 60), 0, 0); return t.toISOString(); };
// inserisce scartando le colonne opzionali che il database non ha ancora (migrazione 013 non eseguita)
const OPTIONAL_COLS = ['city', 'birth_date', 'partner_contact_consent', 'consent_at', 'redeemed_at', 'phone', 'coupon_code'];
const insertLoose = async (supabase, table, rows) => {
  let res = await supabase.from(table).insert(rows).select();
  if (res.error && /column|schema cache/i.test(res.error.message || '')) {
    res = await supabase.from(table).insert(rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !OPTIONAL_COLS.includes(k) || k === 'phone' && table === 'users')))).select();
  }
  return res;
};
const must = (res, label) => { if (res.error) throw new Error(`${label}: ${res.error.message}`); return res.data; };
const chunk = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
const slugify = (str) => String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const code = () => `DEMO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
const refCode = () => Array.from(crypto.randomBytes(8), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

// ---------- AZZERAMENTO ----------
export async function wipeDemo(supabase) {
  const ids = async (table) => (must(await supabase.from(table).select('id').eq('is_demo', true), `lettura ${table}`) || []).map((r) => r.id);
  const companyIds = await ids('companies');
  const userIds = await ids('users');
  for (const part of chunk(companyIds, 50)) await supabase.from('events').delete().in('company_id', part);
  for (const part of chunk(userIds, 50)) await supabase.from('events').delete().in('user_id', part);
  // storico dei giri (user_spins) senza cascata: va tolto prima di aziende e utenti
  for (const part of chunk(companyIds, 50)) await supabase.from('user_spins').delete().in('company_id', part);
  for (const part of chunk(userIds, 50)) await supabase.from('user_spins').delete().in('user_id', part);
  // gli utenti demo cancellano a cascata premi vinti, giri e codici riscattati
  for (const part of chunk(userIds, 50)) must(await supabase.from('users').delete().in('id', part), 'eliminazione utenti demo');
  must(await supabase.from('partner_requests').delete().eq('is_demo', true), 'eliminazione richieste demo');
  // aziende demo: cascata su premi, codici sconto e vetrina
  for (const part of chunk(companyIds, 50)) must(await supabase.from('companies').delete().in('id', part), 'eliminazione aziende demo');
  must(await supabase.from('draws').delete().eq('is_demo', true), 'eliminazione estrazioni demo');
  // categorie demo: prima le sottocategorie
  const cats = must(await supabase.from('categories').select('id, parent_id').eq('is_demo', true), 'lettura categorie demo') || [];
  for (const part of chunk(cats.filter((c) => c.parent_id).map((c) => c.id), 50)) await supabase.from('categories').delete().in('id', part);
  for (const part of chunk(cats.filter((c) => !c.parent_id).map((c) => c.id), 50)) await supabase.from('categories').delete().in('id', part);
  return { companies: companyIds.length, users: userIds.length };
}

// ---------- CARICAMENTO ----------
export async function seedDemo(supabase) {
  await wipeDemo(supabase);
  const hash = await bcryptjs.hash(crypto.randomBytes(24).toString('hex'), 8);

  // 1. categorie: riusa quelle che esistono già (stesso slug o stesso nome), crea solo le mancanti
  const existing = must(await supabase.from('categories').select('id, parent_id, name, slug'), 'lettura categorie') || [];
  const norm = (s) => String(s).trim().toLowerCase();
  const catId = {}; // "sport" e "sport/palestre" -> id
  // lo slug delle categorie è unico in tutta la tabella: se è già preso, ne uso uno diverso
  const usedSlugs = new Set(existing.map((c) => c.slug));
  const freeSlug = (slug) => { let s = slug; let n = 1; while (usedSlugs.has(s)) s = `${slug}-demo${n > 1 ? n : ''}`, n += 1; usedSlugs.add(s); return s; };
  for (const top of TREE) {
    let row = existing.find((c) => !c.parent_id && (c.slug === top.slug || norm(c.name) === norm(top.name)));
    if (!row) {
      row = must(await supabase.from('categories').insert({ name: top.name, slug: freeSlug(top.slug), icon: top.icon, display_order: 100 + TREE.indexOf(top), is_demo: true }).select().single(), `categoria ${top.name}`);
    }
    catId[top.slug] = row.id;
    for (const [i, [slug, name]] of top.subs.entries()) {
      let sub = existing.find((c) => c.parent_id === row.id && (c.slug === slug || norm(c.name) === norm(name)));
      if (!sub) {
        sub = must(await supabase.from('categories').insert({ parent_id: row.id, name, slug: freeSlug(slug), display_order: i + 1, is_demo: true }).select().single(), `sottocategoria ${name}`);
      }
      catId[`${top.slug}/${slug}`] = sub.id;
    }
  }

  // 2. aziende
  const rows = COMPANIES.map(([name, path, city, color, status, pkg, fee, extra], i) => {
    const [cat, sub] = path.split('/');
    return {
      name, slug: `${slugify(name)}-demo`, city, color, is_demo: true, is_partner: false, wheel_active: true,
      description: `${name}: attività di esempio per la demo de La Lotteria.`,
      category_id: catId[cat],
      subcategory_id: sub === 'altro' ? null : catId[path],
      sponsor_status: status, sponsor_package: pkg, sponsor_fee: fee,
      sponsor_start: pkg ? day(SPONSOR.start) : null,
      sponsor_end: pkg ? day(extra.end ?? SPONSOR.end) : null,
      contact_name: ['Anna Verdi', 'Paolo Neri', 'Laura Gallo', 'Giorgio Fabbri'][i % 4],
      contact_email: `contatto${i + 1}@example.com`,
      contact_phone: `+39 085 55${String(1000 + i * 37).slice(-4)}`,
      next_followup: extra.followup != null ? day(extra.followup) : null,
      internal_notes: extra.note || null,
    };
  });
  const companies = must(await supabase.from('companies').insert(rows).select(), 'aziende demo');
  const byName = Object.fromEntries(companies.map((c) => [c.name, c]));
  for (const [name, fields] of Object.entries(REAL)) {
    const c = byName[name];
    if (!c) continue;
    // contatti finti dell'esempio: l'azienda reale non li ha, li inserisce lei dal proprio profilo
    await supabase.from('companies').update({ contact_name: null, contact_email: null, contact_phone: null }).eq('id', c.id);
    let up = await supabase.from('companies').update(fields).eq('id', c.id);
    if (up.error) { const { address, postal_code, province, ...base } = fields; up = await supabase.from('companies').update(base).eq('id', c.id); }
    if (up.error) { const { featured_order, ...base } = fields; await supabase.from('companies').update(base).eq('id', c.id); }
    Object.assign(c, fields);
  }

  // 3. premi
  const prizeRows = [];
  COMPANIES.forEach(([name, path]) => {
    const sub = path.split('/')[1];
    PRIZES[sub].forEach(([pname, tier, qty]) => {
      prizeRows.push({
        company_id: byName[name].id, name: pname, label: pname, tier, quantity: qty, weight: 1, is_active: true, won_count: 0,
        available_until: tier >= 3 ? day(45) : null,
      });
    });
  });
  const prizes = [];
  for (const part of chunk(prizeRows, 100)) prizes.push(...must(await supabase.from('prizes').insert(part).select(), 'premi demo'));

  // 4. vetrina
  must(await supabase.from('vetrina_slots').insert(VETRINA.map((n, i) => ({ position: i + 1, company_id: byName[n].id, note: 'Vetrina Premium 30 giorni' }))), 'vetrina demo');

  // 5. estrazione finale con biglietti (azienda della piattaforma)
  let platform = must(await supabase.from('companies').select('id').eq('is_platform', true).limit(1), 'azienda piattaforma')?.[0];
  if (!platform) platform = must(await supabase.from('companies').insert({ name: 'La Lotteria', slug: 'la-lotteria-demo', description: 'Premi della piattaforma', is_platform: true, is_demo: true, color: '#ffc01c' }).select().single(), 'azienda La Lotteria');
  const drawRow = must(await supabase.from('draws').insert({ name: 'Estrazione di Natale', prize_name: 'Weekend per due in Costiera Amalfitana', description: 'Più biglietti hai, più possibilità hai di vincere.', draw_at: new Date(Date.now() + 14 * 86400000).toISOString(), status: 'open', is_demo: true }).select().single(), 'estrazione demo');
  const ticket = must(await supabase.from('prizes').insert({ company_id: platform.id, name: 'Biglietto: Estrazione di Natale', label: 'Biglietto: Estrazione di Natale', tier: 3, quantity: 200, weight: 1, is_active: true, won_count: 0, available_until: day(14), draw_id: drawRow.id }).select().single(), 'biglietto demo');

  // 6. codici sconto dell'azienda partner della demo (Cinquantasei 56)
  const partnerCompany = byName['Cinquantasei 56'];
  const baseCompany = byName['Moda Urbana'];
  must(await supabase.from('discount_codes').insert([
    { company_id: partnerCompany.id, code: 'CINQUANTASEI10', validation_method: 'manual', discount_type: 'percentage', discount_value: 10, max_uses: 100, used_count: 14, is_active: true, valid_until: day(60) },
    { company_id: partnerCompany.id, code: 'VIAROMA20', validation_method: 'manual', discount_type: 'percentage', discount_value: 20, max_uses: 30, used_count: 6, is_active: true, valid_until: day(30) },
    { company_id: partnerCompany.id, code: 'OMAGGIO56', validation_method: 'manual', discount_type: 'fixed_amount', discount_value: 5, max_uses: 50, used_count: 3, is_active: true, valid_until: day(90) },
    { company_id: partnerCompany.id, code: 'SALDI-IN-NEGOZIO', validation_method: 'manual', discount_type: 'percentage', discount_value: 15, max_uses: 20, used_count: 20, is_active: true, valid_until: day(-5) },
  ]), 'codici sconto demo');

  // 6b. collaborazione: regole dei codici decise dall'admin (se la migrazione 015 non c'è ancora, si salta)
  const fit = byName['Fit Club Adriatico'];
  const RULE = { code_style: 'random', code_length: 8, code_group: 4, serial_pad: 5, serial_next: 1, ttl_days: 30, coupon_mode: 'none', fixed_coupon: null, notes: null };
  // Ruota personalizzata (pacchetto a pagamento): ce l'hanno 56 e le aziende in vetrina / più visibili; le altre restano nella ruota generica
  const WITH_WHEEL = { 'Cinquantasei 56': 300, 'Pizzeria Da Gennaro': 500, 'Fit Club Adriatico': 300, 'Caffè del Corso': 300, 'Trattoria Il Ponte': 300 };
  const collabRows = [
    { ...RULE, company_id: partnerCompany.id, contract_type: 'collaborazione', code_prefix: 'C56', coupon_mode: 'fixed', fixed_coupon: 'CINQUANTASEI10', notes: 'Accordo demo firmato: codice sconto in negozio e online', custom_wheel: true, custom_wheel_fee: WITH_WHEEL['Cinquantasei 56'] },
    ...(fit ? [{ ...RULE, company_id: fit.id, contract_type: 'sponsor', code_prefix: 'FIT', code_style: 'sequential', ttl_days: 45, custom_wheel: true, custom_wheel_fee: WITH_WHEEL['Fit Club Adriatico'] }] : []),
    ...['Pizzeria Da Gennaro', 'Caffè del Corso', 'Trattoria Il Ponte'].filter((n) => byName[n]).map((n, i) => ({ ...RULE, company_id: byName[n].id, contract_type: 'sponsor', code_prefix: ['PDG', 'CDC', 'TIP'][i], code_style: 'sequential', custom_wheel: true, custom_wheel_fee: WITH_WHEEL[n] })),
  ];
  let collabRes = await supabase.from('collaborations').insert(collabRows);
  if (collabRes.error && /custom_wheel/i.test(collabRes.error.message || '')) {
    // migrazione 016 non ancora eseguita: salva le regole senza il pacchetto ruota
    collabRes = await supabase.from('collaborations').insert(collabRows.map(({ custom_wheel, custom_wheel_fee, ...r }) => r));
  }
  if (collabRes.error && !/collaborations|schema cache/i.test(collabRes.error.message || '')) throw new Error(`collaborazioni demo: ${collabRes.error.message}`);

  // 7. utenti: i 4 profili + utenti che giocano
  const profileRows = Object.entries(DEMO_PROFILES).map(([key, p]) => ({
    email: p.email, nome: p.nome, cognome: p.cognome, role: p.role, password_hash: hash, is_demo: true, is_active: true,
    referral_code: refCode(), bonus_spins: key === 'utente' ? 1 : 0, marketing_consent: key === 'utente',
    company_id: key === 'partner' ? partnerCompany.id : key === 'base' ? baseCompany.id : null,
    partner_contact_consent: key === 'utente', consent_at: key === 'utente' ? new Date().toISOString() : null,
  }));
  const fillerRows = FILLERS.map(([nome, cognome], i) => ({
    email: `demo.giocatore${i + 1}@${DEMO_DOMAIN}`, nome, cognome, role: 'user', password_hash: hash, is_demo: true, is_active: true,
    referral_code: refCode(), bonus_spins: 0, marketing_consent: i % 3 === 0,
    phone: fakePhone(), city: LOMBARDIA[(i * 7 + 2) % LOMBARDIA.length], birth_date: fakeBirth(),
    partner_contact_consent: i % 5 !== 3, consent_at: i % 5 !== 3 ? isoDaysAgo(rnd(10, 60)) : null,
  }));
  const users = must(await insertLoose(supabase, 'users', [...profileRows, ...fillerRows]), 'utenti demo');
  const utente = users.find((u) => u.email === DEMO_PROFILES.utente.email);
  const players = users.filter((u) => u.role === 'user');

  // 8. vincite (alimentano "Vincite live", classifica, statistiche) e biglietti
  const normalPrizes = prizes.filter((p) => p.tier <= 2);
  const wins = [];
  players.forEach((u, i) => {
    const n = u.id === utente.id ? 2 : rnd(2, 7);
    for (let k = 0; k < n; k++) {
      const p = normalPrizes[rnd(0, normalPrizes.length - 1)];
      wins.push({ user_id: u.id, prize_id: p.id, company_id: p.company_id, code: code(), won_at: isoDaysAgo(rnd(0, 6), rnd(8, 22)), expires_at: new Date(Date.now() + 25 * 86400000).toISOString(), used: u.id === utente.id && k === 0 });
    }
    if (i % 3 === 0 || u.id === utente.id) wins.push({ user_id: u.id, prize_id: ticket.id, company_id: platform.id, code: code(), won_at: isoDaysAgo(rnd(0, 4), rnd(9, 21)), expires_at: new Date(Date.now() + 14 * 86400000).toISOString(), used: false });
  });
  // vincite di Cinquantasei 56: la lista "chi ha vinto" del portale partner dev'essere popolata e credibile
  const ownPrizes = prizes.filter((p) => p.company_id === partnerCompany.id && p.tier <= 3);
  players.filter((u) => u.id !== utente.id).slice(0, 30).forEach((u, i) => {
    for (let k = 0; k < (i % 4 === 0 ? 2 : 1); k++) {
      const p = ownPrizes[rnd(0, ownPrizes.length - 1)];
      const used = rnd(0, 100) < 38;
      const when = isoDaysAgo(rnd(0, 13), rnd(9, 21));
      wins.push({ user_id: u.id, prize_id: p.id, company_id: partnerCompany.id, code: (() => { const c = code().slice(5); return `C56-${c.slice(0, 4)}-${c.slice(4)}`; })(), coupon_code: 'CINQUANTASEI10', won_at: when, expires_at: new Date(Date.now() + 25 * 86400000).toISOString(), used, redeemed_at: used ? new Date(Date.parse(when) + rnd(1, 5) * 86400000 > Date.now() ? Date.now() : Date.parse(when) + rnd(1, 5) * 86400000).toISOString() : null });
    }
  });
  // poche vincite anche per l'azienda non partner: il portale non deve risultare vuoto
  const basePrizes = prizes.filter((p) => p.company_id === baseCompany.id && p.tier <= 3);
  if (basePrizes.length) players.filter((u) => u.id !== utente.id).slice(30, 36).forEach((u, i) => {
    const p = basePrizes[rnd(0, basePrizes.length - 1)];
    const used = i % 3 === 0;
    wins.push({ user_id: u.id, prize_id: p.id, company_id: baseCompany.id, code: code(), won_at: isoDaysAgo(rnd(0, 9), rnd(9, 21)), expires_at: new Date(Date.now() + 25 * 86400000).toISOString(), used, redeemed_at: used ? new Date().toISOString() : null });
  });
  for (const part of chunk(wins, 100)) must(await insertLoose(supabase, 'user_premi', part), 'vincite demo');
  const perPrize = {};
  for (const w of wins) perPrize[w.prize_id] = (perPrize[w.prize_id] || 0) + 1;
  for (const [pid, n] of Object.entries(perPrize)) await supabase.from('prizes').update({ won_count: n }).eq('id', pid);

  // giri passati degli altri giocatori (classifica per giri); l'utente demo NON ha giocato oggi
  const spins = [];
  players.filter((u) => u.id !== utente.id).forEach((u) => { for (let d = 1; d <= rnd(2, 9); d++) spins.push({ user_id: u.id, spin_date: day(-d), spin_count: 1, last_spin_at: isoDaysAgo(d) }); });
  for (const part of chunk(spins, 200)) await supabase.from('user_daily_spins').insert(part);

  // 9. eventi dell'ultima settimana (visite, click, giri): statistiche e profilo del traffico
  const events = [];
  for (const c of companies) {
    for (let d = 0; d < 7; d++) {
      for (let i = 0; i < rnd(2, 7); i++) events.push({ type: 'company_view', company_id: c.id, created_at: isoDaysAgo(d, rnd(8, 22)) });
      for (let i = 0; i < rnd(1, 5); i++) events.push({ type: 'play_click', company_id: c.id, created_at: isoDaysAgo(d, rnd(8, 22)) });
      for (let i = 0; i < rnd(0, 2); i++) events.push({ type: 'spin', company_id: c.id, created_at: isoDaysAgo(d, rnd(8, 22)) });
      for (let i = 0; i < rnd(1, 3); i++) events.push({ type: 'spin_lose', company_id: c.id, created_at: isoDaysAgo(d, rnd(8, 22)) });
    }
  }
  for (let d = 0; d < 14; d++) {
    for (let i = 0; i < rnd(10, 26); i++) events.push({ type: 'company_view', company_id: partnerCompany.id, created_at: isoDaysAgo(d, rnd(8, 22)) });
    for (let i = 0; i < rnd(4, 11); i++) events.push({ type: 'play_click', company_id: partnerCompany.id, created_at: isoDaysAgo(d, rnd(8, 22)) });
  }
  for (const w of wins) events.push({ type: 'spin', user_id: w.user_id, company_id: w.company_id, created_at: w.won_at });
  for (const u of players) for (let i = 0; i < (u.id === utente.id ? 3 : rnd(1, 4)); i++) events.push({ type: 'spin_lose', user_id: u.id, company_id: companies[rnd(0, companies.length - 1)].id, created_at: isoDaysAgo(rnd(0, 6), rnd(8, 22)) });
  for (const part of chunk(events, 500)) await supabase.from('events').insert(part);

  // 10. richieste partner in arrivo
  await supabase.from('partner_requests').insert([
    { company_name: 'Panificio San Rocco', contact_name: 'Rocco Di Marco', contact_email: 'rocco@example.com', status: 'pending', notes: 'Vorrebbe offrire una colazione ai giocatori.', is_demo: true },
    { company_name: 'Autolavaggio Splash', contact_name: 'Ilaria Sante', contact_email: 'ilaria@example.com', status: 'pending', notes: 'Interessata al pacchetto Premium.', is_demo: true },
  ]);

  return { companies: companies.length, prizes: prizes.length, users: users.length, wins: wins.length };
}

// ---------- ROTTE ----------
export function registerDemo(app, { supabase, jwt }) {
  const enabled = () => process.env.DEMO_MODE === 'true' || (process.env.DEMO_MODE !== 'false' && process.env.NODE_ENV !== 'production');
  const decode = (req) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) return null;
    try { return jwt.verify(token, process.env.JWT_SECRET); } catch { return null; }
  };
  const countDemoUsers = async () => {
    const res = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('is_demo', true);
    if (res.error) throw res.error;
    return res.count || 0;
  };
  // chi può caricare/azzerare: admin, oppure chiave DEMO_KEY, oppure (solo la prima volta) chiunque se non esistono ancora dati demo
  const allowManage = async (req) => {
    const u = decode(req);
    if (u?.role === 'admin') return true;
    if (process.env.DEMO_KEY && req.headers['x-demo-key'] === process.env.DEMO_KEY) return true;
    return (await countDemoUsers()) === 0;
  };
  const migrationHint = (err) => (/is_demo|column|constraint|schema cache/i.test(err.message || '') ? 'Esegui prima le migrazioni 010, 011 e 012 su Supabase (SQL Editor)' : err.message);

  app.get('/demo/status', async (req, res) => {
    if (!enabled()) return res.json({ enabled: false, seeded: false });
    try {
      const n = await countDemoUsers();
      res.json({ enabled: true, seeded: n > 0 });
    } catch (err) {
      res.json({ enabled: true, seeded: false, error: migrationHint(err) });
    }
  });

  app.post('/demo/login', async (req, res) => {
    if (!enabled()) return res.status(404).json({ error: 'Demo non attiva' });
    const profile = DEMO_PROFILES[req.body?.profile];
    if (!profile) return res.status(400).json({ error: 'Profilo non valido' });
    try {
      const { data, error } = await supabase.from('users').select('id, email, nome, role, is_demo').eq('email', profile.email).maybeSingle();
      if (error) throw error;
      if (!data || !data.is_demo) return res.status(409).json({ error: 'Dati demo non ancora caricati' });
      const token = jwt.sign({ id: data.id, email: data.email, role: data.role, demo: true }, process.env.JWT_SECRET, { expiresIn: '12h' });
      res.json({ token, user: { id: data.id, email: data.email, nome: data.nome, role: data.role } });
    } catch (err) {
      res.status(500).json({ error: migrationHint(err) });
    }
  });

  // Azzera il giro di oggi per riprovare subito, senza aspettare la mezzanotte.
  // scope 'me': solo chi lo chiede (sessione demo o admin). scope 'demo': tutti i profili demo (solo admin).
  app.post('/demo/reset-spins', async (req, res) => {
    if (!enabled()) return res.status(404).json({ error: 'Demo non attiva' });
    const u = decode(req);
    if (!u || !(u.demo || u.role === 'admin')) return res.status(403).json({ error: 'Disponibile solo nelle sessioni demo o per gli amministratori' });
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (req.body?.scope === 'demo') {
        if (u.role !== 'admin') return res.status(403).json({ error: 'Solo un amministratore può azzerare tutti i profili demo' });
        const { data: ids, error } = await supabase.from('users').select('id').eq('is_demo', true);
        if (error) throw error;
        for (const part of chunk((ids || []).map((r) => r.id), 50)) await supabase.from('user_daily_spins').delete().eq('spin_date', today).in('user_id', part);
        return res.json({ ok: true, users: ids?.length || 0 });
      }
      const rel = await supabase.rpc('release_daily_spin', { p_user: u.id });
      if (rel.error) await supabase.from('user_daily_spins').delete().eq('spin_date', today).eq('user_id', u.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/demo/seed', async (req, res) => {
    if (!enabled()) return res.status(404).json({ error: 'Demo non attiva' });
    try {
      if (!(await allowManage(req))) return res.status(403).json({ error: 'Solo un amministratore può ricaricare la demo' });
      res.json({ ok: true, ...(await seedDemo(supabase)) });
    } catch (err) {
      res.status(500).json({ error: migrationHint(err) });
    }
  });

  app.delete('/demo', async (req, res) => {
    if (!enabled()) return res.status(404).json({ error: 'Demo non attiva' });
    try {
      if (!(await allowManage(req))) return res.status(403).json({ error: 'Solo un amministratore può eliminare i dati demo' });
      res.json({ ok: true, ...(await wipeDemo(supabase)) });
    } catch (err) {
      res.status(500).json({ error: migrationHint(err) });
    }
  });
}

// Con un database condiviso con i dati veri, le sessioni demo non possono leggere/esportare i dati personali degli utenti reali.
// Se la demo gira su un database a parte, imposta DEMO_ISOLATED=true per toglierlo.
export const demoGuard = (jwt) => (req, res, next) => {
  if (process.env.DEMO_ISOLATED === 'true') return next();
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next();
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); } catch { return next(); }
  if (!payload?.demo) return next();
  const url = req.originalUrl.split('?')[0];
  if (/^\/admin\/(users(\/|$)|export\/users)/.test(url)) return res.status(403).json({ error: 'Non disponibile nella demo (dati personali degli utenti)' });
  next();
};
