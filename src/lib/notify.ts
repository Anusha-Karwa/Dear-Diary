/**
 * Browser notifications. Reminders are checked every 30s while the app is open
 * (and whenever it comes back into view). Birthdays & cycle nudges hook in at stages 5–6.
 * Note: without a push server, notifications only fire while the planner is open in a tab.
 */
import { db } from './db';
import { todayKey } from './dates';
import { getSettings } from '@/hooks/useSettings';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export async function requestPermission(): Promise<NotificationPermission> {
  if (!notificationsSupported()) return 'denied';
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}

export function notify(title: string, body?: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, icon: '/favicon.svg', tag: title + body });
  } catch {
    // some mobile browsers only allow notifications from a service worker
    navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, icon: '/favicon.svg' })).catch(() => {});
  }
}

/** Fire any reminders whose time has come. Reminders without a time fire at 9:00. */
export async function checkReminders() {
  const s = await getSettings();
  if (!s.notifications.enabled || !s.notifications.reminders) return;
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const now = new Date();
  const due = await db.calendarItems
    .where('date').belowOrEqual(todayKey())
    .filter((c) => c.kind === 'reminder' && !c.notified)
    .toArray();
  for (const r of due) {
    const [h, m] = (r.time ?? '09:00').split(':').map(Number);
    const at = new Date(`${r.date}T00:00:00`);
    at.setHours(h, m, 0, 0);
    if (at <= now) {
      // anything more than 12h overdue (e.g. the app was closed) is marked done quietly
      if (now.getTime() - at.getTime() < 12 * 3600_000) notify(`⏰ ${r.title}`, r.notes ?? 'Your planner reminder ✿');
      await db.calendarItems.update(r.id, { notified: true });
    }
  }
}

/** Start the reminder loop. Returns a stop function. */
export function startReminderLoop() {
  checkReminders();
  const t = setInterval(checkReminders, 30_000);
  const onVis = () => document.visibilityState === 'visible' && checkReminders();
  document.addEventListener('visibilitychange', onVis);
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
}
