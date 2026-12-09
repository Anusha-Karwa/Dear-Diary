import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../BottomSheet';
import { useToast } from '../Toast';
import { updateSettings, useSettings } from '@/hooks/useSettings';
import { burst } from '@/lib/confetti';
import { fromKey } from '@/lib/dates';
import { VOICE_TYPES, type VoiceCommand, type VoiceType } from '@/lib/intent';
import { requestPermission } from '@/lib/notify';
import { saveCommand } from '@/lib/voiceActions';

const time12 = (t: string) => format(new Date(`2000-01-01T${t}:00`), 'h:mm a');

/** "📌 Reminder · Tue, 7 Dec 2027 · 5:00 PM · Call mom — Save?" with everything editable */
export function VoiceConfirm({ command, onClose }: { command: VoiceCommand | null; onClose: () => void }) {
  const [cmd, setCmd] = useState<VoiceCommand | null>(command);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const settings = useSettings();
  useEffect(() => { setCmd(command); setError(null); }, [command]);

  if (!cmd) return <BottomSheet open={false} onClose={onClose}>{null}</BottomSheet>;
  const t = VOICE_TYPES[cmd.type];
  const set = (p: Partial<VoiceCommand>) => setCmd({ ...cmd, ...p });
  const needsDate = cmd.type === 'person' || cmd.type === 'countdown';
  const summary = [
    `${t.emoji} ${cmd.type === 'person' ? (cmd.personType === 'anniversary' ? 'Anniversary' : 'Birthday') : t.label}`,
    t.usesDate && cmd.date ? format(fromKey(cmd.date), cmd.type === 'person' ? 'd MMMM' : 'EEE, d MMM yyyy') : null,
    t.usesTime && cmd.time ? time12(cmd.time) : null,
    cmd.text,
  ].filter(Boolean).join(' · ');

  const save = async (e: React.MouseEvent) => {
    if (!cmd.text.trim()) { setError('Add a few words first'); return; }
    if (needsDate && !cmd.date) { setError('Pick a date for this one'); return; }
    setSaving(true);
    try {
      const r = await saveCommand(cmd);
      burst(e.currentTarget as HTMLElement);
      toast(r.message);
      if (cmd.type === 'reminder' && !settings.notifications.enabled) {
        toast('Want a ping when it’s time?', {
          label: 'Turn on 🔔',
          onClick: async () => {
            const p = await requestPermission();
            await updateSettings({ notifications: { enabled: p === 'granted' } });
            toast(p === 'granted' ? 'Notifications on 🔔' : 'Notifications are blocked in your browser settings');
          },
        });
      }
      onClose();
      if (r.navigateTo) navigate(r.navigateTo);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open onClose={onClose} title="Did I get that right?">
      <p className="mb-1 font-gaegu text-ink-soft">you said: “{cmd.transcript}”</p>
      <motion.p initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="mb-4 rounded-[4px_14px_6px_12px] bg-butter px-4 py-3 font-sticky text-xl shadow-note" aria-live="polite">
        {summary} <span className="text-ink-soft">— Save?</span>
      </motion.p>
      <div className="space-y-3">
        <select className="input" value={cmd.type} onChange={(e) => set({ type: e.target.value as VoiceType })} aria-label="Type">
          {(Object.keys(VOICE_TYPES) as VoiceType[]).map((k) => <option key={k} value={k}>{VOICE_TYPES[k].emoji} {VOICE_TYPES[k].label}</option>)}
        </select>
        {cmd.type === 'person' && (
          <div className="flex gap-2">
            {(['birthday', 'anniversary'] as const).map((pt) => (
              <button key={pt} type="button" onClick={() => set({ personType: pt })} aria-pressed={cmd.personType === pt}
                className={`chip ${cmd.personType === pt ? 'bg-butter ring-2 ring-ink/40' : 'bg-paper-shade'}`}>{pt === 'birthday' ? '🎂 birthday' : '💞 anniversary'}</button>
            ))}
          </div>
        )}
        {cmd.type === 'cycle' && (
          <div className="flex gap-2">
            {(['start', 'end'] as const).map((a) => (
              <button key={a} type="button" onClick={() => set({ cycleAction: a, text: a === 'start' ? 'Period started' : 'Period ended' })} aria-pressed={cmd.cycleAction === a}
                className={`chip ${cmd.cycleAction === a ? 'bg-blush ring-2 ring-ink/40' : 'bg-paper-shade'}`}>{a === 'start' ? '🌸 started' : '✓ ended'}</button>
            ))}
          </div>
        )}
        <input className="input font-sticky text-lg" value={cmd.text} onChange={(e) => set({ text: e.target.value })}
          aria-label={cmd.type === 'person' ? 'Name' : 'Text'} disabled={cmd.type === 'cycle'} />
        {(t.usesDate || t.usesTime) && (
          <div className="flex flex-wrap gap-2">
            {t.usesDate && <input type="date" className="input !w-auto" value={cmd.date ?? ''} onChange={(e) => set({ date: e.target.value || undefined })} aria-label="Date" />}
            {t.usesTime && <input type="time" className="input !w-auto" value={cmd.time ?? ''} onChange={(e) => set({ time: e.target.value || undefined })} aria-label="Time" />}
          </div>
        )}
        {cmd.type === 'moodboard' && <p className="text-sm text-ink-soft">I’ll open the moodboard and dream it up from what you said ✨</p>}
        {error && <p className="rounded-xl bg-blush/70 px-3 py-2 text-sm" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <motion.button whileTap={{ scale: 0.94 }} className="btn-primary" disabled={saving} onClick={save}>Save ✿</motion.button>
        </div>
      </div>
    </BottomSheet>
  );
}
