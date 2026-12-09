import { useState } from 'react';
import { BottomSheet } from '@/components/BottomSheet';
import { useToast } from '@/components/Toast';
import { updateSettings, useSettings } from '@/hooks/useSettings';
import { hashPin, setUnlocked } from '@/lib/pin';
import { PinPad } from './PinPad';

type Step = { kind: 'verify'; then: 'change' | 'remove' } | { kind: 'new' } | { kind: 'confirm'; first: string };

/** Set / change / remove the cycle-page PIN. Changing or removing asks for the current PIN first. */
export function PinSettings() {
  const { cycle } = useSettings();
  const [step, setStep] = useState<Step | null>(null);
  const toast = useToast();

  const done = async (pin: string): Promise<boolean> => {
    if (!step) return false;
    if (step.kind === 'verify') {
      if ((await hashPin(pin)) !== cycle.pin) return false;
      if (step.then === 'remove') {
        await updateSettings({ cycle: { pin: undefined } });
        setStep(null); toast('PIN removed');
      } else setStep({ kind: 'new' });
      return true;
    }
    if (step.kind === 'new') { setStep({ kind: 'confirm', first: pin }); return true; }
    if (pin !== step.first) { toast('Those didn’t match. Let’s start again'); setStep({ kind: 'new' }); return false; }
    await updateSettings({ cycle: { pin: await hashPin(pin) } });
    setUnlocked(false);
    setStep(null); toast('PIN set 🔒 The cycle page is locked');
    return true;
  };

  const title = !step ? '' : step.kind === 'verify' ? 'Current PIN' : step.kind === 'new' ? 'Choose 4 digits' : 'Type it again';
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {cycle.pin ? (
          <>
            <button className="btn-soft" onClick={() => setStep({ kind: 'verify', then: 'change' })}>Change PIN</button>
            <button className="btn-ghost" onClick={() => setStep({ kind: 'verify', then: 'remove' })}>Remove</button>
          </>
        ) : <button className="btn-soft" onClick={() => setStep({ kind: 'new' })}>Set PIN</button>}
      </div>
      <BottomSheet open={!!step} onClose={() => setStep(null)} title="Cycle PIN 🔒">
        {step && <PinPad key={step.kind} title={title} hint={step.kind === 'new' ? 'you’ll need it to open the Cycle page' : undefined} onComplete={done} />}
      </BottomSheet>
    </>
  );
}
