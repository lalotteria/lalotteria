import type { Metadata } from 'next';
import LegalPage from '../_legal/LegalPage';

export const metadata: Metadata = { title: 'Informativa privacy · La Lotteria' };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Informativa privacy"
      updated="dicembre 2026"
      intro="Questa informativa spiega quali dati personali raccoglie La Lotteria, perché li usa, con chi li condivide e come puoi esercitare i tuoi diritti ai sensi del Regolamento (UE) 2016/679 (GDPR)."
      sections={[
        { title: 'Titolare del trattamento', body: ['[Ragione sociale], [indirizzo della sede], [partita IVA]. Contatti per la privacy: [email privacy], per esempio privacy@lalotteria.it.'] },
        { title: 'Quali dati raccogliamo', body: [
          'Dati che ci dai tu quando ti iscrivi o giochi:',
          ['nome e cognome, email e password (conservata in forma cifrata);', 'telefono, città e data di nascita (facoltativi: servono alle aziende per contattarti e conoscere chi vince);', 'i consensi che scegli e la data in cui li hai dati;', 'i premi che vinci, i codici ricevuti e i biglietti dell\u2019estrazione finale.'],
          'Dati raccolti mentre usi il sito:',
          ['una sola giocata al giorno per utente, con data e ora;', 'visite alle schede delle aziende e clic sul pulsante "Gioca", in forma di statistica;', 'il codice di invito, se arrivi da un link di un amico, e gli inviti che fai;', 'dati tecnici necessari alla sicurezza (indirizzo IP, errori), conservati per un periodo limitato.'],
        ] },
        { title: 'Perché li usiamo e su quale base', body: [
          ['Creare il tuo account, farti giocare, assegnarti i premi e gestire l\u2019estrazione finale: esecuzione del servizio che richiedi.', 'Consegnare il premio vinto e consentire all\u2019azienda di convalidarlo: esecuzione del servizio.', 'Permettere all\u2019azienda che ti ha assegnato il premio di contattarti (email o telefono) per consegnarlo o proporti altre promozioni: solo se hai dato il consenso apposito, che puoi revocare in qualsiasi momento.', 'Inviarti novità e offerte nostre e delle aziende partner: solo se hai dato il consenso al marketing.', 'Sicurezza, prevenzione degli abusi e statistiche aggregate: legittimo interesse.', 'Obblighi di legge, per esempio la gestione di concorsi e operazioni a premio: obbligo legale.'],
        ] },
        { title: 'Con chi condividiamo i dati', body: [
          'Alle aziende partner comunichiamo nome, cognome, età, città, email e telefono solo di chi ha vinto un loro premio e ha acconsentito a essere contattato. Se non hai dato il consenso, l\u2019azienda vede soltanto il tuo nome e la prima lettera del cognome, il premio e il codice.',
          'Usiamo fornitori che trattano i dati per nostro conto: hosting e database (Supabase, Vercel, Render) ed eventuali servizi di invio email. Non vendiamo i tuoi dati.',
        ] },
        { title: 'Trasferimenti fuori dallo Spazio economico europeo', body: ['Alcuni fornitori possono trattare i dati anche fuori dallo SEE. In quel caso ci assicuriamo che esistano garanzie adeguate, per esempio le clausole contrattuali standard della Commissione europea. [Verificare le regioni dei server scelte.]'] },
        { title: 'Per quanto tempo conserviamo i dati', body: [['Account e dati di gioco: finché l\u2019account è attivo; se lo elimini, cancelliamo o rendiamo anonimi i dati entro [30] giorni, salvo obblighi di legge.', 'Consensi e prova della loro accettazione: per il tempo necessario a dimostrarli, in genere 5 anni.', 'Dati tecnici e di sicurezza: fino a [12] mesi.']] },
        { title: 'I tuoi diritti', body: ['Puoi chiedere in ogni momento accesso, rettifica, cancellazione, limitazione, portabilità e opposizione al trattamento, e revocare i consensi senza pregiudicare i trattamenti già fatti. Scrivi a [email privacy]. Hai anche il diritto di presentare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).'] },
        { title: 'Minori', body: ['La Lotteria è riservata a chi ha almeno 18 anni. Se scopriamo che un account appartiene a un minore, lo eliminiamo.'] },
        { title: 'Modifiche a questa informativa', body: ['Se cambiano i trattamenti aggiorneremo questa pagina e, quando serve, ti chiederemo di nuovo il consenso. La versione che hai accettato all\u2019iscrizione viene registrata insieme alla data.'] },
      ]}
    />
  );
}
