// Simulatore La Lotteria: ruota per categoria, estrazione fascia -> azienda -> premio.
// Confronta 3 strategie e misura quanto reggono con 1.000 / 10.000 / 100.000 giri al giorno.
//   naive  : percentuali fisse per fascia + scorta (finita la scorta, finito)
//   capped : percentuali fisse + tetto giornaliero per fascia
//   paced  : percentuale = min(target, budget dell'ora / giri attesi nell'ora)  <- proposta
// Uso: node wheel-sim.mjs [--days=30] [--seed=7]

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : d; };
const DAYS = arg('days', 30);
const SEED = arg('seed', 7);

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Traffico orario tipico (notte bassa, picco serale)
const HOUR_W_RAW = [1, 0.5, 0.3, 0.2, 0.2, 0.4, 1, 2, 3, 3.5, 3.5, 4, 5, 4, 3.5, 3.5, 4, 5, 6, 7, 8, 8, 6, 3];
const HW_SUM = HOUR_W_RAW.reduce((a, b) => a + b, 0);
const HW = HOUR_W_RAW.map((w) => w / HW_SUM);

// Percentuali target per fascia 1..4 (il resto = "Non hai vinto")
const TARGET = [0.30, 0.10, 0.04, 0.01];

// Azienda tipo: 7 premi (3 in fascia 1, 2 in fascia 2, 1 in fascia 3, 1 in fascia 4), scorta su 30 giorni
const PRIZES_PER_COMPANY = [
  { tier: 1, stock: 200 }, { tier: 1, stock: 200 }, { tier: 1, stock: 200 },
  { tier: 2, stock: 100 }, { tier: 2, stock: 100 },
  { tier: 3, stock: 30 },
  { tier: 4, stock: 3 },
];

function makeCategory(companies, stockMul = 1) {
  return Array.from({ length: companies }, (_, c) => ({
    id: c,
    prizes: PRIZES_PER_COMPANY.map((p) => ({ tier: p.tier, stock: Math.round(p.stock * stockMul), won: 0 })),
  }));
}

