/**
 * Browser notifications. Reminders are checked every 30s while the app is open
 * (and whenever it comes back into view). Birthdays & cycle nudges hook in at stages 5–6.
 * Note: without a push server, notifications only fire while the planner is open in a tab.
 */
import { db } from './db';
import { todayKey } from './dates';
import { getSettings } from '@/hooks/useSettings';
import { milestone, OCCASION, upcoming } from './people';
import { computeStats } from './cycle';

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

/** Fire a notification at most once per key (remembered in the db) */
async function once(key: string, title: string, body: string) {
  if (await db.meta.get(key)) return;
  await db.meta.put({ key, value: Date.now() });
  notify(title, body);
}

/** Birthdays & anniversaries: on the day, and the chosen heads-up 1 or 7 days before (from 9:00) */
export async function checkPeople() {
  const s = await getSettings();
  if (!s.notifications.enabled || !s.notifications.birthdays) return;
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const now = new Date();
  if (now.getHours() < 9) return;
  for (const u of upcoming(await db.people.toArray(), now)) {
    const { person: p, daysAway } = u;
    const y = u.date.getFullYear();
    const what = `${OCCASION[p.type].emoji} ${p.name}${p.type === 'birthday' ? '’s birthday' : p.type === 'anniversary' ? '’s anniversary' : ''}`;
    const extra = milestone(u) ? ` (${milestone(u)})` : '';
    if (daysAway === 0) await once(`notified:person:${p.id}:${y}:day`, `${what} is today! 🎉`, `Send some love${extra} 💌`);
    else if (p.headsUpDays && daysAway === p.headsUpDays) {
      await once(`notified:person:${p.id}:${y}:ahead`, `${what} is ${daysAway === 1 ? 'tomorrow' : `in ${daysAway} days`}`,
        p.giftIdeas.length ? `Gift ideas: ${p.giftIdeas.slice(0, 3).join(', ')}` : `Time to plan something${extra} 🎁`);
    }
  }
}

/** "Period may start in 2 days 🌸" (opt-in, once per predicted cycle) */
export async function checkCycle() {
  const s = await getSettings();
  if (!s.notifications.enabled || !s.notifications.cycle) return;
  if (!notificationsSupported() || Notification.permission !== 'granted' || new Date().getHours() < 9) return;
  const st = computeStats(await db.periods.toArray());
  if (st.hasData && st.daysUntilNext === 2 && st.nextStart) {
    await once(`notified:cycle:${st.nextStart.toDateString()}`, 'Period may start in 2 days 🌸', 'Pack some supplies and be gentle with yourself (estimate)');
  }
}

const checkAll = () => { checkReminders(); checkPeople(); checkCycle(); };

/** Start the reminder loop. Returns a stop function. */
export function startReminderLoop() {
  checkAll();
  const t = setInterval(checkAll, 30_000);
  const onVis = () => document.visibilityState === 'visible' && checkAll();
  document.addEventListener('visibilitychange', onVis);
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
}
