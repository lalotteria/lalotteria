'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search } from 'lucide-react';

// Header pubblico: trasparente in cima, pillola staccata dai bordi quando si scorre
export default function PublicHeader({ onLogin, onRegister }: { onLogin?: () => void; onRegister?: () => void }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<{ nome: string } | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem('token')) setUser(JSON.parse(localStorage.getItem('user') || 'null'));
    } catch {
      setUser(null);
    }
  }, []);

  const home = user ? '/app' : '/';
  const next = encodeURIComponent(pathname || '/');
  const link = 'text-muted text-sm font-semibold hover:text-gold transition';

  return (
    <header className="fixed top-0 inset-x-0 z-30 px-3 md:px-6 pt-3">
      <div className={`mx-auto flex items-center justify-between gap-4 transition-all duration-300 ease-out ${scrolled ? 'max-w-5xl rounded-full px-4 md:px-6 py-2.5 bg-navy-dark/70 backdrop-blur-xl border border-white/10 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)]' : 'max-w-7xl px-2 md:px-4 py-4 border border-transparent'}`}>
        <Link href={home} className="font-baloo font-bold text-2xl tracking-tight"><span className="text-orange text-glow">La</span>Lotteria</Link>
        <nav className="hidden md:flex gap-8" aria-label="Principale">
          <Link href="/aziende" className={`${link} inline-flex items-center gap-1.5`}><Search size={15} aria-hidden /> Cerca</Link>
          <a href="/#categorie" className={link}>Categorie</a>
          <a href="/#vetrina" className={link}>In evidenza</a>
          <a href="/#come-funziona" className={link}>Come funziona</a>
        </nav>
        <div className="flex items-center gap-2 md:gap-3">
          <Link href="/aziende" aria-label="Cerca un'azienda" className="md:hidden p-2.5 rounded-full text-muted hover:text-gold hover:bg-white/5 transition"><Search size={20} /></Link>
          {user ? (
            <Link href="/app" className="flex items-center gap-2 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition px-3 py-1.5">
              <span className="w-7 h-7 rounded-full bg-gold text-navy-dark flex items-center justify-center text-xs font-bold">{user.nome.charAt(0).toUpperCase()}</span>
              <span className="hidden sm:inline font-bold text-sm">Ciao, {user.nome}</span>
            </Link>
          ) : (
            <>
              {onLogin ? (
                <button onClick={onLogin} className="px-5 md:px-6 py-2.5 rounded-full text-white font-bold text-sm border border-white/20 hover:border-gold/50 transition">Accedi</button>
              ) : (
                <Link href={`/?auth=login&next=${next}`} className="px-5 md:px-6 py-2.5 rounded-full text-white font-bold text-sm border border-white/20 hover:border-gold/50 transition">Accedi</Link>
              )}
              {onRegister ? (
                <button onClick={onRegister} className="px-5 md:px-6 py-2.5 rounded-full bg-orange text-white font-bold text-sm btn-glow transition">Iscriviti</button>
              ) : (
                <Link href={`/?auth=register&next=${next}`} className="px-5 md:px-6 py-2.5 rounded-full bg-orange text-white font-bold text-sm btn-glow transition">Iscriviti</Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
