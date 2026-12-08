import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import type { Photo } from '@/lib/types';
import { Lightbox } from './Lightbox';
import { Polaroid } from './Polaroid';

interface Props {
  photos: Photo[];
  onAdd: (files: File[]) => void;
  onDelete: (photo: Photo) => void;
  /** Label for the empty drop zone */
  prompt?: string;
}

/**
 * Polaroids taped to the page + a drop zone. Drag & drop files, pick from the
 * gallery, or open the camera on a phone. Tap a polaroid to view it full screen.
 */
export function PhotoStrip({ photos, onAdd, onDelete, prompt = 'drop photos here' }: Props) {
  const [over, setOver] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  const take = (list: FileList | null) => {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith('image/'));
    if (files.length) onAdd(files);
  };

  return (
    <div>
      {photos.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
          <AnimatePresence>
            {photos.map((p, i) => (
              <motion.div key={p.id} exit={{ opacity: 0, scale: 0.7 }}>
                <PhotoPolaroid photo={p} onClick={() => setOpen(i)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
        className={`flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-3 py-4 text-center transition-colors ${over ? 'border-blush-deep bg-blush/40' : 'border-ink/20'}`}
      >
        <span className="w-full font-gaegu text-ink-soft sm:w-auto">📷 {prompt}, or</span>
        <label className="btn-soft cursor-pointer !py-1 text-sm">
          choose photos
          <input type="file" accept="image/*" multiple hidden onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
        </label>
        <label className="btn-soft cursor-pointer !py-1 text-sm sm:hidden">
          camera
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
        </label>
      </div>
      <Lightbox photos={photos} index={open} onIndex={setOpen} onDelete={onDelete} />
    </div>
  );
}

function PhotoPolaroid({ photo, onClick }: { photo: Photo; onClick: () => void }) {
  const url = useObjectUrl(photo.blob);
  if (!url) return <div className="aspect-[4/5] bg-white shadow-note" />;
  return <Polaroid seed={photo.id} src={url} caption={photo.caption} onClick={onClick} alt={photo.caption ?? 'Journal photo'} />;
}
