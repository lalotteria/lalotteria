import Link from 'next/link';
import PageShell from '../_catalog/PageShell';

export type LegalSection = { title: string; body: (string | string[])[] };

// Pagina legale: titolo, data di aggiornamento, indice e sezioni. I testi sono in bozza fino alla revisione di un legale.
export default function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  return (
    <PageShell>
      <div className="max-w-3xl mx-auto px-4 md:px-7 py-10 md:py-16">
        <h1 className="font-baloo font-bold text-4xl md:text-5xl tracking-tight mb-2">{title}</h1>
        <p className="text-sm text-muted mb-6">Ultimo aggiornamento: {updated}</p>
        <p className="rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-gold mb-8">Testo in bozza: i campi tra parentesi quadre vanno completati con i dati del titolare e il documento va fatto controllare da un consulente legale prima del lancio.</p>
        <p className="text-muted leading-relaxed mb-10">{intro}</p>

        <nav aria-label="Indice" className="glass rounded-2xl p-5 mb-10">
          <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm list-decimal list-inside text-muted">
            {sections.map((s, i) => <li key={s.title}><a href={`#s${i + 1}`} className="hover:text-gold transition">{s.title}</a></li>)}
          </ol>
        </nav>

        <div className="space-y-10">
          {sections.map((s, i) => (
            <section key={s.title} id={`s${i + 1}`} className="scroll-mt-24">
              <h2 className="font-baloo font-bold text-2xl mb-3">{i + 1}. {s.title}</h2>
              <div className="space-y-3 text-muted leading-relaxed">
                {s.body.map((b, k) => Array.isArray(b)
                  ? <ul key={k} className="list-disc pl-5 space-y-1.5">{b.map((li) => <li key={li}>{li}</li>)}</ul>
                  : <p key={k}>{b}</p>)}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-14 text-sm text-muted">
          Altri documenti: <Link href="/privacy" className="text-gold hover:underline">Informativa privacy</Link> · <Link href="/termini" className="text-gold hover:underline">Termini e condizioni</Link> · <Link href="/cookie" className="text-gold hover:underline">Cookie</Link>
        </p>
      </div>
    </PageShell>
  );
}
