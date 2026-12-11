import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../BottomSheet';
import { WashiTape } from '../WashiTape';
import { useToast } from '../Toast';
import { updateSettings, useSettings } from '@/hooks/useSettings';
import type { Understood } from '@/lib/assistant';
import { burst } from '@/lib/confetti';
import { fromKey } from '@/lib/dates';
import { VOICE_TYPES, type VoiceCommand, type VoiceType } from '@/lib/intent';
import { requestPermission } from '@/lib/notify';
import { saveCommand } from '@/lib/voiceActions';

const time12 = (t: string) => format(new Date(`2000-01-01T${t}:00`), 'h:mm a');

/** "📌 Reminder · Tue, 7 Dec 2027 · 5:00 PM · Call mom" */
export function summarise(cmd: VoiceCommand) {
  const t = VOICE_TYPES[cmd.type];
  return [
    `${cmd.type === 'person' ? (cmd.personType === 'anniversary' ? '💞' : '🎂') : t.emoji} ${cmd.type === 'person' ? (cmd.personType === 'anniversary' ? 'Anniversary' : 'Birthday') : t.label}`,
    t.usesDate && cmd.date ? format(fromKey(cmd.date), cmd.type === 'person' ? 'd MMMM' : 'EEE, d MMM yyyy') : null,
    t.usesTime && cmd.time ? time12(cmd.time) : null,
    cmd.type === 'moodboard' ? cmd.dreamTitle ?? cmd.text : cmd.text,
  ].filter(Boolean).join(' · ');
}

