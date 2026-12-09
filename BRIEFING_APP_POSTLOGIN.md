# 🎡 LA LOTTERIA — APP POST-LOGIN (FASE 2)

## 📌 OVERVIEW
Pagina `/app` — solo authenticated users. Ruota Crazy Time gigante, leaderboard, partner carousel interattivo, profilo "I miei premi" nel menu account.

## 🎯 FLOW

User clicca "Gira" → apre signup → login → redirect `/app` → vede ruota + leaderboard + partner carousel

---

## 🎡 RUOTA CRAZY TIME

**Layout:**
- Desktop: ruota 70-75% sx + leaderboard collapsible dx
- Mobile: full-width, leaderboard collapsible sotto

**Design:**
- Ruota grande (400-500px diameter)
- Spicchi con nomi aziende lunghi: "PIZZERIA DA MARIO", "BAR CENTRALE", ecc.
- Colori random per ora (sarà config dopo)
- Ogni azienda ha 4-10 premi (random nel DB)
- Quando landing su azienda → random esce UN premio

**Interazione:**
- Idle: rotazione lenta infinita (10-12s)
- Click "Gira": spin veloce (2-3s) → rallenta → landing
- Suoni: click al inizio (click.mp3 generato Web Audio), tada leggero finale (tada.mp3 generato)
- Confetti sul landing
- Modal recap: premio + codice sconto + copy-to-clipboard + data scadenza (30gg)

**UX Speciale:**
- Countdown "Prossimo giro tra X ore" (1 spin/giorno totale)
- Si vince SEMPRE (niente "riprova domani")
- Codice usabile online + in negozio

---

## 📊 LEADERBOARD (Dual Tab)

**Layout:** 
- Desktop: sidebar dx (test, possiamo spostare)
- Mobile: collapsible under ruota

**Tab 1: Premi Vinti**
- Top 5 utenti
- Mostra: nome utente + top premio vinto (es "Mario ha vinto 25% Nike")

**Tab 2: Spin Totali**
- Top 5 utenti
- Mostra: nome utente + numero spin fatti

**Update:** Real-time (WebSocket o polling)

---

## 🤝 PARTNER CAROUSEL (Interactive)

**Cards:**
- Glass style
- Logo + nome
- Click apre modale pop-up

**Modale Partner:**
- Logo + nome + descrizione breve
- Tab/toggle "Premi" → lista premi che quell'azienda offre
- Link sito + Instagram button

---

## 👤 PROFILO "I MIEI PREMI"

**Location:** Icona account header dx (dropdown/modale)

**Contenuto:**
- Lista premi vinti
- Ogni premio: 
  - Nome premio + azienda
  - Data vinto
  - Codice sconto (copy-to-clipboard button)
  - Data scadenza (30gg da data vinto)
  - Flag "usato" o "disponibile"
  - Button "Usa codice" → copy e apri sito azienda

---

## 💾 DATABASE STRUCTURE

**Tabella: user_daily_spins** (exist)

id, user_id, date, spin_count, last_spin_at


**Tabella: user_premi** (new)

id, user_id, prize_id, company_id, code, won_at, expires_at (won_at + 30 days), used (bool)


**Premi associati alle aziende:** Aggiungere `prizes` per azienda (4-10 per azienda)

---

## 🔧 BACKEND

**Endpoints:**
- `POST /spin` — (exist, fix daily check) → return { company_id, prize_id, code, expires_at }
- `GET /user/premi` — list user_premi
- `PATCH /user/premi/:id` — mark as used
- `GET /companies` — with premi list
- `GET /leaderboard?type=premi|spin` — real-time

**Daily Limit Logic:**
- Max 1 spin per day per user (UTC midnight reset)
- Check `user_daily_spins` before spin
- Return countdown se già giocato

---

## 🎨 DESIGN

**Colori:**
- Aziende: random per ora
- Text: white + gold accents
- Glass: navy rgba(2, 22, 100, 0.4)
- Confetti: colori arcobaleno (canvas-confetti default)

**Motion:**
- Ruota spin: easing ease-out (veloce→rallenta)
- Modal enter/exit: AnimatePresence
- Leaderboard toggle: smooth collapse
- Tab switch: fade

**Suoni:**
- Click: Web Audio API (sine wave 400Hz, 0.1s)
- Tada: Web Audio API (chord C-E-G, 0.5s)
- Toggle off se user preferisce

---

## 🚀 TECH STACK

- React 19 (fix Next 16 mismatch dopo)
- Framer Motion (scroll reveal, modals, animations)
- Canvas-confetti (win celebration)
- Web Audio API (sound generation)
- Tailwind (styling)
- Next.js API routes (backend)

---

## ⚠️ VINCOLI

- Responsive mobile-first
- Leaderboard update real-time (WebSocket ideal, polling fallback)
- No memory leak (cleanup useEffect)
- Accessibility: alt text, keyboard nav
- Prefers-reduced-motion rispettato

---

## 📋 PRIORITÀ

1. **MUST:** Ruota funzionante, spin endpoint, profilo premi
2. **SHOULD:** Leaderboard real-time, partner modale
3. **NICE:** Suoni Web Audio, confetti polish

---

**NOTE:** Landing è committata. Questa è fase 2 completamente nuova (`/app` page).
