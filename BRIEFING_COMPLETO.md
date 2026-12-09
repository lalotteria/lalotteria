# 🎯 LA LOTTERIA — LANDING OPTIMIZATION + BUG FIX

## 📌 CONTESTO
Landing page "La Lotteria" — ruota della fortuna con premi da partner locali.
Fase 1: Landing ottimizzata. Fase 2 (prossima): App post-login con Crazy Time.

## 🔴 BUG URGENTI

### 1. Titoli Sezioni Scompaiono
Dopo il fade-in, i titoli delle sezioni (`<h2>`) spariscono improvvisamente mentre scrolli.
**Causa:** Animazioni CSS `fadeInUp` con delay fissi + opacity non resettata + manca `exit` in Framer.
**Fix:** Wrappare sezioni con `<motion.section whileInView={{ opacity: 1 }} exit={{ opacity: 1 }} />` e rimuovere i delay CSS.

### 2. Card Premi Brutte
Layout rotto: emoji + testo non allineati. Hover niente. Text color gold ma poco leggibile.
**Fix:** Redesign card con emoji grande, testo centrato, hover 3D + glow, spacing migliorato.

## ✅ 3 STEP OTTIMIZZAZIONE

### STEP 1: Scroll-Reveal con Framer Motion
- Rimuovere delay CSS statici (`section:nth-of-type(n)`)
- Wrappare tutte le sezioni con `<motion.section whileInView={{ opacity: 1, y: 0 }} initial={{ opacity: 0, y: 20 }} exit={{ opacity: 1 }} />`
- Counter: usare `useInView` per partire solo quando visibile
- Parallax leggero sulla ruota hero (`useScroll` + `useTransform`)

### STEP 2: Ruota Hero Interattiva + Prize Card Redesign
- Ruota: rotazione infinita idle (8s) + spin veloce al click "Gira"
- Prize card redesign: emoji grande (8xl), text oro centrato, hover 3D con `whileHover={{ scale: 1.08, rotateY: 10 }}`
- Confetti al click "Gira" (canvas-confetti, preview)
- Prepara UX per Crazy Time dell'app post-login

### STEP 3: Modal Signup UX Upgrade
- `AnimatePresence` per ingresso/uscita smooth
- Errori inline sotto input (validation state)
- Toggle password + loading state button
- Chiusura: Esc + click fuori modal
- Reset authMode al close
- Passo OTP predisposto

## 🎨 DESIGN TARGETS

**Colori:** navy (#0a1540), orange (#FB621F), gold (#FFC01C)
**Font:** Baloo (heading), default (body)
**Motion:** Smooth, no jank, rispetta prefers-reduced-motion

## 📂 FILE DA MODIFICARE

`apps/web/app/page.tsx` — unico file landing (Home component)

## ⚠️ VINCOLI

- Non rompere auth flow
- Mantenere layout responsive (mobile-first)
- No memory leaks (cleanup useEffect)
- Performance: lazy animations, no over-rendering

## 🚀 COSA VIENE DOPO

Una volta ottimizzata landing → creare `/app` page con Crazy Time ruota gigante, leaderboard, daily limits, recap premi.

---

**PRIORITÀ:** BUG FIX (titoli + card) + STEP 1 (scroll-reveal). STEP 2 e 3 sono "nice to have" ma consigliati.
