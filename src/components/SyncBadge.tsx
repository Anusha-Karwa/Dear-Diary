import { formatDistanceToNow } from 'date-fns';
import { motion } from 'framer-motion';
import { connectGoogle, syncNow, useSyncStatus } from '@/lib/google';
import { useToast } from './Toast';

const LOOK = {
  synced: { icon: '✓', text: 'synced', cls: 'bg-mint' },
  syncing: { icon: '↻', text: 'syncing…', cls: 'bg-baby' },
  offline: { icon: '☁︎', text: 'offline', cls: 'bg-paper-shade' },
  'needs-auth': { icon: '🔑', text: 'reconnect', cls: 'bg-butter' },
  error: { icon: '!', text: 'sync issue', cls: 'bg-blush' },
} as const;

/** Google Calendar sync status. Tap to sync now (or reconnect). Hidden when Google isn't connected. */
export function SyncBadge() {
  const s = useSyncStatus();
  const toast = useToast();
  if (s.state === 'disconnected') return null;
  const l = LOOK[s.state];
  const title = [s.message, s.lastSync ? `last synced ${formatDistanceToNow(s.lastSync)} ago` : ''].filter(Boolean).join(' · ');
  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      onClick={async () => {
        try {
          if (s.state === 'needs-auth') await connectGoogle(false);
          else await syncNow();
        } catch (e) { toast((e as Error).message); }
      }}
      title={title || 'Google Calendar: tap to sync'}
      aria-label={`Google Calendar ${l.text}. ${title} Tap to sync.`}
      className={`chip gap-1 !px-2.5 !py-1 text-xs ${l.cls}`}
    >
      <motion.span animate={s.state === 'syncing' ? { rotate: 360 } : { rotate: 0 }} transition={s.state === 'syncing' ? { repeat: Infinity, duration: 1, ease: 'linear' } : {}} className="inline-block">{l.icon}</motion.span>
      <span>📅 {l.text}</span>
    </motion.button>
  );
}
