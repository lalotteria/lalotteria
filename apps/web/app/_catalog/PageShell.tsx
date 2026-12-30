import Link from 'next/link';
import PublicHeader from './PublicHeader';
import Wordmark from './Wordmark';

// Contenitore delle pagine pubbliche interne (sfondo, bagliori, header, footer)
export default function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-screen bg-royal-deep overflow-hidden flex flex-col">
      <div className="absolute inset-0 -z-10 pointer-events-none bg-brand-page" />
      <div aria-hidden className="pointer-events-none absolute -z-10 -top-20 -right-40 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(255,192,28,0.14), transparent 70%)' }} />
      <div aria-hidden className="pointer-events-none absolute -z-10 top-1/3 -left-48 rounded-full blur-3xl" style={{ width: 520, height: 520, background: 'radial-gradient(circle, rgba(251,98,31,0.12), transparent 70%)' }} />
      <PublicHeader />
      <div className="h-[76px]" aria-hidden />
      <main className="flex-1">{children}</main>
      <footer className="bg-brand-footer border-t border-white/10 mt-16">
        <div className="max-w-7xl mx-auto px-7 py-8 flex flex-col md:flex-row gap-4 items-center justify-between text-sm text-muted">
          <Wordmark size="sm" />
          <nav className="flex flex-wrap gap-6 justify-center" aria-label="Footer">
            <Link href="/aziende" className="hover:text-gold transition">Tutte le aziende</Link>
            <Link href="/#come-funziona" className="hover:text-gold transition">Come funziona</Link>
            <Link href="/#diventa-partner" className="hover:text-gold transition">Diventa partner</Link>
            <a href="mailto:info@lalotteria.it" className="hover:text-gold transition">info@lalotteria.it</a>
          </nav>
          <span>&copy; 2026 La Lotteria</span>
        </div>
      </footer>
    </div>
  );
}
