import { useLiveQuery } from 'dexie-react-hooks';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { db } from '@/lib/db';
import { BUILTIN_BY_ID } from '@/lib/stickers';

/** Shared SVG defs: the white "die-cut" outline every built-in sticker uses. Mounted once in App. */
export function StickerDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        <filter id="diecut" x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="4" result="grown" />
          <feFlood floodColor="#ffffff" />
          <feComposite in2="grown" operator="in" result="outline" />
          <feMerge><feMergeNode in="outline" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
    </svg>
  );
}

/** White outline + soft shadow for uploaded PNG stickers */
const PNG_DIECUT =
  'drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(1px 3px 3px rgba(91,75,90,.25))';

/** Renders any sticker by id ("b:heart" or "c:<custom id>") */
export function StickerImage({ id, size = 72, className = '' }: { id: string; size?: number; className?: string }) {
  if (id.startsWith('c:')) return <CustomStickerImage id={id.slice(2)} size={size} className={className} />;
  const b = BUILTIN_BY_ID.get(id);
  if (!b) return null;
  return (
    <svg viewBox="-6 -6 112 112" width={size} height={size} className={`drop-shadow-[1px_3px_3px_rgba(91,75,90,0.25)] ${className}`} role="img" aria-label={b.label}>
      <g filter="url(#diecut)">{b.art}</g>
    </svg>
  );
}

function CustomStickerImage({ id, size, className }: { id: string; size: number; className: string }) {
  const st = useLiveQuery(() => db.customStickers.get(id), [id]);
  const url = useObjectUrl(st?.blob);
  if (!url) return <span style={{ width: size, height: size }} className="block" />;
  return <img src={url} alt={st?.name ?? 'sticker'} draggable={false} width={size} height={size} className={`object-contain ${className}`} style={{ width: size, height: size, filter: PNG_DIECUT }} />;
}