function simulate({ strategy, spinsPerDay, companies, stockMul = 1, seed = SEED }) {
  const rand = rng(seed);
  const cat = makeCategory(companies, stockMul);
  const tierStock = (t) => cat.reduce((s, co) => s + co.prizes.filter((p) => p.tier === t).reduce((a, p) => a + p.stock, 0), 0);
  const initial = [1, 2, 3, 4].map(tierStock);
  const stockLeft = [...initial];
  const winsByTier = [0, 0, 0, 0];
  const wins = { n: 0 }, spinsTotal = { n: 0 };
  const blocks = { night: [0, 0], morning: [0, 0], afternoon: [0, 0], evening: [0, 0] }; // [spins, wins]
  const blockOf = (h) => (h < 6 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening');
  const companyWins = new Array(companies).fill(0);
  const firstEmpty = [null, null, null, null];
  let tierToday = [0, 0, 0, 0];

  const give = (t, day, hour) => {
    // azienda con scorta in quella fascia, tutte con la stessa probabilità
    const cands = cat.filter((co) => co.prizes.some((p) => p.tier === t && p.stock > 0));
    if (!cands.length) return false;
    const co = cands[Math.floor(rand() * cands.length)];
    const ps = co.prizes.filter((p) => p.tier === t && p.stock > 0);
    const p = ps[Math.floor(rand() * ps.length)];
    p.stock -= 1; p.won += 1; stockLeft[t - 1] -= 1; winsByTier[t - 1] += 1; companyWins[co.id] += 1;
    if (stockLeft[t - 1] === 0 && firstEmpty[t - 1] === null) firstEmpty[t - 1] = day + hour / 24;
    return true;
  };

  for (let day = 0; day < DAYS; day++) {
    tierToday = [0, 0, 0, 0];
    const daysLeft = DAYS - day;
    const dayBudget = stockLeft.map((s) => s / daysLeft); // quanto si può dare oggi per fascia
    for (let h = 0; h < 24; h++) {
      const forecast = spinsPerDay * HW[h];
      const n = Math.max(0, Math.round(forecast * (0.85 + rand() * 0.3))); // traffico reale ±15%
      const wRest = HW.slice(h).reduce((a, b) => a + b, 0);
      const hourAllow = dayBudget.map((b, i) => Math.max(b - tierToday[i], 0) * (HW[h] / wRest));
      const hourSpent = [0, 0, 0, 0];
      for (let k = 0; k < n; k++) {
        // giri attesi da adesso a fine giornata (il budget residuo del giorno si spalma su di essi)
        const eRem = Math.max(spinsPerDay * (HW[h] * (1 - k / Math.max(forecast, 1)) + HW.slice(h + 1).reduce((a, b) => a + b, 0)), 1);
        let probs;
        if (strategy === 'naive') probs = TARGET;
        else if (strategy === 'capped') probs = TARGET.map((p, i) => (tierToday[i] + 1 <= Math.ceil(dayBudget[i] - 1e-9) && tierToday[i] < dayBudget[i] + 0.5 ? p : 0));
        else probs = TARGET.map((p, i) => Math.min(p, Math.max(dayBudget[i] - tierToday[i], 0) / eRem));
        const u = rand();
        let acc = 0, tier = 0;
        for (let i = 0; i < 4; i++) { acc += probs[i]; if (u < acc) { tier = i + 1; break; } }
        spinsTotal.n++; blocks[blockOf(h)][0]++;
        if (tier && give(tier, day, h)) {
          wins.n++; blocks[blockOf(h)][1]++; tierToday[tier - 1]++; hourSpent[tier - 1]++;
        }
      }
    }
  }
  const pct = (a, b) => (b ? (100 * a) / b : 0);
  const used = initial.map((s, i) => pct(winsByTier[i], s));
  const cw = companyWins.filter((x) => x > 0);
  return {
    strategy, spinsPerDay, companies,
    winRate: pct(wins.n, spinsTotal.n),
    byBlock: Object.fromEntries(Object.entries(blocks).map(([k, [s, w]]) => [k, pct(w, s)])),
    winsPerDay: winsByTier.map((w) => w / DAYS),
    stockUsed: used,
    firstEmptyDay: firstEmpty,
    companyShare: companyWins.length ? { min: Math.min(...companyWins), max: Math.max(...companyWins) } : null,
    initial,
  };
}

const f1 = (x) => x.toFixed(1);
const dayFmt = (d) => (d === null ? '—' : `g${(d + 1).toFixed(1)}`);

function table(rows, head) {
  const line = (r) => '| ' + r.join(' | ') + ' |';
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

const out = [];
out.push(`# Simulazione: ${DAYS} giorni, 1 categoria, 5 aziende x 7 premi (scorte su 30 giorni)\n`);
out.push(`Target: non vinto ${100 - TARGET.reduce((a, b) => a + b, 0) * 100}%, F1 ${TARGET[0] * 100}%, F2 ${TARGET[1] * 100}%, F3 ${TARGET[2] * 100}%, F4 ${TARGET[3] * 100}%`);
const base = [];
for (const spinsPerDay of [1000, 10000, 100000]) {
  for (const strategy of ['naive', 'capped', 'paced']) {
    const r = simulate({ strategy, spinsPerDay, companies: 5 });
    base.push([
      spinsPerDay.toLocaleString('it-IT'), strategy,
      f1(r.winRate) + '%',
      `${f1(r.byBlock.night)} / ${f1(r.byBlock.morning)} / ${f1(r.byBlock.afternoon)} / ${f1(r.byBlock.evening)}`,
      r.stockUsed.map((x) => Math.round(x) + '%').join(' / '),
      r.firstEmptyDay.map(dayFmt).join(' / '),
    ]);
  }
}
out.push('\n## 1. Stesse scorte, traffico crescente\n');
out.push(table(base, ['Giri/giorno', 'Strategia', 'Vincite', '% vincita notte/mattina/pomeriggio/sera', 'Scorta usata F1/F2/F3/F4', 'Scorta finita F1/F2/F3/F4']));

// Scorta necessaria per mantenere il target (mensile, per categoria)
const need = [1000, 10000, 100000].map((s) => [
  s.toLocaleString('it-IT'),
  ...TARGET.map((p) => Math.round(s * DAYS * p).toLocaleString('it-IT')),
  Math.round(s * DAYS * TARGET.reduce((a, b) => a + b, 0)).toLocaleString('it-IT'),
]);
out.push('\n## 2. Premi al mese che servono per mantenere i target (per categoria)\n');
out.push(table(need, ['Giri/giorno', 'F1', 'F2', 'F3', 'F4', 'Totale']));

// Poche vs molte aziende, stessa scorta per azienda
const few = [];
for (const companies of [2, 5, 10]) {
  const r = simulate({ strategy: 'paced', spinsPerDay: 1000, companies });
  few.push([String(companies), f1(r.winRate) + '%', r.companyShare ? `${r.companyShare.min}-${r.companyShare.max}` : '—']);
}
out.push('\n## 3. Numero di aziende (paced, 1.000 giri/giorno, scorte per azienda invariate)\n');
out.push(table(few, ['Aziende', 'Vincite', 'Vincite per azienda (min-max)']));

// Sensibilità: quanta scorta per dare ~il 40% di vincite a 10.000 giri/giorno?
const sens = [];
for (const mul of [1, 5, 20, 50]) {
  const r = simulate({ strategy: 'paced', spinsPerDay: 10000, companies: 5, stockMul: mul });
  sens.push([`x${mul}`, r.initial.reduce((a, b) => a + b, 0).toLocaleString('it-IT'), f1(r.winRate) + '%', f1(r.byBlock.morning) + '% / ' + f1(r.byBlock.evening) + '%']);
}
out.push('\n## 4. Quanta scorta serve a 10.000 giri/giorno (paced, 5 aziende)\n');
out.push(table(sens, ['Scorta', 'Premi totali/mese', 'Vincite', 'Mattina / sera']));

// Scorta per azienda che serve per dare un certo tasso di vincita (ripartito come i target)
const mixSum = TARGET.reduce((a, b) => a + b, 0);
const calc = [];
for (const s of [1000, 10000, 100000]) {
  for (const W of [0.1, 0.2]) {
    const perMonth = TARGET.map((p) => (s * DAYS * W * (p / mixSum)) / 5);
    calc.push([s.toLocaleString('it-IT'), `${W * 100}%`, ...perMonth.map((x) => Math.round(x).toLocaleString('it-IT'))]);
  }
}
out.push('\n## 5. Scorta mensile per OGNI azienda (5 aziende nella categoria) per ottenere un dato tasso di vincita\n');
out.push(table(calc, ['Giri/giorno', 'Tasso di vincita', 'F1', 'F2', 'F3', 'F4']));

console.log(out.join('\n'));
