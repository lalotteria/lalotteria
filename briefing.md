🎯 SCRIPT CLAUDE CODE - LA LOTTERIA LANDING PAGE (VERSIONE COMPLETA)
📌 INTENZIONE PRINCIPALE

Creare una landing page moderna e performante per "La Lotteria" — piattaforma gamificata di una ruota della fortuna con premi da partner locali. Deve essere visivamente accattivante, performante su mobile, e preparare l'utente al flusso post-login.

🔄 FLUSSO COMPLETO

FASE 1 — Landing (quello che stiamo ottimizzando NOW)

Hero con ruota statica + CTA "Iscriviti" / "Gira"
Sezioni scroll-reveal: stats, come funziona, premi, partner, FAQ
Modal signup con email/password
Feedback animato (confetti al click, errori inline)

FASE 2 — App Post-Login (PROSSIMO SPRINT)

Pagina dedicata /app (solo authenticated users)
Ruota Crazy Time gigante al centro (stile casino)
Ruota interattiva: spin veloce al click, premi in segmenti colorati
Mini leaderboard a lato
Partner carousel (sponsor evidenziati)
Disclaimer responsabilità gioco
Daily spin limits (max 1/giorno per azienda)
Recap premio vinto (modale con confetti)

COLLEGAMENTO:

La ruota hero della landing prepara l'utente all'esperienza della ruota Crazy Time dell'app
Le animazioni scroll-reveal della landing insegnano il brand motion language
I componenti glass/card riutilizzabili sia in landing che in app
📂 STRUTTURA PROGETTO
apps/web/app/
├─ page.tsx          ← Landing (QUESTO FILE, ORA)
├─ app/
│  └─ page.tsx       ← App post-login (PROSSIMO, solo dopo auth)
├─ layout.tsx
├─ globals.css
apps/api/src/
├─ index.js          ← Auth endpoints + /spin + daily limits
🎨 REFERENCE & INSPIRAZIONE

Design Style:

Minimalista ma lussuoso (navy + orange + gold)
Glassmorphism per i componenti
Animazioni smooth ma non pesanti
Scroll-reveal con Framer Motion (non delay CSS fissi)

Siti ispiratori (nel PC):

frontend-design — layout, spacing, typography
award-winning-websites — scroll animations, parallax, GSAP/Framer Motion patterns
clean-user-facing-text — copy optimization
🔴 PROBLEMI IDENTIFICATI
Animazioni statiche: Sezioni animate con CSS animation: fadeInUp 0.8s 0.2s forwards — partono al load anche fuori schermo. Scompaiono dopo (opacity issue).
Counter inefficiente: setInterval parte al mount, anche se la sezione non è visibile.
Ruota statica: Solo gradient conic, niente interazione. Serve rotazione idle + spin al click (prepara la Crazy Time dell'app).
Modal signup fragile:
Errori con alert() invece che inline
Niente toggle password
Niente loading state
Chiusura solo via X button
authMode non si resetta
UX: Card premio non hanno hover 3D, niente feedback visivo.
✅ SOLUZIONE (3 STEP)

STEP 1 — Scroll-Reveal con Framer Motion

Rimuovere delay CSS fissi
Wrappare sezioni con <motion.div whileInView={...} initial={...}>
Counter: usare useInView per partire solo visibile
Parallax leggero sulla ruota hero

STEP 2 — Ruota Hero Interattiva (Prototipo Crazy Time)

Rotazione infinita slow in idle (8s)
Click "Gira" → spin veloce → apri signup
Hover 3D sulle prize card (prepara per segmenti ruota app)
Confetti al click (preview del momento "vinci")
Nota: Questa ruota è il prototipo UX per la Crazy Time dell'app

STEP 3 — Modal UX Upgrade (Signup/Login)

AnimatePresence per ingresso/uscita smooth
Errori inline sotto input (validation)
Toggle password + loading state button
Chiusura: Esc + click fuori
Reset state al close
Passo OTP predisposto (non ancora attivo)

Tutti gli effetti rispettano prefers-reduced-motion.

📋 CHECKLIST IMPLEMENTAZIONE
 Importare useInView, AnimatePresence da Framer
 Wrappare sezioni con scroll-reveal
 Ruota hero: rotazione idle + spin onClick
 Prize cards: hover 3D con whileHover
 Modal: AnimatePresence wrapper
 Errors: state di validation inline
 Password toggle + Loading button
 Esc close + click fuori
 Reset authMode
 Confetti demo su "Gira"
🚀 COSA VIENE DOPO (CONTEXT)

Una volta ottimizzata la landing:

Creare /app page — ruota Crazy Time piena (grande, 360px+)
Backend daily limits — logica max 1 spin/giorno/azienda
Leaderboard — top 5 utenti che han vinto più volte
Recap modale — when user wins (nome premio, azienda, codice sconto)
OTP flow — attivare il passo nel signup
Integrazione analytics — tracciare spin, premi vinti, conversion
💾 NOTA IMPORTANTE

Abbiamo già la base del progetto. Questo script migliora la landing, che è il primo step verso il flusso completo.

La ruota hero che ottimizziamo QUI diventa il prototipo motion per la Crazy Time dell'app.