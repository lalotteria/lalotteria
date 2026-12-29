import type { Metadata } from 'next';
import LegalPage from '../_legal/LegalPage';

export const metadata: Metadata = { title: 'Cookie · La Lotteria' };

export default function CookiePage() {
  return (
    <LegalPage
      title="Cookie e archiviazione locale"
      updated="dicembre 2026"
      intro="Qui trovi che cosa salva La Lotteria sul tuo dispositivo e perché."
      sections={[
        { title: 'Che cosa usiamo oggi', body: ['Al momento il sito usa solo strumenti tecnici, necessari al funzionamento, per i quali non serve il consenso:', ['la sessione di accesso (token) e i dati essenziali dell\u2019utente, salvati nell\u2019archiviazione locale del browser, per tenerti collegato;', 'il codice di invito, se arrivi da un link di un amico, per assegnare il giro in più;', 'la preferenza sui suoni della ruota.']] },
        { title: 'Che cosa non usiamo', body: ['Non usiamo cookie di profilazione né strumenti di pubblicità. Le statistiche sulle visite alle schede delle aziende sono raccolte dal nostro sistema in forma aggregata, senza servizi di terzi.'] },
        { title: 'Se aggiungeremo altri strumenti', body: ['Se in futuro useremo analisi o pubblicità di terze parti, mostreremo un banner per chiederti il consenso prima di attivarli e aggiorneremo questa pagina.'] },
        { title: 'Come cancellare i dati salvati', body: ['Puoi eliminarli dalle impostazioni del browser (cancella dati di navigazione) oppure uscendo dall\u2019account con il pulsante "Esci".'] },
      ]}
    />
  );
}
