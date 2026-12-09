'use client';

import { useParams } from 'next/navigation';
import PlayWheel from '../_PlayWheel';

export default function PlayByCompany() {
  const { id } = useParams<{ id: string }>();
  return <PlayWheel companyId={id} />;
}
