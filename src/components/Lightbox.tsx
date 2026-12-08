import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { setCaption } from '@/lib/photos';
import type { Photo } from '@/lib/types';

interface Props {
  photos: Photo[];
  index: number | null;
  onIndex: (i: number | null) => void;
  onDelete?: (photo: Photo) => void;
}

/** Full-screen photo viewer with a caption field. ← → to browse, Esc to close. */
export function Lightbox({ photos, index, onIndex, onDelete }: Props) {
  const photo = index !== null ? photos[index] : undefined;
  const url = useObjectUrl(photo?.blob);
  const [caption, setCap] = useState('');
  // reset the field when you move to another photo
  useEffect(() => setCap(photo?.caption ?? ''), [photo?.id, photo?.caption]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'Escape') onIndex(null);
      if (e.key === 'ArrowRight') onIndex(Math.min(photos.length - 1, index + 1));
      if (e.key === 'ArrowLeft') onIndex(Math.max(0, index - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, photos.length, onIndex]);

  const saveCaption = () => photo && caption !== (photo.caption ?? '') && setCaption(photo.id, caption.trim());

  return createPortal(
    <AnimatePresence>
      {photo && (
        <motion.div
          role="dialog" aria-modal="true" aria-label="Photo"
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-ink/85 p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={() => { saveCaption(); onIndex(null); }}
        >
          <motion.figure
            key={photo.id}
            initial={{ scale: 0.85, rotate: -3, opacity: 0 }} animate={{ scale: 1, rotate: -1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="relative max-h-full w-full max-w-3xl bg-white p-3 pb-4 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            {url && <img src={url} alt={caption || 'Photo'} className="mx-auto max-h-[68dvh] w-auto object-contain" />}
            <input
              className="mt-3 w-full bg-transparent text-center font-sticky text-2xl outline-none placeholder:text-ink-faint"
              placeholder="add a caption…" value={caption}
              onChange={(e) => setCap(e.target.value)} onBlur={saveCaption}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              aria-label="Caption"
            />
          </motion.figure>
          <div className="mt-4 flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <button className="btn bg-white/90" disabled={index === 0} onClick={() => { saveCaption(); onIndex(index! - 1); }} aria-label="Previous photo">‹</button>
            <span className="font-round text-sm text-white">{index! + 1} / {photos.length}</span>
            <button className="btn bg-white/90" disabled={index === photos.length - 1} onClick={() => { saveCaption(); onIndex(index! + 1); }} aria-label="Next photo">›</button>
            {onDelete && (
              <button className="btn bg-white/90" onClick={() => { if (confirm('Delete this photo?')) { onDelete(photo); onIndex(null); } }}>🗑 delete</button>
            )}
            <button className="btn bg-white/90" onClick={() => { saveCaption(); onIndex(null); }}>done</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
