'use client';

import { useParams } from 'next/navigation';
import PlayWheel from '../../_PlayWheel';

export default function PlayByCategory() {
  const { id } = useParams<{ id: string }>();
  return <PlayWheel categoryId={id} />;
}
