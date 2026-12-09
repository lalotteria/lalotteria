'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// La demo non ha più una pagina separata: i profili si scelgono da "Accedi" nella landing.
export default function DemoRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/?auth=login'); }, [router]);
  return null;
}
