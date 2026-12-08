import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { DEFAULT_SETTINGS, type Settings } from '@/lib/types';

/** Deep-merge saved settings over defaults so new settings keys always exist */
function withDefaults(s?: Partial<Settings>): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    notifications: { ...DEFAULT_SETTINGS.notifications, ...s?.notifications },
    google: { ...DEFAULT_SETTINGS.google, ...s?.google },
    cycle: { ...DEFAULT_SETTINGS.cycle, ...s?.cycle },
    id: 'app',
  };
}

export async function getSettings(): Promise<Settings> {
  return withDefaults(await db.settings.get('app'));
}

/** Update settings with a partial patch (nested groups are merged one level deep) */
export async function updateSettings(patch: {
  animations?: boolean;
  notifications?: Partial<Settings['notifications']>;
  google?: Partial<Settings['google']>;
  cycle?: Partial<Settings['cycle']>;
}) {
  const cur = await getSettings();
  await db.settings.put({
    ...cur,
    ...(patch.animations !== undefined && { animations: patch.animations }),
    notifications: { ...cur.notifications, ...patch.notifications },
    google: { ...cur.google, ...patch.google },
    cycle: { ...cur.cycle, ...patch.cycle },
  });
}

/** Live settings (re-renders when they change). Defaults while loading. */
export function useSettings(): Settings {
  const s = useLiveQuery(() => db.settings.get('app'), []);
  return withDefaults(s);
}
