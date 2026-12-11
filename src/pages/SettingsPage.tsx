import { useRef, useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { PageBody, PageTransition } from '@/components/PageTransition';
import { TapedCard } from '@/components/TapedCard';
import { Toggle } from '@/components/Toggle';
import { useToast } from '@/components/Toast';
import { updateSettings, useSettings } from '@/hooks/useSettings';
import { downloadBackup, importAll } from '@/lib/backup';
import { clearSampleData } from '@/lib/seed';
import { notificationsSupported, requestPermission } from '@/lib/notify';
import { Link } from 'react-router-dom';
import { PinSettings } from './cycle/PinSettings';
import { CloudSettings } from './CloudSettings';
import { connectGoogle, disconnectGoogle, GOOGLE_CLIENT_ID, setBirthdaySync, syncNow, useSyncStatus } from '@/lib/google';
import { SyncBadge } from '@/components/SyncBadge';
import { formatDistanceToNow } from 'date-fns';

function Row({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-dashed border-paper-line py-2 last:border-0">
      <div>
        <p className="font-round font-medium">{title}</p>
        {hint && <p className="text-xs leading-snug text-ink-soft">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const settings = useSettings();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onImport = async (f?: File) => {
    if (!f) return;
    if (!confirm('Importing replaces everything currently in your planner. Continue?')) return;
    setBusy(true);
    try {
      await importAll(f);
      toast('Backup restored ✨');
    } catch (e) {
      toast(`Couldn't import: ${(e as Error).message}`);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <PageTransition fit>
      <PageHeader title="Settings" subtitle="make it yours ⚙️" />
      <PageBody className="-mx-3 px-3 pb-4 pt-4">
      <div className="grid items-start gap-x-5 gap-y-7 lg:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-5">
          <TapedCard dense seed="set-look" title="Look & feel" index={0}>
            <Row title="Animations" hint="Bounces, wiggles, confetti and floaty stickers. Your device's “reduce motion” setting is always respected.">
              <Toggle label="Animations" checked={settings.animations} onChange={(v) => updateSettings({ animations: v })} />
            </Row>
            <Row title="Design kit" hint="Peek at all the tapes, notes and doodles.">
              <Link to="/design-kit" className="btn-soft">Open ✿</Link>
            </Row>
          </TapedCard>
          <TapedCard dense seed="set-cycle" title="Cycle tracker 🌸" index={3}>
            <Row title="4-digit PIN lock" hint={settings.cycle.pin ? 'On. The Cycle page asks for it each time you open the app.' : 'Keeps the Cycle page private if someone borrows your phone.'}>
              <PinSettings />
            </Row>
            <Row title="🌸 Period may start soon" hint="A heads-up 2 days before the predicted start (estimate).">
              <Toggle label="Cycle notifications" checked={settings.notifications.cycle} disabled={!settings.notifications.enabled}
                onChange={(v) => updateSettings({ notifications: { cycle: v } })} />
            </Row>
          </TapedCard>
        </div>
        <div className="space-y-5">
          <TapedCard dense seed="set-cloud" title="☁️ Cloud sync (Neon)" index={1}>
            <CloudSettings />
          </TapedCard>
          <TapedCard dense seed="set-google" title="Google Calendar" index={1}>
            <GoogleSettings />
          </TapedCard>
        </div>
        <div className="space-y-5">
          <TapedCard dense seed="set-notif" title="Notifications" index={2}>
            <Row
              title="Allow notifications"
              hint={notificationsSupported()
                ? 'Pings while the planner is open in a tab (or installed to your home screen).'
                : 'This browser doesn’t support notifications 😢'}
            >
              <Toggle
                label="Allow notifications"
                checked={settings.notifications.enabled}
                disabled={!notificationsSupported()}
                onChange={async (v) => {
                  if (!v) return updateSettings({ notifications: { enabled: false } });
                  const p = await requestPermission();
                  await updateSettings({ notifications: { enabled: p === 'granted' } });
                  toast(p === 'granted' ? 'Notifications on 🔔' : 'Notifications are blocked. Allow them in your browser’s site settings.');
                }}
              />
            </Row>
            <Row title="⏰ Reminders" hint="At the reminder's time (9:00 if it has none).">
              <Toggle label="Reminder notifications" checked={settings.notifications.reminders} disabled={!settings.notifications.enabled}
                onChange={(v) => updateSettings({ notifications: { reminders: v } })} />
            </Row>
            <Row title="🎂 Birthdays & anniversaries" hint="On the day at 9:00, plus the heads-up you chose for each person.">
              <Toggle label="Birthday notifications" checked={settings.notifications.birthdays} disabled={!settings.notifications.enabled}
                onChange={(v) => updateSettings({ notifications: { birthdays: v } })} />
            </Row>
          </TapedCard>
          <TapedCard dense seed="set-data" title="Your data" index={4} maxTilt={0.8}>
            <p className="mb-1 text-xs text-ink-soft">Saved on this device (and in the cloud if sync is on). Back it up now and then 💾</p>
            <Row title="Export backup" hint="One JSON file, photos included (as base64).">
              <button className="btn-primary" onClick={() => downloadBackup().then(() => toast('Backup downloaded 💾'))}>Export</button>
            </Row>
            <Row title="Import backup" hint="Replaces everything with the backup's contents.">
              <button className="btn-soft" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Importing…' : 'Import'}</button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
            </Row>
            <Row title="Clear sample data" hint="Removes the example to-dos, habits, journal entry and so on. Your own stuff stays.">
              <button
                className="btn-ghost border-2 border-dashed border-blush-deep"
                onClick={async () => {
                  if (!confirm('Remove all the sample data?')) return;
                  await clearSampleData();
                  toast('Sample data cleared 🧹');
                }}
              >
                Clear
              </button>
            </Row>
          </TapedCard>
        </div>
      </div>
      </PageBody>
    </PageTransition>
  );
}

function GoogleSettings() {
  const settings = useSettings();
  const status = useSyncStatus();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast(ok); } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };

  if (!GOOGLE_CLIENT_ID) {
    return (
      <p className="text-sm text-ink-soft">
        To connect, add your Google OAuth Client ID as <code className="rounded bg-paper-shade px-1">VITE_GOOGLE_CLIENT_ID</code> in Vercel and redeploy. SETUP.md walks you through it.
      </p>
    );
  }
  if (!settings.google.connected) {
    return (
      <>
        <Row title="Two-way sync" hint="Events, reminders and dated to-dos go to your Google Calendar; your Google events show up here. Your cycle data never syncs.">
          <button className="btn-primary" disabled={busy} onClick={() => run(() => connectGoogle(true), 'Google Calendar connected ✓')}>Connect</button>
        </Row>
      </>
    );
  }
  return (
    <>
      <Row title="Connected ✓" hint={status.lastSync ? `last synced ${formatDistanceToNow(status.lastSync)} ago` : status.message}>
        <div className="flex items-center gap-2">
          <SyncBadge />
          <button className="btn-soft" disabled={busy} onClick={() => run(syncNow)}>Sync now</button>
        </div>
      </Row>
      <Row title="🎂 Birthdays & anniversaries" hint="Adds the people you marked “sync” as yearly all-day events.">
        <Toggle label="Sync birthdays to Google" checked={settings.google.syncBirthdays} onChange={(v) => run(() => setBirthdaySync(v))} />
      </Row>
      <Row title="Disconnect" hint="Stops syncing. Events already in Google stay there.">
        <button className="btn-ghost border-2 border-dashed border-blush-deep" disabled={busy} onClick={() => run(disconnectGoogle, 'Google Calendar disconnected')}>Disconnect</button>
      </Row>
    </>
  );
}
