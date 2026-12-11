import { subMonths, subYears } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { db } from '@/lib/db';
import { toKey } from '@/lib/dates';
import { moodEmoji } from '@/lib/moods';
import type { JournalEntry, Photo } from '@/lib/types';
import { EmptyState } from '../EmptyState';
import { Polaroid } from '../Polaroid';
import { StickyNote } from '../StickyNote';
import { TapedCard } from '../TapedCard';

/** Same date in earlier months (1–11 months ago) and earlier years (1–5 years ago) */
function lookbackDates(now = new Date()) {
  const out: { key: string; label: string }[] = [];
  for (let y = 1; y <= 5; y++) {
    const d = subYears(now, y);
    if (d.getDate() === now.getDate()) out.push({ key: toKey(d), label: `${y} year${y > 1 ? 's' : ''} ago` });
  }
  for (let m = 1; m <= 11; m++) {
    const d = subMonths(now, m);
    // skip months that don't have this date (e.g. 31st)
    if (d.getDate() === now.getDate()) out.push({ key: toKey(d), label: `${m} month${m > 1 ? 's' : ''} ago` });
  }
  return out;
}

const stripHtml = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';

/** Journal entries + photos from this date in the past. */
export function OnThisDay({ index = 0, className = '' }: { index?: number; className?: string }) {
  const dates = lookbackDates();
  const data = useLiveQuery(async () => {
    const entries = await db.journal.where('date').anyOf(dates.map((d) => d.key)).toArray();
    const photos = await db.photos.where('ownerId').anyOf(entries.map((e) => e.id)).toArray();
    return dates
      .map((d) => ({ ...d, entries: entries.filter((e) => e.date === d.key) }))
      .filter((d) => d.entries.length)
      .map((d) => ({ ...d, photos: photos.filter((p) => d.entries.some((e) => e.id === p.ownerId)) }));
  }, [dates.map((d) => d.key).join()]);

  return (
    <TapedCard dense seed="w-otd" index={index} className={`flex min-h-0 flex-col ${className}`} title={<>On this day <span className="text-xl">✨</span></>}>
      {!data?.length ? (
        <EmptyState emoji="🕰️" title="No memories from this date yet">
          Write in your journal and they'll pop up here in a month, and next year ✿
        </EmptyState>
      ) : (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pt-1">
          {data.map((d) => (
            <div key={d.key}>
              <p className="mb-2 font-gaegu text-ink-soft">{d.label}</p>
              <div className="grid grid-cols-2 gap-4">
                {d.entries.map((e) => <Memory key={e.id} entry={e} />)}
                {d.photos.slice(0, 3).map((p) => <MemoryPhoto key={p.id} photo={p} />)}
              </div>
            </div>
          ))}
        </div>
      )}
    </TapedCard>
  );
}

function Memory({ entry }: { entry: JournalEntry }) {
  const text = stripHtml(entry.html);
  return (
    <Link to="/journal" className="col-span-2 block sm:col-span-1">
      <StickyNote seed={entry.id} size="sm">
        <span className="mr-1">{moodEmoji(entry.mood)}</span>
        {text.length > 120 ? text.slice(0, 120) + '…' : text}
      </StickyNote>
    </Link>
  );
}

function MemoryPhoto({ photo }: { photo: Photo }) {
  const url = useObjectUrl(photo.blob);
  return url ? <Polaroid seed={photo.id} src={url} caption={photo.caption} /> : null;
}
