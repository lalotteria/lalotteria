import type { Metadata } from 'next';
import LegalPage from '../_legal/LegalPage';

export const metadata: Metadata = { title: 'Termini e condizioni · La Lotteria' };

export default function TerminiPage() {
  return (
    <LegalPage
      title="Termini e condizioni"
      updated="dicembre 2026"
      intro="Usando La Lotteria accetti queste regole. Sono scritte per essere chiare: se qualcosa non ti torna, scrivici."
      sections={[
        { title: 'Cos\u2019è La Lotteria', body: ['La Lotteria è una piattaforma in cui ogni utente gira una ruota al giorno e vince un premio offerto dalle aziende partner (sconti, omaggi, buoni). Il servizio è gratuito per gli utenti.'] },
        { title: 'Chi può partecipare', body: ['Possono iscriversi le persone con almeno 18 anni, una sola volta e con dati veri. Gli account duplicati o creati con dati falsi possono essere sospesi e i premi annullati.'] },
        { title: 'Come funziona il gioco', body: [
          ['Un giro al giorno per utente; il giro si rinnova a mezzanotte (ora UTC).', 'Puoi ottenere giri in più invitando amici, secondo le regole mostrate nella sezione inviti.', 'Ogni giro assegna un premio. La fascia e il premio sono stabiliti dalla piattaforma con percentuali uguali per tutti gli utenti, tenendo conto delle scorte disponibili.', 'Alcuni premi sono biglietti per l\u2019estrazione finale: più biglietti hai, più possibilità hai di vincere il premio dell\u2019estrazione.'],
        ] },
        { title: 'Premi e codici', body: [
          ['Ogni premio ha un codice personale e una scadenza, indicati al momento della vincita.', 'Il premio si riscatta presso l\u2019azienda che lo offre, mostrando il codice, e può essere usato una sola volta.', 'I premi non sono cedibili, non sono convertibili in denaro e non si possono cumulare con altre promozioni salvo diversa indicazione dell\u2019azienda.', 'Se un premio scade o la scorta è finita prima del riscatto, non è dovuto alcun indennizzo.'],
        ] },
        { title: 'Contatti da parte delle aziende', body: ['Se lo accetti in fase di iscrizione, l\u2019azienda da cui vinci può contattarti per consegnare il premio o proporti altre promozioni. Puoi revocare il consenso in qualsiasi momento dalle impostazioni o scrivendoci. Dettagli nell\u2019Informativa privacy.'] },
        { title: 'Comportamenti vietati', body: [['Usare bot, script o più account per ottenere più giri.', 'Cercare di aggirare le regole del gioco o manomettere il sito.', 'Cedere o vendere account e codici premio.']] },
        { title: 'Aziende partner', body: ['Le aziende partner sono responsabili dei premi che offrono e della loro consegna. La Lotteria non è parte del rapporto tra te e l\u2019azienda per ciò che riguarda l\u2019uso del premio, ma può intervenire per risolvere segnalazioni.'] },
        { title: 'Responsabilità', body: ['Facciamo il possibile perché il servizio funzioni sempre, ma può essere sospeso per manutenzione o cause fuori dal nostro controllo. Nei limiti di legge, non rispondiamo di danni indiretti legati all\u2019uso del sito.'] },
        { title: 'Modifiche, legge applicabile e contatti', body: ['Possiamo aggiornare questi termini: se le modifiche sono rilevanti te lo comunicheremo. Si applica la legge italiana; per i consumatori resta il foro del luogo di residenza. Contatti: [email], titolare [ragione sociale e sede].'] },
      ]}
    />
  );
}
