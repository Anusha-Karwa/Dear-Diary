import { useEffect, useState } from 'react';
import { BottomSheet } from '@/components/BottomSheet';
import { normaliseUrl } from '@/lib/ai';
import { PASTEL_BG } from '@/lib/random';
import { bucket, BUCKET_CATEGORIES } from '@/lib/store';
import type { BucketCategory, BucketItem } from '@/lib/types';
import { useToast } from '@/components/Toast';

/** Add or edit a dream */
export function BucketForm({ open, item, onClose }: { open: boolean; item?: BucketItem; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [category, setCategory] = useState<BucketCategory>('Travel');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [links, setLinks] = useState('');
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setTitle(item?.title ?? ''); setEmoji(item?.emoji ?? '✨'); setCategory(item?.category ?? 'Travel');
    setTargetDate(item?.targetDate ?? ''); setNotes(item?.notes ?? ''); setLinks(item?.links.join('\n') ?? '');
  }, [open, item]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const parsed = links.split(/\s+/).map(normaliseUrl).filter(Boolean) as string[];
    const data = { title: title.trim(), emoji: emoji || '✨', category, targetDate: targetDate || undefined, notes: notes.trim() || undefined, links: parsed };
    if (item) await bucket.update(item.id, data);
    else { await bucket.add(data); toast('Added to your dreams 🌈'); }
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={item ? 'Edit dream' : 'A new dream ✿'}>
      <form onSubmit={save} className="space-y-3">
        <div className="flex gap-2">
          <input className="input !w-14 text-center text-xl" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} aria-label="Emoji" />
          <input autoFocus className="input font-sticky text-lg" placeholder="See the northern lights" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
        </div>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Category">
          {BUCKET_CATEGORIES.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={category === c.id} onClick={() => setCategory(c.id)}
              className={`chip ${PASTEL_BG[c.color]} ${category === c.id ? 'ring-2 ring-ink/50' : 'opacity-60'}`}>
              {c.emoji} {c.id}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">🎯 target date
          <input type="date" className="input !w-auto !py-1" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </label>
        <textarea className="input min-h-[70px]" placeholder="Notes… why this matters, who with, budget…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <textarea className="input min-h-[60px] text-sm" placeholder="Inspiration links, one per line" value={links} onChange={(e) => setLinks(e.target.value)} aria-label="Inspiration links" />
        <div className="flex justify-between gap-2">
          {item ? (
            <button type="button" className="btn-ghost text-sm text-ink-soft" onClick={async () => {
              if (!confirm(`Delete “${item.title}” with its moodboard and photos?`)) return;
              await bucket.remove(item.id); onClose(); toast('Dream removed 🍃');
            }}>🗑 delete</button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn-primary" disabled={!title.trim()}>{item ? 'Save' : 'Add dream'} ✿</button>
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}
