import { formatDistanceToNow } from 'date-fns';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/Toast';
import { cloudPassword, cloudStatus, createCloud, joinCloud, leaveCloud, syncNow, useCloudStatus } from '@/lib/cloud';

type Server = { configured: boolean; hasPassword: boolean } | 'unknown' | 'unreachable';

/** Settings → Cloud sync (Neon): connect this device to the shared database */
export function CloudSettings() {
  const st = useCloudStatus();
  const toast = useToast();
  const [server, setServer] = useState<Server>('unknown');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [connected, setConnected] = useState(!!cloudPassword());

  useEffect(() => { cloudStatus().then(setServer).catch(() => setServer('unreachable')); }, [connected]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true); setErr(null);
    try { await fn(); toast(ok); setConnected(true); setPw(''); setPw2(''); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  if (connected) {
    const label = { off: '', syncing: 'syncing…', synced: '✓ synced', offline: '☁︎ offline', error: '! sync issue', locked: '🔑 password needed' }[st.state];
    return (
      <div className="space-y-3 text-sm">
        <p className="font-round text-base">Connected ✓ <span className="ml-1 chip bg-mint text-xs">{label}</span></p>
        <p className="text-ink-soft">
          {st.lastSync ? `Last synced ${formatDistanceToNow(st.lastSync)} ago.` : 'Syncing for the first time…'}
          {st.pending ? ` ${st.pending} change${st.pending === 1 ? '' : 's'} waiting to upload.` : ''}
          {st.message ? ` ${st.message}` : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-soft" disabled={st.state === 'syncing'} onClick={() => void syncNow()}>Sync now</button>
          <button className="btn-ghost border-2 border-dashed border-blush-deep" onClick={() => {
            if (!confirm('Stop syncing this device? Your data stays here and in the cloud.')) return;
            leaveCloud(); setConnected(false);
          }}>Disconnect this device</button>
        </div>
        <p className="text-xs text-ink-soft">Your journal, photos, to-dos, habits, dreams, moodboards and people sync between your devices. The cycle tracker stays on each device only.</p>
      </div>
    );
  }

  if (server === 'unknown') return <p className="text-sm text-ink-soft">checking…</p>;
  if (server === 'unreachable') return <p className="text-sm text-ink-soft">Couldn’t reach the server. Cloud sync works on the live site (or with <code>vercel dev</code>).</p>;
  if (!server.configured) {
    return (
      <div className="space-y-2 text-sm text-ink-soft">
        <p>No database is connected yet. In Vercel: <b>Storage → Create Database → Neon</b>, name it <b>dear-diary</b>, connect it to this project, then redeploy. SETUP.md has the steps.</p>
      </div>
    );
  }

  const creating = !server.hasPassword;
  return (
    <form className="space-y-2 text-sm" onSubmit={(e) => {
      e.preventDefault();
      if (creating && pw !== pw2) { setErr('The two passwords don’t match.'); return; }
      void run(() => (creating ? createCloud(pw) : joinCloud(pw)), creating ? 'Cloud sync is on ☁️ Uploading your planner…' : 'This device is connected ☁️');
    }}>
      <p className="text-ink-soft">
        {creating
          ? 'Create a sync password. You’ll type it once on each device; it keeps your diary private.'
          : 'Enter your sync password to connect this device.'}
      </p>
      <input type="password" className="input" placeholder="sync password (8+ characters)" autoComplete={creating ? 'new-password' : 'current-password'}
        value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Sync password" />
      {creating && (
        <input type="password" className="input" placeholder="type it again" autoComplete="new-password"
          value={pw2} onChange={(e) => setPw2(e.target.value)} aria-label="Repeat sync password" />
      )}
      {err && <p className="rounded-xl bg-blush/70 px-3 py-2" role="alert">{err}</p>}
      <button className="btn-primary" disabled={busy || pw.length < 8}>{busy ? 'connecting…' : creating ? 'Turn on cloud sync' : 'Connect'}</button>
    </form>
  );
}