/** Check (and edit) what the mic understood before anything is saved. Handles several actions at once. */
export function VoiceConfirm({ result, onClose }: { result: Understood | null; onClose: () => void }) {
  const [cmds, setCmds] = useState<VoiceCommand[]>([]);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const settings = useSettings();
  useEffect(() => { setCmds(result?.commands ?? []); setErrors({}); }, [result]);

  const update = (i: number, p: Partial<VoiceCommand>) => setCmds((cs) => cs.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const remove = (i: number) => setCmds((cs) => cs.filter((_, j) => j !== i));

  const saveAll = async (e: React.MouseEvent) => {
    const errs: Record<number, string> = {};
    cmds.forEach((c, i) => {
      if (!c.text.trim()) errs[i] = 'Add a few words first';
      else if ((c.type === 'person' || c.type === 'countdown') && !c.date) errs[i] = 'Pick a date for this one';
    });
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSaving(true);
    const failed: VoiceCommand[] = [];
    const failMsgs: Record<number, string> = {};
    let goTo: string | undefined;
    let view: string | undefined;
    const messages: string[] = [];
    for (const c of cmds) {
      try {
        const r = await saveCommand(c);
        messages.push(r.message);
        goTo = r.navigateTo ?? goTo;
        view = r.view ?? view;
      } catch (err) {
        failMsgs[failed.length] = (err as Error).message;
        failed.push(c);
      }
    }
    setSaving(false);
    if (messages.length) {
      burst(e.currentTarget as HTMLElement);
      const where = view;
      toast(messages.length === 1 ? messages[0] : `${messages.length} things saved ✿`, where && !goTo ? { label: 'View ›', onClick: () => navigate(where) } : undefined);
    }
    if (cmds.some((c) => c.type === 'reminder') && !settings.notifications.enabled && messages.length) {
      toast('Want a ping when it’s time?', {
        label: 'Turn on 🔔',
        onClick: async () => {
          const p = await requestPermission();
          await updateSettings({ notifications: { enabled: p === 'granted' } });
          toast(p === 'granted' ? 'Notifications on 🔔' : 'Notifications are blocked in your browser settings');
        },
      });
    }
    if (failed.length) { setCmds(failed); setErrors(failMsgs); return; } // keep only what still needs fixing
    onClose();
    if (goTo) navigate(goTo);
  };

  const open = !!result;
  const nothing = open && cmds.length === 0;
  return (
    <BottomSheet open={open} onClose={onClose} title={nothing ? 'Hmm ✿' : cmds.length > 1 ? `I got ${cmds.length} things` : 'Did I get that right?'}>
      {result && (
        <>
          <p className="mb-1 font-gaegu text-ink-soft">you said: “{result.commands[0]?.transcript ?? ''}”</p>
          {result.reply && <p className="mb-3 font-round text-sm">✨ {result.reply}</p>}
          {result.note && <p className="mb-3 rounded-xl bg-paper-shade px-3 py-1.5 text-xs text-ink-soft">{result.note}</p>}
          {nothing ? (
            <div className="text-right"><button className="btn-primary" onClick={onClose}>OK ✿</button></div>
          ) : (
            <>
              <div className="space-y-5">
                <AnimatePresence initial={false}>
                  {cmds.map((c, i) => (
                    <ActionCard key={i} cmd={c} error={errors[i]} onChange={(p) => update(i, p)} onRemove={cmds.length > 1 ? () => remove(i) : undefined} />
                  ))}
                </AnimatePresence>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button className="btn-ghost" onClick={onClose}>Cancel</button>
                <motion.button whileTap={{ scale: 0.94 }} className="btn-primary" disabled={saving} onClick={saveAll}>
                  {cmds.length > 1 ? `Save all ${cmds.length} ✿` : 'Save ✿'}
                </motion.button>
              </div>
            </>
          )}
        </>
      )}
    </BottomSheet>
  );
}

function ActionCard({ cmd, error, onChange, onRemove }: { cmd: VoiceCommand; error?: string; onChange: (p: Partial<VoiceCommand>) => void; onRemove?: () => void }) {
  const t = VOICE_TYPES[cmd.type];
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}
      className="relative space-y-2 rounded-2xl border-2 border-dashed border-paper-line p-3 pt-4">
      <WashiTape seed={cmd.type + cmd.text} width={44} height={13} className="-top-2 left-6" />
      {onRemove && <button onClick={onRemove} aria-label="Don’t save this one" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-ink-soft hover:bg-ink/5">×</button>}
      <p className="rounded-[4px_14px_6px_12px] bg-butter px-3 py-2 font-sticky text-xl shadow-note" aria-live="polite">
        {summarise(cmd)}
      </p>
      <select className="input" value={cmd.type} onChange={(e) => onChange({ type: e.target.value as VoiceType })} aria-label="Type">
        {(Object.keys(VOICE_TYPES) as VoiceType[]).map((k) => <option key={k} value={k}>{VOICE_TYPES[k].emoji} {VOICE_TYPES[k].label}</option>)}
      </select>
      {cmd.type === 'person' && (
        <div className="flex gap-2">
          {(['birthday', 'anniversary'] as const).map((pt) => (
            <button key={pt} type="button" onClick={() => onChange({ personType: pt })} aria-pressed={cmd.personType === pt}
              className={`chip ${cmd.personType === pt ? 'bg-butter ring-2 ring-ink/40' : 'bg-paper-shade'}`}>{pt === 'birthday' ? '🎂 birthday' : '💞 anniversary'}</button>
          ))}
        </div>
      )}
      {cmd.type === 'cycle' && (
        <div className="flex gap-2">
          {(['start', 'end'] as const).map((a) => (
            <button key={a} type="button" onClick={() => onChange({ cycleAction: a, text: a === 'start' ? 'Period started' : 'Period ended' })} aria-pressed={cmd.cycleAction === a}
              className={`chip ${cmd.cycleAction === a ? 'bg-blush ring-2 ring-ink/40' : 'bg-paper-shade'}`}>{a === 'start' ? '🌸 started' : '✓ ended'}</button>
          ))}
        </div>
      )}
      <input className="input font-sticky text-lg" value={cmd.type === 'moodboard' ? cmd.dreamTitle ?? cmd.text : cmd.text}
        onChange={(e) => onChange(cmd.type === 'moodboard' ? { dreamTitle: e.target.value } : { text: e.target.value })}
        aria-label={cmd.type === 'person' ? 'Name' : cmd.type === 'moodboard' ? 'Dream' : 'Text'} disabled={cmd.type === 'cycle'} />
      {(t.usesDate || t.usesTime) && (
        <div className="flex flex-wrap gap-2">
          {t.usesDate && <input type="date" className="input !w-auto" value={cmd.date ?? ''} onChange={(e) => onChange({ date: e.target.value || undefined })} aria-label="Date" />}
          {t.usesTime && <input type="time" className="input !w-auto" value={cmd.time ?? ''} onChange={(e) => onChange({ time: e.target.value || undefined })} aria-label="Time" />}
        </div>
      )}
      {cmd.notes && cmd.type !== 'moodboard' && <p className="text-sm text-ink-soft">📎 {cmd.notes}</p>}
      {cmd.type === 'moodboard' && <p className="text-sm text-ink-soft">I’ll open the moodboard and dream it up from what you described ✨</p>}
      {error && <p className="rounded-xl bg-blush/70 px-3 py-2 text-sm" role="alert">{error}</p>}
    </motion.div>
  );
}
