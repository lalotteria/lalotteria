'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';

interface Prize {
  id: string;
  name: string;
}

export default function SortablePrizeChip({ prize, onRemove }: { prize: Prize; onRemove: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: prize.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full pl-1 pr-2 py-1 text-sm">
      <button type="button" {...attributes} {...listeners} className="p-1 text-muted hover:text-white cursor-grab active:cursor-grabbing touch-none" aria-label="Trascina per riordinare">
        <GripVertical size={14} />
      </button>
      <span className="font-medium">{prize.name}</span>
      <button type="button" onClick={() => onRemove(prize.id)} className="p-1 text-muted hover:text-red-400 transition" aria-label={`Rimuovi ${prize.name}`}>
        <X size={14} />
      </button>
    </div>
  );
}
