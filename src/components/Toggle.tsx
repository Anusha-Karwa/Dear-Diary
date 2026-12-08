import { motion } from 'framer-motion';

/** A squishy pill switch */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-14 shrink-0 rounded-full border-2 border-ink/60 transition-colors disabled:opacity-40 ${checked ? 'bg-mint-deep' : 'bg-paper-shade'}`}
    >
      <motion.span
        layout transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className="absolute top-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-ink/60 bg-white text-xs"
        style={{ left: checked ? 'calc(100% - 1.6rem)' : '0.15rem' }}
      >
        {checked ? '✿' : ''}
      </motion.span>
    </button>
  );
}
