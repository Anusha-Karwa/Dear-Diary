import { motion } from 'framer-motion';

/** The big rubber stamp across a finished dream. `fresh` plays the "thunk". */
export function DoneStamp({ fresh }: { fresh?: boolean }) {
  return (
    <motion.div
      aria-hidden
      initial={fresh ? { scale: 2.6, opacity: 0, rotate: -4 } : false}
      animate={{ scale: 1, opacity: 0.88, rotate: -14 }}
      transition={{ type: 'spring', stiffness: 520, damping: 17, delay: fresh ? 0.05 : 0 }}
      className="pointer-events-none absolute left-1/2 top-[42%] z-20 -translate-x-1/2 -translate-y-1/2"
    >
      <div
        className="whitespace-nowrap rounded-xl border-[5px] border-double px-5 py-1 font-hand text-5xl font-bold tracking-wider"
        style={{
          color: '#E26D7E', borderColor: '#E26D7E',
          // ink that didn't quite take: a speckled mask
          WebkitMaskImage: 'radial-gradient(circle at 30% 40%, #000 60%, transparent 61%), radial-gradient(#000 70%, rgba(0,0,0,.65) 100%)',
          WebkitMaskSize: '7px 7px, 100% 100%',
          WebkitMaskComposite: 'source-over',
        }}
      >
        DONE ✨
      </div>
    </motion.div>
  );
}
