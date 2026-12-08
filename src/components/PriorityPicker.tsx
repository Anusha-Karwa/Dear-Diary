import type { Priority } from '@/lib/types';

export const PRIORITY_COLOR: Record<Priority, string> = { low: 'bg-mint-deep', medium: 'bg-butter-deep', high: 'bg-blush-deep' };

/** Three coloured dots: low / medium / high */
export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-white/70 px-2 py-1" role="radiogroup" aria-label="Priority">
      {(['low', 'medium', 'high'] as Priority[]).map((p) => (
        <button key={p} type="button" role="radio" aria-checked={value === p} aria-label={`${p} priority`} title={`${p} priority`}
          onClick={() => onChange(p)}
          className={`h-5 w-5 rounded-full border-2 ${PRIORITY_COLOR[p]} ${value === p ? 'scale-110 border-ink' : 'border-transparent opacity-60'}`} />
      ))}
    </div>
  );
}
